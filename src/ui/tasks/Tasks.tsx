/** Việc trong ngày: three tasks, how each is done in the Tower, in the open world and in the arena, and what they bring.
 * The lobby, the open world and the arena show this one. */
import { useT } from '../../i18n/useT';
import type { ModeId } from '../../modes';
import { DAILY_ASH } from '../../tower/rewards';
import { perOpponent, remembered } from '../../world/ranks';
import { isDone, pack, taskAsh, waiting, type Extra, type Task, type TaskKind, type TaskView } from '../../world/tasks';
import { Button } from '../parts/Button';
import { Meter } from '../parts/Meter';
import { useTasks } from './useTasks';
import '../../styles/tasks.css';

/** What counts in each mode. Some ways of the open world are there only with a feature of their own. */
const WAYS = {
  wins: { tower: [['tasks.winsTower']], world: [['tasks.felled'], ['tasks.stage', 'runs'], ['tasks.part', 'hunts']], arena: [['tasks.winsArena']] },
  endings: { tower: [['tasks.endingsTower']], world: [['tasks.gate'], ['tasks.stage', 'runs'], ['tasks.hunt', 'hunts'], ['tasks.rift', 'rift']], arena: [['tasks.endingsArena']] },
  lords: { tower: [['tasks.lordsTower']], world: [['tasks.gate'], ['tasks.warden'], ['tasks.lord', 'runs'], ['tasks.huntLord', 'hunts']], arena: [['tasks.lordsArena']] },
  far: { tower: [['tasks.farTower']], world: [['tasks.dungeon', 'runs'], ['tasks.hunt', 'hunts']], arena: [['tasks.farArena']] },
} as const satisfies Record<TaskKind, Record<ModeId, readonly (readonly [words: string, needs?: Extra])[]>>;
type Words = (typeof WAYS)[TaskKind][ModeId][number][0];
const waysOf = (kind: TaskKind, mode: ModeId, extras: readonly Extra[]) =>
  (WAYS[kind][mode] as readonly (readonly [Words, Extra?])[]).filter(([, needs]) => !needs || extras.includes(needs)).map(([words]) => words);

function One({ mode, task, modes, extras }: { mode: ModeId; task: Task } & Pick<TaskView, 'modes' | 'extras'>) {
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
            <dd>
              {waysOf(task.kind, each, extras)
                .map((words) => t(words, { pack }))
                .join(' · ')}
            </dd>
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
        <p role="status">{t(failed ? 'lobby.unreached' : 'tasks.reading')}</p>
        {failed && <Button onClick={ask}>{t('lobby.retry')}</Button>}
      </section>
    );
  const minutes = Math.ceil(view.ends / 60),
    { due, now } = waiting(view);
  return (
    <section className="settings__part tasks">
      {title}
      {failed === 'ask' && (
        <>
          <p role="alert">{t('lobby.unreached')}</p>
          <Button onClick={ask}>{t('lobby.retry')}</Button>
        </>
      )}
      <p className="settings__hint">
        {view.modes.length > 1 && t('tasks.any')} {t('tasks.missed')} {failed !== 'ask' && t('tasks.fresh', { h: Math.floor(minutes / 60), m: minutes % 60 })}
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
          <One key={task.kind} mode={mode} task={task} modes={view.modes} extras={view.extras} />
        ))}
      </ul>
      {view.modes.includes('arena') && <p className="settings__hint">{t('tasks.matches', { n: perOpponent, hours: remembered })}</p>}
      <p className="settings__hint">{due.length > now.length ? t('tasks.full') : t('tasks.room', { left: view.left, most: DAILY_ASH })}</p>
    </section>
  );
}
