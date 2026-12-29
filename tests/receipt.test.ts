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
import { PLAYER_HEADER, RECEIPT_LASTS, seasonOf, seedOf, type Fate, type RunResult } from '../server/protocol.ts';
import { playerMark, Reader, Signer, type Receipt } from '../server/receipt.ts';
import { Shelf } from '../server/shelf.ts';
import { disguise, Store } from '../server/store.ts';
import { replay } from '../src/game/replay';
import { receiptKeys } from './receiptKeys';
import { otherwise, playUntil } from './tapes';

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
      headers: { 'Content-Type': 'application/json', ...(player && { [PLAYER_HEADER]: keyOf(player) }) },
      body: body && JSON.stringify(body),
    });
    return { status: response.status, answer: await response.json() };
  };
  /** Every ticket of a day has the same trial, whoever asks for it. */
  const ticket = async (daily = true, rules = shelf.own) => ((await call('runs', undefined, { rules, daily })).answer as { run: string }).run;
  /** Plays a run and waits for the judge. */
  const play = async (player: number, result: RunResult, more: object = { prove: true }, tape: object = result) => {
    const run = await ticket(false);
    clock.now += HOUR;
    return handIn(run, player, result, more, tape);
  };
  const handIn = async (run: string, player: number, result: RunResult, more: object = { prove: true }, tape: object = result, level = 9) => {
    const played = tape instanceof Uint8Array ? tape : JSON.stringify(tape);
    let heard = await call('scores', player, { run, name: 'Player ' + player, ...result, tape: deflateRawSync(played, { level }).toString('base64'), ...more });
    const asked = (heard.answer as Fate).state === 'checking';
    while ((heard.answer as Fate).state === 'checking') {
      await new Promise((done) => setTimeout(done, 10));
      heard = await call('runs/' + run, player);
    }
    return { run, asked, status: heard.status };
  };
  const receipt = (run: string, player: number, account = ACCOUNT) => call(`receipts/${run}?account=${account}`, player);
  return { store, shelf, clock, call, ticket, play, handIn, receipt };
}

