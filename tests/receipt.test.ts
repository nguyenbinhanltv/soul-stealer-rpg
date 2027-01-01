/** What the board signs, for whom, and what the world believes of it. */
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateRawSync } from 'node:zlib';
import { generateKeyPairSync } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { bundleRules } from '../scripts/rules.ts';
import { createApi } from '../server/api.ts';
import { Judge } from '../server/judge.ts';
import { PLAYER_HEADER, RECEIPT_LASTS, stampOf, seedOf, type Fate, type RunResult } from '../server/protocol.ts';
import { playerMark, Reader, Signer, type Receipt } from '../server/receipt.ts';
import { Shelf } from '../server/shelf.ts';
import { disguise, Store } from '../server/store.ts';
import { replay } from '../src/game/replay';
import { receiptKeys } from './receiptKeys';
import { climb, journeys } from './towerClimb';
import { cutShort, otherwise, playUntil } from './tapes';

/** What chance deals next, before it goes on by itself. */
const dealt = vi.hoisted((): string[] => []);
vi.mock('node:crypto', async (load) => {
  const real = await load<typeof import('node:crypto')>();
  return { ...real, randomUUID: () => dealt.shift() ?? real.randomUUID() };
});

const MONDAY = Date.UTC(2026, 11, 28, 12);
const HOUR = 3600_000;
const keyOf = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const reached = (wave: number): RunResult => ({ wave, points: (25 * wave * (wave - 1)) / 2 + 300 * wave, kills: 30 * wave, time: 40 * wave });
const ACCOUNT = 'ab'.repeat(16);
/** A tape is the result it comes to. */
const RULES = `export function replay(tape) {
  return { ...JSON.parse(new TextDecoder().decode(tape)), details: { season: 'autumn', omen: null, bosses: 0, blades: [], blessings: {} } };
}`;

const closing: (() => void)[] = [];
afterEach(() => {
  while (closing.length > 0) closing.pop()?.();
});

