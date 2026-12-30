/** Asks the server for the tasks of the day, and fetches what they have brought. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { askTasks } from '../../net/account';
import type { TaskView } from '../../world/tasks';

/** Seconds until it asks again by itself after nobody has answered, a little longer each time. */
const WAITS = [10, 20, 40, 60];

export type Asked = {
  view?: TaskView;
  /** Nobody answered, to the question or to the order. */
  failed?: 'ask' | 'take';
  taking: boolean;
  ask(): void;
  take(): void;
};

export function useTasks(): Asked {
  const [view, tell] = useState<TaskView>();
  const [failed, fail] = useState<Asked['failed']>();
  const [taking, turn] = useState(false);
  /** How often in a row nobody has answered. */
  const [misses, miss] = useState(0);
  const leaving = useRef<AbortController>(null);
  const last = useRef(0);

  /** `quiet`: it asks by itself, and what is said about the failure before stays until there is an answer. */
  const send = useCallback((fetching: boolean, quiet = false) => {
    const { signal } = (leaving.current ??= new AbortController()),
      mine = ++last.current;
    // What comes back to an older question knows less.
    const late = () => signal.aborted || mine !== last.current;
    if (!quiet) fail(undefined);
    turn(fetching);
    askTasks(fetching, signal).then(
      (next) => {
        if (late()) return;
        tell(next);
        fail(undefined);
        miss(0);
        turn(false);
      },
      () => {
        if (late()) return;
        fail(fetching ? 'take' : 'ask');
        miss((n) => n + 1);
        turn(false);
      },
    );
  }, []);
  const ask = useCallback(() => send(false), [send]);

  useEffect(() => {
    ask();
    return () => {
      leaving.current?.abort();
      leaving.current = null;
    };
  }, [ask]);
  // Whoever still looks when the day is over is shown the next one.
  useEffect(() => {
    if (!view) return;
    const timer = setTimeout(ask, (view.ends + 1) * 1000);
    return () => clearTimeout(timer);
  }, [view, ask]);
  // The server may be starting again just then, or a device that has slept have no network yet.
  useEffect(() => {
    if (!misses) return;
    const again = () => send(false, true),
      timer = setTimeout(again, WAITS[Math.min(misses, WAITS.length) - 1] * 1000);
    window.addEventListener('online', again);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('online', again);
    };
  }, [misses, send]);

  return { view, failed, taking, ask, take: () => send(true) };
}