describe('a receipt', () => {
  it('says what the replay came to, for the player and the account that asked', async () => {
    const { secret, known } = receiptKeys();
    const { play, receipt, clock, call } = await board(secret);
    const { run } = await play(1, reached(12));
    const { status, answer } = await receipt(run, 1);
    expect(status).toBe(200);
    expect(new Reader(known).open(answer.receipt)).toEqual({ run, mark: expect.stringMatching(/^[0-9a-f]{64}$/), player: playerMark(disguise(keyOf(1))), account: ACCOUNT, ...reached(12), season: 1, at: clock.now });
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

describe('a run of the trial of the day', () => {
  /** Another run of the same trial. */
  const better = reached(14);
  const signed = async (at: Awaited<ReturnType<typeof board>>, runs: [run: string, player: number][]) => {
    const heard = [];
    for (const [run, player] of runs) heard.push((await at.receipt(run, player)).status);
    return heard;
  };

  it('proves something once, under however many tickets, however it is packed and whoever brings it', async () => {
    const at = await board(receiptKeys().secret);
    const { ticket, handIn, clock, shelf } = at;
    const other = shelf.put(RULES + '\n// the next version');
    // These make something else of the same tape.
    const odd = shelf.put(RULES.replace('details:', 'kills: 361, details:'));
    const runs: [string, number][] = [[await ticket(), 1], [await ticket(), 1], [await ticket(), 2], [await ticket(true, other), 3]];
    const last = await ticket(true, odd);
    expect(new Set(runs.map(([run]) => seedOf(run))).size).toBe(1);
    clock.now += HOUR;
    for (const [i, [run, player]] of runs.entries()) expect((await handIn(run, player, reached(12), { prove: true }, reached(12), i % 2 ? 0 : 9)).status).toBe(200);
    expect(await handIn(last, 4, { ...reached(12), kills: 361 }, { prove: true }, reached(12))).toMatchObject({ asked: true, status: 200 });
    expect(await signed(at, [...runs, [last, 4]])).toEqual([200, 409, 409, 409, 409]);
    // For the board of the day all of them count, as they always have.
    expect((await at.call('scores?span=day', 2)).answer.you).toMatchObject({ wave: 12 });
  });

  it('proves something once also when all of them come at the same moment', async () => {
    const at = await board(receiptKeys().secret);
    const { ticket, handIn, clock } = at;
    const runs: [string, number][] = [];
    for (const player of [1, 1, 2, 2, 3]) runs.push([await ticket(), player]);
    clock.now += HOUR;
    await Promise.all(runs.map(([run, player], i) => handIn(run, player, reached(12), { prove: true }, reached(12), i % 2 ? 1 : 9)));
    expect((await signed(at, runs)).filter((status) => status === 200)).toHaveLength(1);
  });

  it('is the same one however its tape is written, and another one is another', async () => {
    const rules = (await bundleRules()).code;
    const at = await board(receiptKeys().secret, rules);
    const { ticket, handIn, clock, call } = at;
    const run = await ticket(),
      seed = seedOf(run);
    const { result, tape } = playUntil(3, seed);
    expect(result.wave).toBe(3);
    const ways = Object.entries(otherwise(tape));
    for (const [way, bytes] of ways) {
      expect(Buffer.from(bytes).equals(tape), way).toBe(false);
      expect(replay(bytes, seed, 60 * 60 * 60), way).toMatchObject(result);
    }
    const others: [string, number][] = [];
    for (let player = 2; player <= ways.length + 2; player++) others.push([await ticket(), player]);
    clock.now += HOUR;
    expect((await handIn(run, 1, result, { prove: true }, tape)).status).toBe(200);
    // The first of them is only packed in another way.
    for (const [i, bytes] of [tape, ...ways.map(([, bytes]) => bytes)].entries()) {
      const [theirs, player] = others[i];
      expect(await handIn(theirs, player, result, { prove: true }, bytes, i ? 9 : 1)).toMatchObject({ asked: true, status: 200 });
    }
    expect(await signed(at, [[run, 1], ...others])).toEqual([200, 409, 409, 409, 409, 409]);
    expect((await call('scores?span=day', 3)).answer.you).toMatchObject({ wave: 3 });

    // Whoever plays it himself has a run of his own, also after he has come with that of somebody else.
    const [own, once] = [await ticket(), playUntil(2, seed)];
    clock.now += HOUR;
    expect(once.result).not.toEqual(result);
    await handIn(own, 2, once.result, { prove: true }, once.tape);
    expect(await signed(at, [[own, 2], [run, 1]])).toEqual([200, 200]);
  }, 60_000);

  it('uses up nothing on the first floor, which brings nothing', async () => {
    const at = await board(receiptKeys().secret);
    const { ticket, handIn, clock } = at;
    const [short, same, far] = [await ticket(), await ticket(), await ticket()];
    clock.now += HOUR;
    for (const [run, player] of [[short, 1], [same, 2]] as const) expect((await handIn(run, player, reached(1))).status).toBe(200);
    await handIn(far, 1, reached(12));
    expect(await signed(at, [[short, 1], [same, 2], [far, 1]])).toEqual([409, 409, 200]);
    expect((await at.call('scores?span=day', 2)).answer.you).toMatchObject({ wave: 1 });
  });

  it('is the only one of its player on that day, and he has another the next day', async () => {
    const at = await board(receiptKeys().secret);
    const { ticket, handIn, clock } = at;
    const [first, second, theirs] = [await ticket(), await ticket(), await ticket()];
    clock.now += HOUR;
    await handIn(first, 1, reached(12));
    // It is better, so the board of the day wants it played again all the same.
    expect(await handIn(second, 1, better)).toMatchObject({ asked: true, status: 200 });
    await handIn(theirs, 2, reached(9));
    // This one changes nothing there, and nobody plays it again for a receipt.
    const third = await ticket();
    clock.now += HOUR;
    expect(await handIn(third, 1, reached(5))).toMatchObject({ asked: false, status: 200 });
    expect(await signed(at, [[first, 1], [second, 1], [third, 1], [theirs, 2]])).toEqual([200, 409, 409, 200]);
    clock.now += 24 * HOUR;
    const next = await ticket();
    clock.now += HOUR;
    await handIn(next, 1, reached(6));
    expect(await signed(at, [[next, 1], [first, 1]])).toEqual([200, 200]);
  });

  it('proves nothing more after its player has gone, or has become one with another', async () => {
    const at = await board(receiptKeys().secret);
    const { ticket, handIn, clock, call } = at;
    const [mine, his, again] = [await ticket(), await ticket(), await ticket()];
    clock.now += HOUR;
    await handIn(mine, 1, reached(12));
    await handIn(his, 2, better);
    const { code } = (await call('passes', 1, {})).answer as { code: string };
    expect((await call('links', 2, { code })).status).toBe(200);
    // One player has one of them on a day, and the one who gave the code keeps his.
    expect(await signed(at, [[mine, 1], [his, 1], [mine, 2]])).toEqual([200, 409, 200]);
    expect((await call('player', 1, undefined, 'DELETE')).status).toBe(200);
    expect(await signed(at, [[mine, 1], [his, 2]])).toEqual([409, 409]);
    await handIn(again, 1, reached(12));
    expect(await signed(at, [[again, 1]])).toEqual([409]);
  });
});

describe('the signature', () => {
  const receipt: Receipt = { run: keyOf(9), mark: 'cd'.repeat(32), player: playerMark('x'), account: ACCOUNT, ...reached(12), season: 1, at: MONDAY };
  const { secret, known } = receiptKeys();
  const signer = new Signer(secret);
  const reader = new Reader(known);
  it('holds for what was signed and for nothing else', () => {
    const text = signer.write(receipt);
    expect(reader.open(text)).toEqual(receipt);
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
    const odd = [{ season: 2 }, { wave: 0 }, { wave: 1.5 }, { time: -1 }, { at: -1 }, { run: 'x' }, { mark: 'x' }, { mark: undefined }, { player: 'x' }, { account: 'x' }, { points: undefined }];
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

it('counts a season every eight weeks, from a Monday on', () => {
  const first = Date.UTC(2026, 11, 28);
  expect(new Date(first).getUTCDay()).toBe(1);
  expect([first - 1, first, first + 56 * 24 * HOUR - 1, first + 56 * 24 * HOUR].map(seasonOf)).toEqual([0, 1, 1, 2]);
});
