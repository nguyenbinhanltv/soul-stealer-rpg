/** Answers /api/*. The production server and the Vite servers share it. */
import { once } from 'node:events';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Judge } from './judge.ts';
import { isLevel, isPossible, LENIENCE, Turnstile } from './limits.ts';
import { CALLINGS, isCalling, isKey, isSpan, LONGEST_REQUEST, PLAYER_HEADER, readSelf, selfOf, stampOf, tidyCode, tidyName, VOWS, type Fate, type Refusal, type RunResult, type Self, type Signed, type Ticket } from './protocol.ts';
import { isAccount, playerMark, type Signer } from './receipt.ts';
import { dayOf, lastsOf, type Store } from './store.ts';

/** Everything but a tape. */
const LONGEST_BODY = 2048;
const FARTHEST = 1_000_000;
const STATUS: Record<Refusal, number> = { request: 400, name: 422, ticket: 409, result: 422, rules: 409, code: 422, busy: 429, down: 503 };

class Refused extends Error {
  readonly reason: Refusal;
  readonly status: number;
  constructor(reason: Refusal, status = STATUS[reason]) {
    super(reason);
    this.reason = reason;
    this.status = status;
  }
}

async function readJson(request: IncomingMessage, longest = LONGEST_BODY): Promise<Record<string, unknown>> {
  // A page of another site cannot send this type without asking first, and it would be told no.
  if (!request.headers['content-type']?.startsWith('application/json')) throw new Refused('request', 415);
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > longest) throw new Refused('request', 413);
    chunks.push(chunk);
  }
  try {
    const body: unknown = JSON.parse(Buffer.concat(chunks).toString());
    if (body !== null && typeof body === 'object' && !Array.isArray(body)) return body as Record<string, unknown>;
  } catch {
    // Falls through to the refusal.
  }
  throw new Refused('request');
}

/** Behind Cloudflare and the ingress the connection itself always comes from next door. */
function addressOf({ headers, socket }: IncomingMessage): string {
  const given = headers['cf-connecting-ip'] ?? headers['x-real-ip'];
  const address = (Array.isArray(given) ? given[0] : given) ?? socket.remoteAddress ?? '';
  // One household has a whole /64 of version 6 addresses.
  return address.includes(':') && !address.includes('.') ? address.split(':').slice(0, 4).join(':') : address;
}

const keyOf = (request: IncomingMessage): string | null => {
  const key = request.headers[PLAYER_HEADER];
  return isKey(key) ? key : null;
};

/** A place on the board, or `me`. */
function startOf(raw: string | null): number | 'me' {
  if (raw === null) return 1;
  if (raw === 'me') return raw;
  const place = Number(raw);
  if (!Number.isInteger(place) || place < 1 || place > FARTHEST) throw new Refused('request');
  return place;
}

function tapeOf(raw: unknown): Buffer {
  if (typeof raw !== 'string' || raw === '' || !/^[\w+/]+={0,2}$/.test(raw)) throw new Refused('request');
  return Buffer.from(raw, 'base64');
}

export interface Desk {
  store: Store;
  judge: Judge;
  /** Without it there are no receipts, and a run is played again only for the board. */
  signer?: Signer | null;
}

