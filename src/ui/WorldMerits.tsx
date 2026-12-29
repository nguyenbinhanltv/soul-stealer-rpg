import { useState } from 'react';
import type { PlainKey } from '../i18n';
import { serverNow } from '../net/world';
import { families, type Family } from '../world/build';
import { previewOf } from '../world/compare';
import { enabled } from '../world/journey';
import {
  crestHue,
  crestOpen,
  dares,
  dareSlack,
  focusTask,
  goalMarks,
  goalsDone,
  goalState,
  marksOf,
  meritCommand,
  merits,
  milestones,
  openPage,
  openVerses,
  pageLimit,
  pathOpen,
  paths,
  setupSaid,
  strokeOpen,
  strokes,
  trial,
  trialState,
  type Path,
} from '../world/merits';
import { meterSaid, profile } from '../world/progression';
import { numbered, thing } from '../world/say';
import { distance, places } from '../world/shore';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm, useAsk } from './parts/Confirm';
import { Mark } from './parts/Mark';
import { Meter } from './parts/Meter';
import { pressing } from './pending';
import { WorldCompare } from './WorldCompare';
import type { AdventureProps } from './WorldAdventure';
import { day, number, useLines, useWords, whyNot } from './words';

const tabs = {
  goals: 'merits.goals',
  training: 'merits.training',
  pages: 'merits.pages',
  strokes: 'merits.strokes',
} as const satisfies Record<string, PlainKey>;
type Tab = keyof typeof tabs;
export function WorldMerits({ hero: h, frame, self, send, track, busy, sending }: AdventureProps) {
  const b = merits(h)!,
    rank = profile(h)!,
    v = useWords(h),
    marks = marksOf(h),
    goal = goalState(h)!;
  const t = useLines(h),
    named = (path: Path) => v(thing(path));
  const [tab, set] = useState<Tab>((marks && !b.pages.some((p) => p.mark === marks)) || trialState(h)?.ready ? 'pages' : 'goals');
  const [verse, pick] = useState('0');
  const blank = openPage(h);
  const forge = frame.area === 'shore' && distance(self, places.forge) <= 12 && !frame.combat;
  // A set goes into use at the forge, so its card does not outlast a walk away from there.
  const about = (asked: string) => [
    ...[goal.index, goal.current?.path, b.spare, b.dare?.kind, h.active, blank],
    /^(spare:swap|wear:)/.test(asked) && forge,
  ];
  const [confirm, ask, sent] = useAsk(frame, about, busy);
  const act = (arg: string) => {
    sent();
    send('path:merit:' + arg);
  };
  const own = pressing(send, sending, 'path:merit:');
  const toForge = <Button onClick={() => track(frame.area === 'shore' ? 'forge' : 'ferry')}>{t('relics.pin')}</Button>;
  /** Takes a set that was written down into use. The card says first what goes with the one that is worn. */
  const change = (arg: string, label: string, primary = false) => {
    if (!enabled(h, 'relics') && !primary) return <Button {...own(arg)}>{label}</Button>;
    if (confirm !== arg)
      return (
        <Button primary={primary} disabled={busy} onClick={() => (enabled(h, 'relics') ? ask(arg) : act(arg))}>
          {label}
        </Button>
      );
    const site = { area: frame.area, x: self.x, z: self.z };
    let shown: ReturnType<typeof previewOf>;
    try {
      shown = previewOf(h, (copy) => meritCommand(copy, site, arg, serverNow()));
    } catch (e) {
      return (
        <>
          <p className="world-unmet">{v(whyNot(e))}</p>
          <Button onClick={() => ask('')}>{t('common.back')}</Button>
        </>
      );
    }
    const { before, after } = shown;
    return (
      <>
        <WorldCompare before={before} after={after} />
        <Confirm label={t('relics.confirm')} busy={busy} onConfirm={() => act(arg)} onCancel={() => ask('')}>
          <p>{label}</p>
        </Confirm>
      </>
    );
  };
  const swap = () => b.spare && change('spare:swap', t('merits.swap', { n: h.active + 1 }), true);
  const reuse = (arg: string) => forge && change(arg, t('merits.reuse', { n: h.active + 1 }));
  const locked = (xp: number) => h.xp < xp && <p className="world-unmet">{t('chronicle.opensAt', { xp })}</p>;
  const choices = (Object.keys(paths) as Path[]).filter((p) => pathOpen(h, p));
  const task = focusTask(h),
    road = trialState(h);
  const words = (
    <Choice
      label={t('merits.motto')}
      className="choice--words"
      options={Array.from({ length: openVerses(b) }, (_, i) => ({
        name: v(numbered('verse', i)),
        value: String(i),
        content: v(numbered('verse', i)),
      }))}
      value={verse}
      onChange={pick}
    />
  );
  return (
    <>
      <p className="settings__label">
        {t('merits.goalsOf', { done: goalsDone(b) })} · {t('things.marks', { n: marks })} ·{' '}
        {t('merits.pageCount', { n: b.pages.length + (b.trials?.length ?? 0) })}
      </p>
      <Choice
        label={t('field.merits')}
        className="choice--words"
        options={Object.entries(tabs).map(([value, name]) => ({ value, name: t(name), content: t(name) }))}
        value={tab as string}
        onChange={(id) => {
          set(id as Tab);
          ask('');
        }}
      />
      {tab === 'goals' && (
        <>
          <p>{t('merits.goalsRule')}</p>
          {goal.current ? (
            <>
              <h3 className="display">
                {t('merits.goalAt', { n: goal.index + 1 })} · {named(goal.current.path)}
              </h3>
              <Meter
                label={t('merits.goal')}
                className="meter--thin"
                value={goal.done! / goal.need!}
                text={number(goal.done!) + ' / ' + number(goal.need!)}
              />
              <p>
                {number(goal.done!)}/{number(goal.need!)} {t(paths[goal.current.path][1])}
              </p>
              {goal.ready ? (
                <Button primary disabled={busy} onClick={() => act('claim')}>
                  {t('merits.claim')}
                </Button>
              ) : confirm.startsWith('goal:') ? (
                <Confirm
                  label={t('merits.changeTo', { path: named(confirm.slice(5) as Path) })}
                  busy={busy}
                  onConfirm={() => act(confirm)}
                  onCancel={() => ask('')}
                >
                  <p>
                    {goal.done! > 0
                      ? t('merits.restartLosing', { done: goal.done!, unit: t(paths[goal.current.path][1]) })
                      : t('merits.restart')}
                  </p>
                </Confirm>
              ) : (
                <div className="world-row">
                  {choices
                    .filter((p) => p !== goal.current!.path)
                    .map((p) => (
                      <Button key={p} onClick={() => ask('goal:' + p)}>
                        {t('merits.changeTo', { path: named(p) })}
                      </Button>
                    ))}
                </div>
              )}
            </>
          ) : goal.at === undefined ? (
            <p>{t('merits.allDone')}</p>
          ) : goal.open ? (
            <>
              <h3 className="display">{t('merits.choose', { n: goal.index + 1 })}</h3>
              {choices.map((p) => (
                <div key={p} className="world-recipe">
                  <p>
                    {t('merits.goalRule', { need: paths[p][0], unit: t(paths[p][1]) })}
                  </p>
                  <Button {...own('goal:' + p)}>{named(p)}</Button>
                </div>
              ))}
            </>
          ) : (
            <p className="world-unmet">
              {t('merits.goalOpens', { n: goal.index + 1, xp: goal.at, left: goal.at - h.xp })}
            </p>
          )}
          {goalMarks.map((xp, i) => (
            <div key={xp} className="world-row world-recipe world-milestone">
              <span>
                {b.goals[i]?.done ? (
                  <Mark of="done" says={t('relics.done')} />
                ) : b.goals[i] ? (
                  <Mark of="full" says={t('plan.doing')} />
                ) : (
                  <Mark of="hollow" says={t('merits.closed')} />
                )}{' '}
                {b.goals[i] ? named(b.goals[i].path) : t('merits.goalNo', { n: i + 1 })}
              </span>
              <span>{number(xp)}</span>
            </div>
          ))}
        </>
      )}
      {tab === 'training' && (
        <>
          <h3 className="display">{t('craft.familyLesson')}</h3>
          {locked(milestones.focus) || (
            <>
              <p>
                {task
                  ? v(task[1])
                  : b.focus
                    ? t('merits.lessonDone', { family: v(thing(b.focus)) })
                    : t('craft.pinFamily')}
              </p>
              <div className="world-row">
                {families.map((f) => (
                  <Button key={f} aria-pressed={b.focus === f} {...own('focus:' + (b.focus === f ? 'off' : f))}>
                    {v(thing(f))}
                  </Button>
                ))}
              </div>
            </>
          )}
          <h3 className="display">{t('merits.spare')}</h3>
          {locked(milestones.spare) || (
            <>
              <p>
                {b.spare
                  ? v(setupSaid(b.spare))
                  : t('merits.spareRule', { n: h.active + 1 })}
              </p>
              {!forge ? (
                toForge
              ) : confirm === 'spare:save' && b.spare ? (
                <Confirm label={t('merits.overwrite')} busy={busy} onConfirm={() => act('spare:save')} onCancel={() => ask('')}>
                  <p>
                    {t('merits.overwriteRule', { n: h.active + 1, setup: v(setupSaid(b.spare)) })}
                  </p>
                </Confirm>
              ) : confirm === 'spare:swap' ? (
                swap()
              ) : (
                <div className="world-row">
                  {swap()}
                  <Button disabled={busy} onClick={() => (b.spare ? ask('spare:save') : act('spare:save'))}>
                    {t('merits.saveSet', { n: h.active + 1 })}
                  </Button>
                </div>
              )}
            </>
          )}
          <h3 className="display">{t('merits.dares')}</h3>
          {locked(milestones.dare) || (
            <>
              {b.dare && (
                <>
                  <p>
                    {v(numbered('dare', b.dare.kind))}
                    {b.dare.family ? ' · ' + v(thing(b.dare.family)) : ''} · {b.dare.count}/{dares[b.dare.kind][0]}
                    {b.dare.kind === 0 && ' · ' + t('craft.otherFamily') + ' ' + (b.dare.miss ?? 0) + '/' + dareSlack}
                  </p>
                  {confirm === 'dare:off' ? (
                    <Confirm
                      label={t('merits.dropDare')}
                      busy={busy}
                      onConfirm={() => act('dare:off')}
                      onCancel={() => ask('')}
                    >
                      <p>{t('merits.dropRule', { n: b.dare.count })}</p>
                    </Confirm>
                  ) : (
                    <Button disabled={busy} onClick={() => (b.dare!.count ? ask('dare:off') : act('dare:off'))}>
                      {t('merits.dropDare')}
                    </Button>
                  )}
                </>
              )}
              {!b.dare &&
                dares.map(([, rule], i) => (
                  <div key={rule} className="world-recipe">
                    <p>
                      {v(numbered('dare', i))} · {t('merits.passed', { n: b.won[i] })}
                    </p>
                    <p>{t(rule)}</p>
                    <div className="world-row">
                      {i === 0 ? (
                        families.map((f) => (
                          <Button key={f} {...own('dare:0:' + f)}>
                            {v(thing(f))}
                          </Button>
                        ))
                      ) : (
                        <Button {...own('dare:' + i)}>{t('merits.takeDare')}</Button>
                      )}
                    </div>
                  </div>
                ))}
            </>
          )}
        </>
      )}
      {tab === 'pages' && (
        <>
          {!rank.final ? (
            <p>
              {t('craft.pageRule')}
            </p>
          ) : (
            <>
              <Meter label={t('merits.nextMark')} className="meter--thin" value={rank.ratio} text={v(meterSaid(rank))} />
              <p>
                {t('merits.markIn', { n: marks + 1, xp: rank.remaining })}
              </p>
              {blank && (
                <>
                  <h3 className="display">{t('merits.pageFor', { n: blank })}</h3>
                  {words}
                  {confirm === 'page' ? (
                    <Confirm
                      label={t('merits.write')}
                      busy={busy}
                      onConfirm={() => act('page:' + blank + ':' + verse)}
                      onCancel={() => ask('')}
                    >
                      <p>
                        {t('merits.bookFull', { limit: pageLimit, mark: Math.min(...b.pages.map((p) => p.mark)) })}
                      </p>
                    </Confirm>
                  ) : (
                    <Button
                      primary
                      disabled={busy}
                      onClick={() => (b.pages.length < pageLimit ? act('page:' + blank + ':' + verse) : ask('page'))}
                    >
                      {t('merits.write')}
                    </Button>
                  )}
                </>
              )}
            </>
          )}
          {b.pages.map((p) => (
            <div key={p.mark} className="world-recipe">
              <p>
                {t('merits.markNo', { n: p.mark })} · {day(p.at)}
              </p>
              <p className="display-italic">{v(numbered('verse', p.verse))}</p>
              <p>{v(setupSaid(p))}</p>
              {reuse('wear:' + p.mark)}
            </div>
          ))}
          <h3 className="display">
            {road ? t('merits.stretchPage', { n: road.step }) : t('merits.stretchPages')}
          </h3>
          {h.xp < trial.from ? (
            locked(trial.from)
          ) : road ? (
            <>
              <p className={road.ready || road.fresh ? undefined : 'world-unmet'}>
                {road.ready
                  ? t('merits.tried')
                  : road.fresh
                    ? t('merits.freshSet')
                    : t('craft.pageTwice')}
              </p>
              <Meter
                label={t('merits.trySet')}
                className="meter--thin"
                value={road.done / trial.kills}
                text={road.done + ' / ' + trial.kills}
              />
              {road.ready ? (
                <>
                  {words}
                  <Button primary disabled={busy} onClick={() => act('trial:' + verse)}>
                    {t('merits.write')}
                  </Button>
                </>
              ) : (
                <p>
                  {t('merits.byHand', { done: road.done, need: trial.kills })}
                </p>
              )}
            </>
          ) : (
            <p>
              {h.xp < trial.to
                ? t('merits.stretchDone', { xp: trial.every })
                : t('craft.pageLast')}
            </p>
          )}
          {b.trials?.map((p) => (
            <div key={p.mark} className="world-recipe">
              <p>
                {t('merits.stretchNo', { n: p.mark })} · {day(p.at)}
              </p>
              <p className="display-italic">{v(numbered('verse', p.verse))}</p>
              <p>{v(setupSaid(p))}</p>
              {reuse('wear:road:' + p.mark)}
            </div>
          ))}
          {b.pages.length + (b.trials?.length ?? 0) > 0 && !forge && toForge}
        </>
      )}
      {tab === 'strokes' && (
        <>
          <p>{t('merits.strokeRule', { book: t('craft.book') })}</p>
          {strokes.map(([color, kind, n], i) => (
            <div key={color} className="settings__line world-recipe">
              <span style={{ color }}>{v(numbered('stroke', i))}</span>
              {strokeOpen(h, i) ? (
                <Button aria-pressed={h.style === 'stroke-' + i} {...own('style:stroke:' + i)}>
                  {h.style === 'stroke-' + i ? t('relics.alternate-true') : t('merits.use')}
                </Button>
              ) : (
                <span className="world-unmet">
                  {kind === 'goal' ? t('merits.needGoals', { n }) : t('merits.needMarks', { n })}
                </span>
              )}
            </div>
          ))}
          <h3 className="display">{t('craft.marksByFamily')}</h3>
          {locked(milestones.crest) ||
            families.map((f: Family) => (
              <div key={f} className="settings__line world-recipe">
                <span style={{ color: crestHue[f] }}>{v(thing(f))}</span>
                {crestOpen(h, f) ? (
                  <Button aria-pressed={h.style === 'crest-' + f} {...own('style:crest:' + f)}>
                    {t(h.style === 'crest-' + f ? 'relics.alternate-true' : 'merits.use')}
                  </Button>
                ) : (
                  <span className="world-unmet">{t('merits.crestRule')}</span>
                )}
              </div>
            ))}
        </>
      )}
    </>
  );
}
