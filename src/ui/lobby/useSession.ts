/** Asks the server who is here, for the lobby. Nobody waits for the answer: the tower is open without one. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { readSession, type Session } from '../../net/account';
import { known as spoken } from '../../world/protocol';
import type { Known } from './doors';

/** Seconds until it asks again by itself, a little longer after each failure. */
const WAITS = [10, 20, 40, 60];
/** What it was told last. Whoever comes back to the lobby finds it as it was until the next answer is here. */
let last: Known = { reach: 'asking' };
/** All who show it. What one of them hears the others know as well, as the lobby does under a page that is open over it. */
const hearing = new Set<(known: Known) => void>();
/** For whoever is not in the lobby and does not ask by himself: whether the server had the arena open. */
export const arenaWasOpen = () => last.session?.arena === true;
/** The same for the tasks of the day. */
export const tasksWereOpen = () => last.session?.tasks === true;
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

/** `left`: the seconds until it asks again, or nothing while it is asking. */
export function useSession(on: boolean): { known: Known; left?: number; ask(): void } {
  const [known, tell] = useState(last);
  const [round, turn] = useState(0);
  const [left, count] = useState<number>();
  const failures = useRef(0);
  useEffect(() => {
    hearing.add(tell);
    return () => void hearing.delete(tell);
  }, []);
  const ask = useCallback(() => {
    count(undefined);
    turn((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!on) return;
    const leaving = new AbortController();
    const learn = (next: Known) => {
      if (leaving.signal.aborted) return;
      last = next;
      for (const each of hearing) each(next);
      const shut = next.reach === 'away' || next.reach === 'closed';
      count(shut ? WAITS[Math.min(failures.current++, WAITS.length - 1)] : undefined);
      if (!shut) failures.current = 0;
    };
    const asked = first ?? readSession(leaving.signal);
    first = undefined;
    asked.then(
      (session) => learn(told(session)),
      (error: unknown) => learn({ reach: unreachable(error) ? 'away' : 'closed', session: last.session }),
    );
    return () => leaving.abort();
  }, [on, round]);

  useEffect(() => {
    if (left === undefined) return;
    const timer = setTimeout(() => (left > 1 ? count(left - 1) : ask()), 1000);
    return () => clearTimeout(timer);
  }, [left, ask]);

  useEffect(() => {
    if (!on) return;
    const back = () => last.reach === 'away' && ask();
    window.addEventListener('online', back);
    return () => window.removeEventListener('online', back);
  }, [on, ask]);

  return { known, left, ask };
}