async function board(secret: string | null, rules = RULES) {
  const place = mkdtempSync(join(tmpdir(), 'receipt-'));
  const store = new Store(':memory:');
  const shelf = new Shelf(place);
  shelf.own = shelf.put(rules);
  const judge = new Judge(store, shelf);
  const clock = { now: MONDAY };
  const server = createServer(createApi({ store, judge, signer: secret ? new Signer(secret) : null }, () => clock.now));
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  closing.push(() => {
    judge.close();
    server.close();
    server.closeAllConnections();
    store.close();
    rmSync(place, { recursive: true, force: true });
  });
  const call = async (path: string, player?: number, body?: object, method = body ? 'POST' : 'GET') => {
    const response = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/${path}`, {
      method,
      // A full simulated climb can block this test's event loop longer than the local server's keep-alive.
      headers: { 'Content-Type': 'application/json', Connection: 'close', ...(player && { [PLAYER_HEADER]: keyOf(player) }) },
      body: body && JSON.stringify(body),
    });
    return { status: response.status, answer: await response.json() };
  };
  const ticket = async (daily = false) => ((await call('runs', undefined, { rules: shelf.own, daily })).answer as { run: string }).run;
  /** Plays a run and waits for the judge. */
  const play = async (player: number, result: RunResult, more: object = { prove: true }, tape: object = result) => {
    const run = await ticket();
    clock.now += HOUR;
    return handIn(run, player, result, tape, more);
  };
  const handIn = async (run: string, player: number, result: RunResult, tape: object, more: object = { prove: true }) => {
    const played = tape instanceof Uint8Array ? tape : JSON.stringify(tape);
    let heard = await call('scores', player, { run, name: 'Player ' + player, ...result, tape: deflateRawSync(played).toString('base64'), ...more });
    const asked = (heard.answer as Fate).state === 'checking';
    // Less and less often: the board answers three hundred times in five minutes, and a slow machine takes long for a replay.
    for (let pause = 10; (heard.answer as Fate).state === 'checking'; pause = Math.min(500, pause * 1.5)) {
      await new Promise((done) => setTimeout(done, pause));
      heard = await call('runs/' + run, player);
    }
    return { run, asked, status: heard.status };
  };
  const receipt = (run: string, player: number, account = ACCOUNT) => call(`receipts/${run}?account=${account}`, player);
  return { store, clock, call, ticket, play, handIn, receipt };
}

describe('a receipt', () => {
  it('says what the replay came to, for the player and the account that asked', async () => {
    const { secret, known } = receiptKeys();
    const { play, receipt, clock, call } = await board(secret);
    const { run } = await play(1, reached(12));
    const { status, answer } = await receipt(run, 1);
    expect(status).toBe(200);
    expect(new Reader(known).open(answer.receipt)).toEqual({ run, player: playerMark(disguise(keyOf(1))), account: ACCOUNT, ...reached(12), calling: 'sword', season: 1, at: clock.now });
    // Neither the key of the player nor what the board calls him is in it.
    const said = Buffer.from(answer.receipt.split('.')[1], 'base64url').toString();
    expect(said).not.toContain(keyOf(1));
    expect(said).not.toContain(disguise(keyOf(1)));
    expect((await call('healthz')).answer.receipts).toMatch(/^[0-9a-f]{8}$/);
    // Asked for again it says the same.
    expect(new Reader(known).open((await receipt(run, 1)).answer.receipt)?.at).toBe(clock.now);
  });

  it('is for whoever played the run, and only once the judge has seen it', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    closing.push(() => warning.mockRestore());
    const { secret } = receiptKeys();
    const { play, receipt, call, clock } = await board(secret);
    const { run } = await play(1, reached(12));
    expect(await receipt(run, 2)).toEqual({ status: 409, answer: { error: 'ticket' } });
    expect((await call(`receipts/${run}?account=${ACCOUNT}`)).status).toBe(400);
    for (const account of ['', 'x', ACCOUNT + 'ab', ACCOUNT.toUpperCase()]) expect((await receipt(run, 1, account)).status).toBe(400);
    expect((await receipt('nonsense', 1)).status).toBe(400);
    expect((await receipt(keyOf(77), 1)).status).toBe(409);
    // It claims twelve floors, and the tape has eleven.
    const lie = await play(1, reached(12), { prove: true }, reached(11));
    expect(lie.status).toBe(422);
    expect((await receipt(lie.run, 1)).status).toBe(409);
    // After a week nobody pays for it any more.
    clock.now += RECEIPT_LASTS + 2 * HOUR;
    expect((await receipt(run, 1)).status).toBe(409);
  });

  it('is worth a replay for a run that changes nothing on the board, if somebody wants one', async () => {
    const { secret } = receiptKeys();
    const { play, receipt } = await board(secret);
    await play(1, reached(12));
    const plain = await play(1, reached(5), {});
    expect(plain.asked).toBe(false);
    expect((await receipt(plain.run, 1)).status).toBe(409);
    const wanted = await play(1, reached(5));
    expect(wanted.asked).toBe(true);
    expect((await receipt(wanted.run, 1)).status).toBe(200);
  });

  it('is never the reason to turn a run down', async () => {
    const { secret } = receiptKeys();
    const { play, store, clock, call } = await board(secret);
    await play(1, reached(12));
    vi.spyOn(store, 'crowded').mockReturnValue(true);
    expect(await play(1, reached(5))).toMatchObject({ asked: false, status: 200 });
    vi.restoreAllMocks();
    clock.now += 1;
    expect((await call('scores?span=all', 1)).answer.you).toMatchObject({ wave: 12 });
  });

  it('does not exist on a board without a key, and nothing else changes there', async () => {
    const { play, receipt, call } = await board(null);
    const { run, status } = await play(1, reached(12));
    expect(status).toBe(200);
    expect((await receipt(run, 1)).status).toBe(409);
    expect(await play(1, reached(5))).toMatchObject({ asked: false, status: 200 });
    expect((await call('healthz')).answer.receipts).toBeNull();
  });

  it('goes with the player to another device, and away with him', async () => {
    const { secret } = receiptKeys();
    const { play, receipt, call } = await board(secret);
    await play(1, reached(12));
    const { run } = await play(2, reached(6));
    const { code } = (await call('passes', 1, {})).answer as { code: string };
    expect((await call('links', 2, { code })).status).toBe(200);
    expect((await receipt(run, 1)).status).toBe(200);
    expect((await receipt(run, 2)).status).toBe(200);
    expect((await call('player', 1, undefined, 'DELETE')).status).toBe(200);
    expect((await receipt(run, 1)).status).toBe(409);
  });
});

describe('the Four Crafts on the same board as every ordinary run', () => {
  it('judges a real tape for each workshop, ranks it overall and by calling, and signs it', async () => {
    const { secret, known } = receiptKeys();
    const { ticket, handIn, receipt, clock, call } = await board(secret, (await bundleRules()).code);
    const reader = new Reader(known);
    for (const [i, trip] of journeys.entries()) {
      const player = i + 1;
      dealt.push(trip.seed.toString(16).padStart(8, '0') + keyOf(player).slice(8));
      const run = await ticket();
      expect(seedOf(run)).toBe(trip.seed);
      const { site, outcome, tape } = climb(trip);
      expect(site).toBe(trip.site);
      const { details, ...result } = outcome;
      expect(result.wave).toBe(11);
      clock.now += HOUR;
      const calling = details.calling;
      expect(await handIn(run, player, result, tape, { prove: true, calling })).toMatchObject({ status: 200, asked: true });
      for (const span of ['all', 'week']) {
        for (const filter of ['', '&calling=' + calling]) {
          const scores = await call(`scores?span=${span}${filter}`, player);
          expect(scores.status).toBe(200);
          expect(scores.answer.you).toMatchObject({ wave: 11, points: result.points });
        }
      }
      const paid = await receipt(run, player);
      expect(paid.status).toBe(200);
      expect(reader.open(paid.answer.receipt)).toMatchObject({ ...result, run, calling, account: ACCOUNT });
    }
  }, 240_000);

  it.skipIf(!process.env.WORLD_TEST_DB).each([
    { trip: journeys[1], stop: 11, wave: 11, paid: 30, expected: ['puppet'] },
    // A complete run with ordinary inputs, played until the character falls after the fourth workshop.
    {
      trip: { seed: 100368, calling: 'sword', biome: 'spring' } as const,
      stop: Infinity,
      wave: 42,
      paid: 123,
      expected: ['kiln', 'paper', 'puppet', 'drum'],
    },
  ])('credits the same replay once on a real fighter account through floor $wave', async ({ trip, stop, wave, paid, expected }) => {
    const { fighter, lodge } = await import('./world/household');
    const { checkWallets } = await import('../server/world/books');
    const { secret, known } = receiptKeys();
    const { ticket, handIn, receipt, clock } = await board(secret, (await bundleRules()).code);
    await lodge(async (town, db, store) => {
      const b = town.browser();
      await b.signIn('tower-workshops', fighter);
      const { account } = await b.tower();
      const ash = async () => (await store().lookup(b.token))!.hero.ash;
      const before = await ash();
      clock.now = Date.now() - HOUR;
      dealt.push(trip.seed.toString(16).padStart(8, '0') + keyOf(1).slice(8));
      const run = await ticket();
      const { tape, outcome, sites, ended } = climb({ ...trip, seed: seedOf(run) }, stop);
      expect(sites).toEqual(expected);
      expect(ended).toBe(stop === Infinity);
      expect(outcome.wave).toBe(wave);
      expect(outcome.details.bosses).toBe(expected.length * 2);
      const { details, ...result } = outcome;
      clock.now = Date.now();
      expect(await handIn(run, 1, result, tape, { prove: true, calling: details.calling })).toMatchObject({ status: 200, asked: true });
      const signed = await receipt(run, 1, account);
      expect(signed.status).toBe(200);
      const proven = { proven: { wave } };
      const profile = trip.calling === 'sword' ? proven : { callings: { [trip.calling]: proven } };
      for (let attempt = 0; attempt < 2; attempt++) {
        const answer = await b.tower({ action: 'receipt', receipt: signed.answer.receipt });
        expect(answer).toMatchObject({ status: 200, today: { paid }, profile });
        expect(await ash()).toBe(before + paid);
      }
      expect(await checkWallets(db)).toMatchObject({ unbalanced: false, wrongReceipts: 0, unexplainedAsh: 0, rewardAsh: paid });
    }, { features: 'all,account,tower', receipts: new Reader(known) });
  }, 240_000);
});

describe('a tape of somebody else', () => {
  // Everybody plays the same trial, so nothing tells a run of one's own from the tape of another with a new end.
  it('brings nobody a receipt for the trial of the day, nor does his own, and it counts there as it always has', async () => {
    const { ticket, handIn, receipt, clock, call } = await board(receiptKeys().secret, (await bundleRules()).code);
    const runs = await Promise.all(Array.from({ length: 8 }, () => ticket(true)));
    const seed = seedOf(runs[0]);
    expect(new Set(runs.map(seedOf))).toEqual(new Set([seed]));
    const { result, tape } = playUntil(3, seed);
    const short = cutShort(tape),
      { details: _, ...sooner } = replay(short, seed, 1e6);
    expect(sooner.time).toBeLessThan(result.time);
    clock.now += HOUR;
    // His own, the same under another ticket of his, and then what others make of it.
    const brought: [number, RunResult, Uint8Array][] = [[1, result, tape], [1, result, tape], [2, result, tape], [3, sooner, short], ...Object.values(otherwise(tape)).map((bytes, i): [number, RunResult, Uint8Array] => [4 + i, result, bytes])];
    for (const [i, [player, reached, bytes]] of brought.entries()) {
      // The second one changes nothing on the board, so nobody plays it again.
      expect(await handIn(runs[i], player, reached, bytes), String(i)).toMatchObject({ status: 200, asked: i !== 1 });
      expect(await receipt(runs[i], player), String(i)).toEqual({ status: 409, answer: { error: 'ticket' } });
    }
    const { total, rows } = (await call('scores?span=day', 3)).answer;
    expect(total).toBe(7);
    expect(rows.filter((row: RunResult) => row.time === result.time)).toHaveLength(6);
    expect(rows).toContainEqual(expect.objectContaining({ ...sooner, you: true }));
  }, 60_000);

  it('is worth nothing under the ticket of any other run, which has a seed of its own', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    closing.push(() => warning.mockRestore());
    const { ticket, handIn, receipt, clock } = await board(receiptKeys().secret, (await bundleRules()).code);
    const [his, mine] = [await ticket(), await ticket()];
    const { result, tape } = playUntil(3, seedOf(his));
    clock.now += HOUR;
    expect((await handIn(his, 1, result, tape)).status).toBe(200);
    expect((await handIn(mine, 2, result, tape)).status).toBe(422);
    expect([(await receipt(his, 1)).status, (await receipt(mine, 2)).status]).toEqual([200, 409]);
  }, 60_000);

  it('never has the seed of a ticket that is still good', async () => {
    const { ticket, clock } = await board(null);
    const twin = (n: number) => `0badcafe-0000-4000-8000-${String(n).padStart(12, '0')}`;
    // Chance deals the same again, then a trial, and then something else.
    dealt.push(twin(1), twin(2), 'da1e0001-0000-4000-8000-000000000003', keyOf(4));
    expect([await ticket(), await ticket()]).toEqual([twin(1), keyOf(4)]);
    clock.now += 25 * HOUR;
    dealt.push(twin(5));
    expect(await ticket()).toBe(twin(5));
  });
});

describe('the signature', () => {
  const receipt: Receipt = { run: keyOf(9), player: playerMark('x'), account: ACCOUNT, ...reached(12), calling: 'fist', season: 1, at: MONDAY };
  const { secret, known } = receiptKeys();
  const signer = new Signer(secret);
  const reader = new Reader(known);
  it('holds for what was signed and for nothing else', () => {
    const text = signer.write(receipt);
    expect(reader.open(text)).toEqual(receipt);
    // Whoever signed it before there was a choice meant the swordsman.
    const { calling, ...before } = receipt;
    expect(reader.open(signer.write(before))).toEqual({ ...before, calling: 'sword' });
    expect(reader.open(signer.write({ ...receipt, calling: 'archer' as typeof calling }))).toBeNull();
    // Tầng Kiếp is said with it, so that nobody takes it for a record of the usual Tower. Whoever swore nothing says nothing.
    expect(reader.open(signer.write({ ...receipt, sworn: 2 }))).toEqual({ ...receipt, sworn: 2 });
    expect(reader.open(signer.write({ ...receipt, sworn: 0 }))).toEqual(receipt);
    expect([4, -1, 1.5].map((sworn) => reader.open(signer.write({ ...receipt, sworn })))).toEqual([null, null, null]);
    const [name, body, signature] = text.split('.');
    const better = Buffer.from(JSON.stringify({ ...receipt, wave: 60 })).toString('base64url');
    const wrong = [`${name}.${better}.${signature}`, `${name}.${body}`, `${name}.${body}.`, `${name}.${body}.${signature}.x`, `${name}.${body}.${signature.slice(1)}`, `00000000.${body}.${signature}`, `.${body}.${signature}`, '', 'x'.repeat(5000), null, 7, { receipt: text }];
    for (const one of wrong) expect(reader.open(one), String(one).slice(0, 80)).toBeNull();
    // Every single letter counts.
    for (let i = name.length + 1; i < name.length + body.length; i += 7) {
      const changed = text.slice(0, i) + (text[i] === 'A' ? 'B' : 'A') + text.slice(i + 1);
      expect(reader.open(changed)).toBeNull();
    }
  });
  it('of another board is worth nothing, and both count while a key is being changed', () => {
    const next = receiptKeys();
    const fresh = new Signer(next.secret).write(receipt);
    expect(reader.open(fresh)).toBeNull();
    const both = new Reader(` ${known} , ${next.known},`);
    expect(both.names).toHaveLength(2);
    expect([fresh, signer.write(receipt)].map((text) => both.open(text)?.wave)).toEqual([12, 12]);
    expect(new Reader(next.known).open(signer.write(receipt))).toBeNull();
    expect(new Reader().open(fresh)).toBeNull();
  });
  it('does not help something that is no receipt, or one of another calendar', () => {
    const odd = [{ season: 2 }, { wave: 0 }, { wave: 1.5 }, { time: -1 }, { at: -1 }, { run: 'x' }, { player: 'x' }, { account: 'x' }, { points: undefined }];
    for (const change of odd) expect(reader.open(signer.write({ ...receipt, ...change } as Receipt)), JSON.stringify(change)).toBeNull();
  });
  it('is made with an Ed25519 key only, and a wrong one is not told to anybody', () => {
    const other = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const wrong = [other.privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'), known, 'c2VjcmV0', 'not base64 at all'];
    for (const text of wrong) {
      let said = '';
      try {
        new Signer(text);
      } catch (error) {
        said = String((error as Error).stack) + JSON.stringify(error);
      }
      expect(said).toContain('RECEIPT_KEY is not an Ed25519 key');
      expect(said).not.toContain(text);
    }
    expect(() => new Reader('c2VjcmV0')).toThrow('one of WORLD_RECEIPT_KEYS');
  });
});

it('stamps a receipt with the number that every open world expects, whatever the seasons are', () => {
  const first = Date.UTC(2026, 11, 28);
  expect(new Date(first).getUTCDay()).toBe(1);
  expect([first - 1, first, first + 56 * 24 * HOUR - 1, first + 56 * 24 * HOUR].map(stampOf)).toEqual([0, 1, 1, 2]);
});
