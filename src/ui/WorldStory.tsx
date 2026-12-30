import { useState } from 'react';
import { chapterTitle, work } from '../world/agenda';
import {
  carved,
  barred,
  carveAt,
  chapterOf,
  ending,
  journal,
  meet,
  nextCarving,
  reading,
  repeatGoal,
  repeats,
  storyGoal,
  workReady,
  type PointOfInterest,
} from '../world/story';
import { say, spot, type Saying } from '../world/say';
import { doorSaid, vowed } from '../world/runs';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm, useAsk } from './parts/Confirm';
import { pressing } from './pending';
import { opening, useLines, useWords } from './words';
import type { AdventureProps } from './WorldAdventure';

/** What the book tells of a chapter, of the side job in it and of a job that comes again, by their numbers. */
const carving = (i: number, n: number) => say(`story.carving${i}x${n}` as 'story.carving0x0');
const tale = (i: number, n: number) => say(`story.carving${i}x${n}Tale` as 'story.carving0x0Tale');
const echo = (chapter: number, choice: number) => say(`story.echo${chapter}x${choice}` as 'story.echo0x0');
/** Who gives the jobs that come again: two of them come from the smith. */
const givers = [0, 1, 3, 1];
export function WorldStory({ hero: h, frame, self, send, track, open, busy, sending }: AdventureProps) {
  const t = useLines(h),
    read = useWords(h);
  const s = h.journey!.story;
  const [tab, set] = useState(s.pinned.startsWith('work') ? 'jobs' : 'tale');
  const who = (chapter: number) => t(`chronicle.visitor${chapter}` as 'chronicle.visitor0');
  const line = (chapter: number) => t(`chronicle.line${chapter}` as 'chronicle.line0');
  const choice = (chapter: number, i: number) => t(`chronicle.choice${chapter}x${i}` as 'chronicle.choice0x0');
  const prize = (i: number) => t(`story.job${i}` as 'story.job0');
  /** What came of the answers so far reads on as one text. */
  const told = (said: readonly Saying[]) => said.map(read).join(' ');
  const [memory, review] = useState(-1);
  const [alternative, other] = useState(false);
  const point = { ...self, area: frame.area };
  const at = (target: PointOfInterest) => meet(target, point) && !frame.dead && !frame.combat;
  const own = pressing(send, sending, 'path:story:');
  const n = chapterOf(s),
    part = journal[n],
    goal = storyGoal(h),
    shut = barred(h);
  const [asked, ask, sent] = useAsk(frame, () => [n, s.oath, !!part && at(part.stop)], busy);
  function pin(key: string, target: PointOfInterest) {
    const id = target.area === frame.area ? target.id : 'ferry';
    return (
      <div className="world-row">
        <Button aria-pressed={s.pinned === key} {...own('pin:' + (s.pinned === key ? 'off' : key))}>
          {s.pinned === key ? t('chronicle.unfollow') : t('chronicle.follow')}
        </Button>
        {!at(target) && <Button onClick={() => track(id)}>{t('chronicle.pin', { place: read(spot(frame.area, id)) })}</Button>}
      </div>
    );
  }
  function decision(labels: string[], keys: string[]) {
    const k = keys.indexOf(asked);
    if (k >= 0)
      return (
        <Confirm
          label={t('relics.confirm')}
          busy={busy}
          onConfirm={() => {
            sent();
            send('path:story:' + asked);
          }}
          onCancel={() => ask('')}
        >
          <p>
            {labels[k]} · {t('chronicle.otherBranch')}
          </p>
        </Confirm>
      );
    return (
      <div className="world-row">
        {labels.map((label, i) => (
          <Button key={label} disabled={busy} onClick={() => ask(keys[i])}>
            {label}
          </Button>
        ))}
      </div>
    );
  }
  return (
    <>
      <Choice
        label={t('chronicle.follow')}
        className="choice--words"
        value={tab}
        options={[
          { value: 'tale', content: t('chronicle.tale') },
          { value: 'jobs', content: t('chronicle.jobs') },
          { value: 'memories', content: t('chronicle.memories') },
        ].map((o) => ({ ...o, name: o.content }))}
        onChange={(next) => {
          set(next);
          ask('');
        }}
      />
      {tab === 'tale' && (
        <>
          {part && goal ? (
            <>
              <p className="settings__label">
                {t('chronicle.chapterOf', { visitor: opening(who(n)), n })}
              </p>
              <h3 className="display">{read(chapterTitle(n))}</h3>
              {n === 3 && h.quests.includes('lake') && !s.oath && at(part.stop) ? (
                <>
                  <p>
                    {told(ending(s))} {t('chronicle.whereTo')}
                  </p>
                  {decision(
                    [t('chronicle.meetBoat'), t('chronicle.keepBell'), t('chronicle.anotherTime')],
                    ['oath:boat', 'oath:bell', 'oath:later'],
                  )}
                </>
              ) : goal === part.stop && at(goal) ? (
                <>
                  <p>{line(n)}</p>
                  {n === 5 && vowed(h) && <p>{read(vowed(h)!)}</p>}
                  {decision(
                    [0, 1].map((i) => choice(n, i)),
                    [0, 1].map((i) => 'choose:' + n + ':' + i),
                  )}
                </>
              ) : (
                <>
                  <p>
                    {read(goal.said)} · {read(spot(goal.area, goal.id))}
                  </p>
                  {n === 0 && (
                    <p>
                      {t('chronicle.dryWick', { fell: t('craft.bamboo') })}
                    </p>
                  )}
                  {reading(s) && (
                    <p>
                      {t('chronicle.readBlows')}
                    </p>
                  )}
                  {pin('story', goal)}
                </>
              )}
            </>
          ) : shut ? (
            <>
              <p className="settings__label">{t('chronicle.chapterOf', { visitor: opening(who(n)), n })}</p>
              <h3 className="display">{read(chapterTitle(n))}</h3>
              <p>{told(ending(s))}</p>
              <p className="world-unmet">{t('chronicle.chapterWaits', { dungeon: read(doorSaid(shut)) })}</p>
            </>
          ) : (
            <>
              <h3 className="display">{t('chronicle.lanternsHome')}</h3>
              <p>{told(ending(s))}</p>
            </>
          )}
          {n > 0 && (
            <>
              <h3 className="display">{t('chronicle.unfinished')}</h3>
              {s.choices.map(
                (_, i) =>
                  !s.side.includes(i) && (
                    <div key={i} className="world-recipe">
                      <p>{read(journal[i].side.said)}</p>
                      {at(journal[i].side) ? (
                        <Button {...own('side:' + i)}>{t('chronicle.finish')}</Button>
                      ) : (
                        pin('side' + i, journal[i].side)
                      )}
                    </div>
                  ),
              )}
              {s.side.length === s.choices.length && <p>{t('chronicle.sideDone')}</p>}
            </>
          )}
        </>
      )}
      {tab === 'jobs' && (
        <>
          <p>{t('chronicle.jobsKept')}</p>
          {Array.from({ length: repeats }, (_, i) => {
            const target = repeatGoal(h, i);
            const ready = workReady(h, i),
              next = nextCarving(s, i);
            return (
              <section key={i} className="world-recipe">
                <h3 className="display">
                  {read(work(i))} · {s.records[i]}
                </h3>
                <p>
                  {ready ? t('chronicle.jobReady', { visitor: who(givers[i]) }) : read(target.said)} · {prize(i)}
                </p>
                <p className="settings__label">
                  {t('chronicle.carved', { done: carved(s, i), all: carveAt.length })} ·{' '}
                  {next
                    ? t('chronicle.untilCarving', { n: next.left, carving: read(carving(i, next.n)) })
                    : t('chronicle.carvedAll')}
                </p>
                {ready && at(target) ? (
                  <Button primary {...own('work:' + i + ':' + s.records[i])}>
                    {t('chronicle.takeMark')}
                  </Button>
                ) : (
                  pin('work' + i, target)
                )}
              </section>
            );
          })}
        </>
      )}
      {tab === 'memories' && (
        <>
          <p>
            {t('chronicle.jobMarks', { n: s.marks })} ·{' '}
            {n ? told(ending(s)) : t('chronicle.beginHere')}
          </p>
          {h.journey?.heritage && <Button onClick={() => open('memories')}>{t('chronicle.fourBells')}</Button>}
          {Array.from(
            { length: repeats },
            (_, i) =>
              carved(s, i) > 0 && (
                <details key={i} className="world-camps">
                  <summary>
                    {prize(i)} · {carved(s, i)}/{carveAt.length}
                  </summary>
                  {Array.from({ length: carved(s, i) }, (_, k) => (
                    <p key={k}>
                      {read(carving(i, k))} · {read(tale(i, k))}
                    </p>
                  ))}
                </details>
              ),
          )}
          {s.choices.map((chosen, i) => {
            const index = alternative ? 1 - chosen : chosen;
            return (
              <section key={i} className="world-recipe">
                <Button
                  aria-pressed={memory === i}
                  onClick={() => {
                    review(memory === i ? -1 : i);
                    other(false);
                  }}
                >
                  {read(chapterTitle(i))}
                </Button>
                {memory === i && (
                  <>
                    <p>{line(i)}</p>
                    <p>
                      {choice(i, index)} · {read(echo(i, index))}
                    </p>
                    {s.side.includes(i) && <p>{t(`story.extra${i}` as 'story.extra0')}</p>}
                    <Button onClick={() => other(!alternative)}>{alternative ? t('chronicle.asItWas') : t('chronicle.otherwise')}</Button>
                  </>
                )}
              </section>
            );
          })}
        </>
      )}
    </>
  );
}
