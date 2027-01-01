import { heardNow } from '../../server/terms';
import type { Say } from '../i18n';
import type { Gear } from '../game/schoolBuild';
import type { Friend } from '../world/versus';
import type { Farthest } from '../tower/profile';
import type { BodyId } from '../world/bodies';
import type { Calling } from '../world/callings';
import type { BoardId, Ladder, RankBoard, Standing, Standings } from '../world/ranks';
import type { Dungeon } from '../world/runs';
import type { Saying } from '../world/say';
import type { Seasons } from '../world/terms';
import type { TaskView } from '../world/tasks';

/** A piece that is worn, and how far it has been reinforced. */
export type Worn = { model: Gear; level: number };
/** What a fighter has on them in the open world. Without `coins` the server has no market, and without `might` it counts none. */
export type Carried = { weapon: Worn; charm: Worn; ash: number; coins?: number; might?: number };
/** Who is at this browser, for any screen that wants to know. Nothing of the open world is loaded for it. */
export type Traveler = {
  name: string;
  rank?: string;
  xp: number;
  area: string;
  /** Missing for whoever set out before there was a choice. They fight with the sword. */
  calling?: Calling;
  /** Missing until he has chosen, see `bodyOf`. */
  body?: BodyId;
  /** How many doors between the realms are behind them, where the server keeps realms. */
  passed?: number;
  /** Only where the server keeps the Tower on the account. */
  carried?: Carried;
};
/** An account that is signed in: how many recovery codes are left and when they were made. With `until` it has just been
 * recovered, and until then somebody else can still have it back: with a code, or as `former` by signing in as before.
 * With neither of the two it was taken back for good. `due`: that time is over, and there are no codes for the next one.
 * `waiting` is when a set was made that nobody has said to have kept. It works for an hour. `leaving`: without a fighter,
 * the account will be deleted then, unless its owner keeps it. */
export type Held = { leaving?: number; codes: number; made?: number; waiting?: number; until?: number; former?: boolean; due?: boolean };
/** What is left to do for somebody whose account changed hands: sign in again, because it came `back`; sign in as the
 * `former` holder or type another code; only type a `code`; or ask the `operator`, who finds it by `ref`. */
export type Moved = { at: number; until: number; way: 'back' | 'former' | 'code' | 'operator'; ref?: string };
/** A new set of codes. It counts once the page has said that they were kept. */
export type CodeSet = { set: string; codes: string[] };
export type Session = {
  v: number;
  name: string | null;
  invite: boolean;
  callings?: Calling[];
  /** What the fighter here is, if not a swordsman. */
  calling?: Calling;
  provider?: string;
  linked?: boolean;
  /** `erase`, `codes` and `recover`: the owner has just been at the provider for this. `undo`: a recovery code took the
   * account away from them, and they can have it back. */
  pending?: {
    target?: Traveler;
    current?: Traveler;
    erase?: boolean;
    codes?: boolean;
    recover?: boolean;
    undo?: { at: number; until: number };
  };
  /** The account of this browser went to somebody else, or back. */
  moved?: Moved;
  /** When this fighter will be erased, unless its owner keeps it before then. */
  leaving?: number;
  note?: string;
  /** The note as a code. */
  said?: Saying[];
  /** The arena is open. */
  arena?: boolean;
  /** An account alone is enough for it. */
  even?: boolean;
  /** The fighter here was made for the arena, without an invitation, and has not shown one since. */
  arenaOnly?: boolean;
  /** Where the fighter here stands in it. Missing while there is no playing for a place. */
  ranked?: Standing;
  /** The same on the ladder of equal numbers. */
  fair?: Standing;
  /** The boards of the open world are open, and beside that of the realms there is one for each of these dungeons. */
  boards?: Dungeon[];
  /** Whoever is signed in where the server keeps the Tower: the mark of the account (`TowerView`), and the farthest run in it. */
  tower?: { account: string; record: Farthest | null };
  /** When the seasons are, and what they have brought. Missing while they are switched off. */
  season?: Seasons;
  /** There are tasks for today. */
  tasks?: boolean;
  /** Missing while the server keeps accounts closed, null when nobody is signed in. A guest has no account. */
  account?: Held | null;
  /** Whoever plays here, as far as the lobby shows him. Missing while the server keeps accounts closed. */
  fighter?: Traveler;
  /** The open world is away for a moment. Who is here is still true. */
  closed?: boolean;
};
export type Answer = {
  error?: string;
  /** Why not, as a code. */
  said?: Saying[];
  /** With whoever has just come in: the version in which the server speaks to this one. */
  v?: number;
  /** Where the browser has to go before the server does it. */
  url?: string;
  name?: string | null;
  leaving?: number;
  account?: Held | null;
  codes?: string[];
  set?: string;
  /** The session is over. */
  out?: boolean;
};
/** A refusal or a note of the entry in the words of the page, or as the sentence that came with it where the page has none
 * for it. Nobody has a class here yet, so this does without the reader of the open world. */
