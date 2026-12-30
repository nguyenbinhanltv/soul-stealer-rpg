/**
 * Asks the server who is here, for the lobby and for the pages that open over it. Nobody waits for the answer: the tower is
 * open without one. All who show it share one question, one answer and one wait until the next question. What a page has
 * heard the lobby below it knows as well, and goes on asking when the page is closed.
 */
import { useEffect, useSyncExternalStore } from 'react';
import { readSession, type Session } from '../../net/account';
import { known as spoken } from '../../world/protocol';
import type { Known } from './doors';

/** Seconds until it asks again by itself, a little longer after each failure. */
const WAITS = [10, 20, 40, 60];
/** What it was told last. Whoever comes back to the lobby finds it as it was until the next answer is here. `left`: the
 * seconds until it asks again, or nothing while it is asking. */
let state: { known: Known; left?: number } = { known: { reach: 'asking' } };
const shown = new Set<() => void>();
function tell(next: Partial<typeof state>) {
  state = { ...state, ...next };
  for (const each of shown) each();
}
const subscribe = (change: () => void) => {
  shown.add(change);
  return () => void shown.delete(change);
};
const read = () => state;

/** For whoever is not in the lobby and does not ask by himself: whether the server had the arena open. */
export const arenaWasOpen = () => state.known.session?.arena === true;
/** The same for the tasks of the day. */
export const tasksWereOpen = () => state.known.session?.tasks === true;
/** The first question, sent while the game is still loading. */
let first: Promise<Session> | undefined;
/** The lobby can then open with every mode in its place, and none comes in later above the button he is about to press. */
export function askEarly() {
  first = readSession();
  // It may fail before there is a lobby to say so.
  first.catch(() => {});
}

/** Nobody answered at all, or somebody did who cannot serve. */
const unreachable = (error: unknown) => error instanceof TypeError || (error as Error).name === 'TimeoutError';

const told = (session: Session): Known => ({ reach: session.closed ? 'closed' : spoken(session.v) ? 'here' : 'old', session });

let failures = 0;
/** The question that is on its way, or the last one. */
let question = new AbortController();
let clock: ReturnType<typeof setTimeout> | undefined;

function ask() {
  drop();
  const mine = (question = new AbortController());
  const learn = (known: Known) => {
    if (mine.signal.aborted) return;
    const shut = known.reach === 'away' || known.reach === 'closed';
    if (!shut) failures = 0;
    tell({ known });
    if (shut) wait(WAITS[Math.min(failures++, WAITS.length - 1)]);
  };
  const asked = first ?? readSession(mine.signal);
  first = undefined;
  asked.then(
    (session) => learn(told(session)),
    (error: unknown) => learn({ reach: unreachable(error) ? 'away' : 'closed', session: state.known.session }),
  );
}
function wait(left: number) {
  tell({ left });
  clock = setTimeout(() => (left > 1 ? wait(left - 1) : ask()), 1000);
}
function drop() {
  question.abort();
  clearTimeout(clock);
  if (state.left !== undefined) tell({ left: undefined });
}
const online = () => state.known.reach === 'away' && ask();

/** How many are there for whom it asks. */
let asking = 0;
function join() {
  if (!asking++) window.addEventListener('online', online);
  // Whoever opens a page wants to know how it stands now.
  ask();
  return () => {
    if (--asking) return;
    window.removeEventListener('online', online);
    drop();
  };
}

export function useSession(on: boolean): { known: Known; left?: number; ask(): void } {
  const { known, left } = useSyncExternalStore(subscribe, read, read);
  useEffect(() => (on ? join() : undefined), [on]);
  return { known, left, ask };
}