/** Without a store every request is turned down, but turned down politely. */
export function createApi(desk: Desk | null, clock: () => number = Date.now) {
  const gates = { runs: new Turnstile(120, 10), scores: new Turnstile(30, 10), reads: new Turnstile(300, 5), own: new Turnstile(30, 10), codes: new Turnstile(10, 10), export: new Turnstile(6, 60) };
  const admit = (gate: Turnstile, request: IncomingMessage) => {
    if (!gate.pass(addressOf(request), clock())) throw new Refused('busy');
  };

  /** Takes a run in. One that would change the board waits for the judge, and so does one that is to get a receipt. Any
   * other has its answer at once. */
  async function handIn({ store, judge, signer }: Desk, request: IncomingMessage): Promise<Fate> {
    const { run, name: given, wave, points, kills, time, tape, calling: said, prove } = await readJson(request, LONGEST_REQUEST);
    const key = keyOf(request), self = readSelf(said === undefined ? 'sword' : said);
    if (!key || !isKey(run) || !self) throw new Refused('request');
    const { calling, vows } = self, sworn = vows.length > 0, as = selfOf(calling, vows);
    const name = tidyName(given);
    if (!name) throw new Refused('name');
    const now = clock();
    const player = store.playerOf(key);
    const claim = store.claim(run, player, now);
    if (claim.state === 'unknown') throw new Refused('ticket');
    if (claim.state === 'counted') {
      // His browser may not have heard the first answer.
      store.rename(player, name);
      return fateOf({ store, judge }, run, player, claim.day, said === undefined ? null : as);
    }
    if (!isLevel(calling, claim, ownRules(judge), sworn)) throw new Refused('rules');
    // Everybody plays the same one there, and the rules leave the vows out of it.
    if (sworn && claim.day !== null) throw new Refused('result');
    const result = { wave, points, kills, time } as RunResult;
    const elapsed = (now - claim.started) / 1000;
    if (!isPossible(result, elapsed, calling, sworn)) throw new Refused('result');
    // Tickets from before the replays carry no rules, and their runs no tape. The last of them ends a day after that release.
    const counts = store.improves(player, result, now, claim.day, as);
    // A receipt is worth a replay only while the judge has time, and there is none for a trial. The run itself is never
    // turned down for it.
    const wanted = counts || (prove === true && !!signer && claim.day === null && !store.crowded(player));
    if (claim.rules === null || !wanted) {
      store.record(run, player, name, result, now, claim.day, as);
      return fateOf({ store, judge }, run, player, claim.day, said === undefined ? null : as);
    }
    const evidence = { rules: claim.rules, tape: tapeOf(tape), longest: Math.ceil(elapsed + LENIENCE) };
    if (store.crowded(player)) throw new Refused('busy');
    store.queue(run, player, name, result, evidence, now, claim.day, as);
    judge.wake();
    return { state: 'checking' };
  }

  /** Without a calling, as a page from before there was a choice asks, it says nothing of his place among his own. */
  function fateOf({ store, judge }: Desk, run: string, player: string, day: string | null, as: Self | null): Fate {
    const fate = store.fate(run, player, clock(), day, as);
    if (fate === 'result') throw new Refused('result');
    // It may have been left behind by a server that has gone since.
    if (fate.state === 'checking') judge.wake();
    return fate;
  }

  /** The rules this server came with. */
  function ownRules({ shelf: { own } }: Judge): string {
    // This is the server's own fault, not that of an old page.
    if (!own) throw new Refused('down');
    return own;
  }

  function deal(store: Store, rules: string, daily: boolean, own: string): Ticket {
    const now = clock();
    const run = store.begin(now, rules, daily, own);
    const deal = { run, callings: [...CALLINGS], vows: [...VOWS], rules: own };
    return daily ? { ...deal, day: dayOf(now), lasts: lastsOf(now) } : deal;
  }

  async function answer(request: IncomingMessage): Promise<unknown> {
    const { pathname, searchParams } = new URL(request.url ?? '/', 'http://board');
    if (!desk) throw new Refused('down');
    const { store, judge } = desk;
    const { shelf } = judge;
    const own = (gate: Turnstile): string => {
      admit(gate, request);
      const key = keyOf(request);
      if (!key) throw new Refused('request');
      return key;
    };

    const ticket = request.method === 'GET' && /^\/api\/runs\/([^/]+)$/.exec(pathname)?.[1];
    if (ticket) {
      const player = store.playerOf(own(gates.reads));
      const claim = isKey(ticket) && store.claim(ticket, player, clock());
      if (!claim || claim.state !== 'counted') throw new Refused('ticket');
      const self = readSelf(searchParams.get('calling'));
      return fateOf(desk, ticket, player, claim.day, self && selfOf(self.calling, self.vows));
    }

    const proven = request.method === 'GET' && /^\/api\/receipts\/([^/]+)$/.exec(pathname)?.[1];
    if (proven) {
      const player = store.playerOf(own(gates.reads));
      const account = searchParams.get('account');
      if (!isKey(proven) || !isAccount(account)) throw new Refused('request');
      const result = desk.signer && store.proofOf(proven, player, clock());
      if (!desk.signer || !result) throw new Refused('ticket');
      return { receipt: desk.signer.write({ run: proven, player: playerMark(player), account, ...result, season: stampOf(result.at) }) } satisfies Signed;
    }

    switch (`${request.method} ${pathname}`) {
      case 'GET /api/healthz':
        store.top('all', 1);
        return { ok: true, rules: shelf.own, waiting: store.waiting(), receipts: desk.signer?.name ?? null, seasons: store.heard(clock()) };

      case 'POST /api/runs': {
        admit(gates.runs, request);
        const { rules, daily } = await readJson(request);
        const own = ownRules(judge);
        if (typeof rules !== 'string' || !shelf.use(rules, clock())) throw new Refused('rules');
        return deal(store, rules, daily === true, own);
      }

      case 'POST /api/scores':
        admit(gates.scores, request);
        return handIn(desk, request);

      case 'GET /api/scores': {
        admit(gates.reads, request);
        const span = searchParams.get('span') ?? 'all', calling = searchParams.get('calling');
        if (!isSpan(span) || (calling !== null && !isCalling(calling))) throw new Refused('request');
        const key = keyOf(request);
        return store.board(span, key && store.playerOf(key), clock(), startOf(searchParams.get('from')), calling);
      }

      case 'POST /api/name': {
        const player = store.playerOf(own(gates.own));
        const name = tidyName((await readJson(request)).name);
        if (!name) throw new Refused('name');
        store.rename(player, name);
        return { name };
      }

      case 'POST /api/passes': {
        const pass = store.pass(store.playerOf(own(gates.own)), clock());
        if (!pass) throw new Refused('request');
        return pass;
      }

      case 'POST /api/links': {
        const key = own(gates.codes);
        const code = tidyCode((await readJson(request)).code);
        const name = code && store.link(key, code, clock());
        if (!name) throw new Refused('code');
        return { name };
      }

      case 'DELETE /api/player':
        store.remove(store.playerOf(own(gates.own)));
        return {};

      default:
        throw new Refused('request', 404);
    }
  }

  /** The one answer that may be long: it is written as fast as it is read. */
  async function exportTo(request: IncomingMessage, response: ServerResponse): Promise<void> {
    if (!desk) throw new Refused('down');
    admit(gates.export, request);
    for (const lines of desk.store.export()) {
      if (!response.headersSent) response.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8' });
      const heard = response.write(lines.map((line) => `${JSON.stringify(line)}\n`).join(''));
      if (!heard) await Promise.race([once(response, 'drain'), once(response, 'close')]);
      if (response.destroyed) return;
    }
    if (!response.headersSent) response.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8' });
    response.end();
  }

  return async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    let status = 200;
    let body: unknown;
    try {
      if (request.method === 'GET' && request.url?.split('?')[0] === '/api/export') return await exportTo(request, response);
      body = await answer(request);
    } catch (error) {
      if (!(error instanceof Refused)) console.error(error);
      // Half an export has to look like one.
      if (response.headersSent) return void response.destroy();
      const { reason, status: code } = error instanceof Refused ? error : new Refused('down');
      status = code;
      body = { error: reason };
    }
    if (response.destroyed) return;
    // Whatever is left of a body that was too long is not worth waiting for.
    if (!request.complete) response.setHeader('Connection', 'close');
    response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(body));
  };
}
