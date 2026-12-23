/** Answers /api/*. The production server and the Vite servers share it. */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { isPossible, Turnstile } from './limits.ts';
import { isKey, PLAYER_HEADER, tidyName, type Refusal, type RunResult, type Span } from './protocol.ts';
import { disguise, type Store } from './store.ts';

const ROWS = 50;
const LONGEST_BODY = 2048;
const STATUS: Record<Refusal, number> = { request: 400, name: 422, ticket: 409, result: 422, busy: 429, down: 503 };

class Refused extends Error {
  readonly reason: Refusal;
  readonly status: number;
  constructor(reason: Refusal, status = STATUS[reason]) {
    super(reason);
    this.reason = reason;
    this.status = status;
  }
}

async function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
  // A page of another site cannot send this type without asking first, and it would be told no.
  if (!request.headers['content-type']?.startsWith('application/json')) throw new Refused('request', 415);
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > LONGEST_BODY) throw new Refused('request', 413);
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

function playerOf(request: IncomingMessage): string | null {
  const key = request.headers[PLAYER_HEADER];
  return isKey(key) ? disguise(key) : null;
}

/** Without a store every request is turned down, but turned down politely. */
export function createApi(store: Store | null, clock: () => number = Date.now) {
  const gates = { runs: new Turnstile(120, 10), scores: new Turnstile(60, 10), reads: new Turnstile(300, 5) };
  const admit = (gate: Turnstile, request: IncomingMessage) => {
    if (!gate.pass(addressOf(request), clock())) throw new Refused('busy');
  };

  async function answer(request: IncomingMessage): Promise<unknown> {
    const { pathname, searchParams } = new URL(request.url ?? '/', 'http://board');
    if (!store) throw new Refused('down');
    switch (`${request.method} ${pathname}`) {
      case 'GET /api/healthz':
        store.top('all', 1);
        return { ok: true };

      case 'POST /api/runs':
        admit(gates.runs, request);
        return { run: store.begin(clock()) };

      case 'POST /api/scores': {
        admit(gates.scores, request);
        const { run, name: given, wave, points, kills, time } = await readJson(request);
        const player = playerOf(request);
        if (!player || !isKey(run)) throw new Refused('request');
        const name = tidyName(given);
        if (!name) throw new Refused('name');
        const now = clock();
        const claim = store.claim(run, player, now);
        if (claim.state === 'unknown') throw new Refused('ticket');
        const result = { wave, points, kills, time } as RunResult;
        if (!isPossible(result, (now - claim.started) / 1000)) throw new Refused('result');
        return store.record(run, player, name, result, now);
      }

      case 'GET /api/scores': {
        admit(gates.reads, request);
        const span: Span = searchParams.get('span') === 'week' ? 'week' : 'all';
        return store.board(span, playerOf(request), ROWS, clock());
      }

      default:
        throw new Refused('request', 404);
    }
  }

  return async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    let status = 200;
    let body: unknown;
    try {
      body = await answer(request);
    } catch (error) {
      if (!(error instanceof Refused)) console.error(error);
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
