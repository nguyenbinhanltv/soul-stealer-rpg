/** Việc trong ngày: three tasks, how each is done in the Tower, in the open world and in the arena, and what they bring.
 * The lobby, the open world and the arena show this one. */
import { useT } from '../../i18n/useT';
import type { ModeId } from '../../modes';
import { DAILY_ASH } from '../../tower/rewards';
import { perOpponent, remembered } from '../../world/ranks';
import { isDone, pack, taskAsh, waiting, type Task, type TaskKind } from '../../world/tasks';
import { Button } from '../parts/Button';
import { Meter } from '../parts/Meter';
import { useTasks } from './useTasks';
import '../../styles/tasks.css';

const WAYS = {
  wins: { tower: 'tasks.winsTower', world: 'tasks.winsWorld', arena: 'tasks.winsArena' },
  endings: { tower: 'tasks.endingsTower', world: 'tasks.endingsWorld', arena: 'tasks.endingsArena' },
  lords: { tower: 'tasks.lordsTower', world: 'tasks.lordsWorld', arena: 'tasks.lordsArena' },
  far: { tower: 'tasks.farTower', world: 'tasks.farWorld', arena: 'tasks.farArena' },
} as const satisfies Record<TaskKind, Record<ModeId, string>>;

function One({ mode, task, modes }: { mode: ModeId; task: Task; modes: readonly ModeId[] }) {
  const t = useT(mode);
  const name = t(`tasks.${task.kind}`),
    count = t('tasks.count', task);
  return (
    <li className="tasks__one" data-done={isDone(task) || undefined}>
      <div className="tasks__head">
        <h3 className="tasks__name display">{name}</h3>
        <span className="tasks__worth">{task.paid ? t('tasks.taken') : t('tasks.worth', { ash: taskAsh })}</span>
        <span className="tasks__count">{count}</span>
      </div>
      <Meter label={name} value={task.done / task.goal} text={count} className="meter--thin" />
      <dl className="tasks__ways">
        {modes.map((each) => (
          <div key={each}>
            <dt>{t(`glossary.${each}`)}</dt>
            <dd>{t(WAYS[task.kind][each], { pack })}</dd>
          </div>
        ))}
      </dl>
    </li>
  );
}

/** `titled`: there are other things on the page as well. */
export function Tasks({ mode, titled = false }: { mode: ModeId; titled?: boolean }) {
  const t = useT(mode);
  const { view, failed, taking, ask, take } = useTasks();
  const title = titled && <h3 className="menu__label">{t('tasks.title')}</h3>;
  if (!view)
    return (
      <section className="settings__part tasks">
        {title}
        <p role="status">{t(failed ? 'lobby.unreached' : 'carried.loading')}</p>
        {failed && <Button onClick={ask}>{t('lobby.retry')}</Button>}
      </section>
    );
  const minutes = Math.ceil(view.ends / 60),
    { due, now } = waiting(view);
  return (
    <section className="settings__part tasks">
      {title}
      <p className="settings__hint">
        {t('tasks.about')} {t('tasks.fresh', { h: Math.floor(minutes / 60), m: minutes % 60 })}
      </p>
      {view.before.map(({ kind }) => (
        <p key={kind}>{t('tasks.yesterday', { task: t(`tasks.${kind}`) })}</p>
      ))}
      {now.length > 0 && (
        <Button primary sending={taking} onClick={take}>
          {taking ? t('tasks.taking') : t('tasks.take', { ash: now.length * taskAsh })}
        </Button>
      )}
      {failed === 'take' && <p role="alert">{t('tasks.refused')}</p>}
      <ul className="tasks__list">
        {view.tasks.map((task) => (
          <One key={task.kind} mode={mode} task={task} modes={view.modes} />
        ))}
      </ul>
      {view.modes.includes('arena') && <p className="settings__hint">{t('tasks.matches', { n: perOpponent, hours: remembered })}</p>}
      <p className="settings__hint">{due.length > now.length ? t('tasks.full') : t('tasks.room', { left: view.left, most: DAILY_ASH })}</p>
    </section>
  );
}
