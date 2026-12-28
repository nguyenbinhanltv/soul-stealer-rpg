import type { Calling } from '../world/callings';

/** Who is at this browser, for any screen that wants to know. Nothing of the open world is loaded for it. */
export type Traveler = { name: string; rank?: string; xp: number; area: string };
/** An account that is signed in: how many recovery codes are left and when they were made. */
export type Held = { codes: number; made?: number };
export type Session = {
  v: number;
  name: string | null;
  invite: boolean;
  callings?: Calling[];
  provider?: string;
  linked?: boolean;
  /** `erase`, `codes` and `recover`: the owner has just been at the provider for this. */
  pending?: { target?: Traveler; current?: Traveler; erase?: boolean; codes?: boolean; recover?: boolean };
  /** When this fighter will be erased, unless its owner keeps it before then. */
  leaving?: number;
  note?: string;
  /** Missing while the server keeps accounts closed, null when nobody is signed in. A guest has no account. */
  account?: Held | null;
  fighter?: Traveler;
  /** The open world is away for a moment. Who is here is still true. */
  closed?: boolean;
};
export type Answer = {
  error?: string;
  /** Where the browser has to go before the server does it. */
  url?: string;
  name?: string | null;
  leaving?: number;
  account?: Held | null;
  codes?: string[];
  /** The session is over. */
  out?: boolean;
};
const any = (limit: number, signal?: AbortSignal) =>
  signal ? AbortSignal.any([signal, AbortSignal.timeout(limit)]) : AbortSignal.timeout(limit);

export async function readSession(signal?: AbortSignal): Promise<Session> {
  const r = await fetch('/world/session', { signal: any(8000, signal) });
  if (!r.ok) throw Error('Session unavailable');
  return r.json();
}
export async function askSession(body: object, signal?: AbortSignal): Promise<{ ok: boolean; status: number; data: Answer }> {
  const r = await fetch('/world/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: any(12000, signal),
  });
  return { ok: r.ok, status: r.status, data: await r.json() };
}
