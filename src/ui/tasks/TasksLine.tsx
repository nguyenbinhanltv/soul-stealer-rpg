/** One quiet line in the corner of the lobby: how many of the tasks of the day are done, or what waits to be fetched. */
import { useT } from '../../i18n/useT';
import { isDone, taskAsh, waiting } from '../../world/tasks';
import { useTasks } from './useTasks';

export function TasksLine({ open }: { open(): void }) {
  const t = useT('tower');
  const { view } = useTasks();
  if (!view) return null;
  const { now } = waiting(view),
    done = view.tasks.filter(isDone).length;
  return (
    <button type="button" className="lobby__link lobby__saves" onClick={open}>
      {now.length ? t('tasks.waits', { ash: now.length * taskAsh }) : `${t('tasks.title')} ${t('tasks.count', { done, goal: view.tasks.length })}`}
    </button>
  );
}