export function answered(t: Say, sentence = '', said: readonly Saying[] = []): string {
  const lines = said.map(({ code, params }) => (t as (key: string, filling?: Saying['params']) => string)(code, params));
  return lines.length && lines.every(Boolean) ? lines.join(' · ') : sentence;
}
const any = (limit: number, signal?: AbortSignal) =>
  signal ? AbortSignal.any([signal, AbortSignal.timeout(limit)]) : AbortSignal.timeout(limit);

let spoken = 0;
/** The version of the protocol in which the server speaks to this fighter, as far as it has been asked. */
export const versionSpoken = () => spoken;
export async function readSession(signal?: AbortSignal): Promise<Session> {
  const r = await fetch('/world/session', { signal: any(8000, signal) });
  if (!r.ok) throw Error('Session unavailable');
  const session: Session = await r.json();
  spoken = session.v;
  heardNow(session.season);
  return session;
}
/** Who of his friends is there to be asked for a match, and how strong he is himself beside them. */
export type Company = { might: number; friends: Friend[] };
export async function readFriends(signal?: AbortSignal): Promise<Company> {
  const r = await fetch('/world/friends', { signal: any(8000, signal) });
  if (!r.ok) throw Error('Friends unavailable');
  return r.json();
}
/** A page of a board of the arena, from 0 on, or the one that the own line is on. */
export async function readRanks(board: BoardId, page: number | 'mine', signal?: AbortSignal, term?: number, of: Ladder = 'own'): Promise<RankBoard> {
  const r = await fetch(`/world/ranks?board=${board}&page=${page}${term ? `&term=${term}` : ''}${of === 'even' ? '&of=even' : ''}`, { signal: any(8000, signal) });
  if (!r.ok) throw Error('Board unavailable');
  const ranks: RankBoard = await r.json();
  heardNow(ranks.calendar);
  return ranks;
}
/** How many look for a match in the arena at this moment, by what both would fight with. */
export async function readWaiting(signal?: AbortSignal): Promise<Record<Ladder, number>> {
  const r = await fetch('/world/waiting', { signal: any(8000, signal) });
  if (!r.ok) throw Error('Arena unavailable');
  return r.json();
}
/** Where somebody stands on the ladders that are open to them. */
export const placesOf = (session?: Pick<Session, 'ranked' | 'fair'>): Standings => ({ own: session?.ranked, even: session?.fair });
/** Shows one of the honours of the seasons with the name, by its mark (`markOf`), or none of them. */
export async function wearHonour(wear: string | null, signal?: AbortSignal): Promise<void> {
  const r = await fetch('/world/season', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ wear }), signal: any(8000, signal) });
  if (!r.ok) throw Error('Season unavailable');
}
/** The tasks of today. `fetch` books what he has done first. */
export async function askTasks(fetching = false, signal?: AbortSignal): Promise<TaskView> {
  const order = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' };
  const r = await fetch('/world/tasks', { ...(fetching && order), signal: any(8000, signal) });
  if (!r.ok) throw Error('Tasks unavailable');
  return r.json();
}
export async function askSession(body: object, signal?: AbortSignal): Promise<{ ok: boolean; status: number; data: Answer }> {
  const r = await fetch('/world/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: any(12000, signal),
  });
  const data: Answer = await r.json();
  if (r.ok && data.v) spoken = data.v;
  return { ok: r.ok, status: r.status, data };
}
