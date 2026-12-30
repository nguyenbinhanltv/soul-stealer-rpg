/** Asks the server for the tasks of the day, and fetches what they have brought. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { askTasks } from '../../net/account';
import type { TaskView } from '../../world/tasks';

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
  const leaving = useRef<AbortController>(null);

  const send = useCallback((fetching: boolean) => {
    const { signal } = (leaving.current ??= new AbortController());
    fail(undefined);
    turn(fetching);
    askTasks(fetching, signal).then(
      (next) => {
        if (signal.aborted) return;
        tell(next);
        turn(false);
      },
      () => {
        if (signal.aborted) return;
        fail(fetching ? 'take' : 'ask');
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

  return { view, failed, taking, ask, take: () => send(true) };
}
