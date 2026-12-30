import { useState } from 'react';
import type { Say } from '../i18n';
import type { Hero } from '../world/build';
import {
  barrier,
  isTurn,
  lordStage,
  marks,
  minutes,
  placeOf,
  planOf,
  rare,
  stages,
  whole,
  type Grade,
  type HuntView,
} from '../world/hunts';
import { enabled } from '../world/journey';
import type { Frame, Pose } from '../world/protocol';
import { numbered, thing } from '../world/say';
import { distance, origin } from '../world/shore';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm, useAsk } from './parts/Confirm';
import { Mark } from './parts/Mark';
import type { AdventureProps } from './WorldAdventure';
import { Atlas } from './WorldAtlas';
import type { Team } from './WorldPanels';
import { DEPARTED, useLines, useWords } from './words';

const all: Grade[] = [0, 1, 2];
export const huntOf = (f: Frame | undefined) => (f?.run?.kind === 'hunt' ? f.run : undefined);
/** Which page belongs to the party that gathers or fights. */
export const outingPage = (f: Frame) => ((f.run ?? f.lobby)?.kind === 'hunt' ? 'hunts' : 'runs');
const minuteText = (s: number) => Math.floor(s / 60) + '′' + String(s % 60).padStart(2, '0');

/** What the way is called on the small line under the map. */
export const huntProgress = (t: Say, run: HuntView) =>
  t('hunts.progress', { step: run.step + 1, all: stages, time: minuteText(run.seconds) });
/** What there is to do now. */
export function huntTask(t: Say, run: HuntView, up: boolean) {
  const { turn, lord } = planOf(run.number, run.grade),
    n = run.left;
  if (run.phase === 'won') return t('hunts.over');
  if (!up) return t('hunts.fallen');
  // What waits before the third camp stays a surprise.
  if (run.phase === 'walk')
    return t(run.step === lordStage ? 'hunts.walkLord' : isTurn(run.step) || placeOf(run.step) < run.step ? 'hunts.walkThird' : 'hunts.walk');
  if (run.step === lordStage) return t('hunts.strike', { lord: t(`hunts.${lord}`) });
  if (!isTurn(run.step)) return t('hunts.foes', { n });
  return turn === 'lamp' ? t('hunts.hold', { n }) : t(turn === 'seals' ? 'hunts.press' : 'hunts.ambushed', { n });
}
export const lordTip = (t: Say, run: HuntView) =>
  run.step === lordStage ? t(`hunts.${planOf(run.number, run.grade).lord}Tip`) : null;

/** The map in the middle of one. What the page of the region tells, its camps, its gate and its pins, is of another place. */
export function HuntMap({ frame, self, run, actors, team, t }: { frame: Frame; self: Pose; run: HuntView; actors: Pose[]; team?: Team; t: Say }) {
  return (
    <>
      <p className="world-atlas__goal">
        <span>{huntTask(t, run, self.hp > 0)}</span>
        <span>{t('hunts.away', { n: Math.round(distance(self, run.goal)) })}</span>
      </p>
      <Atlas {...{ frame, self, actors, team }} goal="" select={() => {}} />
      <p className="world-atlas__key">
        <Mark of="dot" /> {t('hunts.you')}
        {'\u2003'}
        <Mark of="full" /> {t('hunts.next')}
        {run.alive > 1 && (
          <span>
            {'\u2003'}
            <Mark of="hollow" /> {t('hunts.mates')}
          </span>
        )}
      </p>
    </>
  );
}

type Props = AdventureProps & { t: Say };
/** The turn and the lord stay unnamed until somebody stands before them. */
function Under({ hero: h, frame, send, open, busy, t, run }: Props & { run: HuntView }) {
  const { turn, lord } = planOf(run.number, run.grade),
    won = run.phase === 'won';
  // The way out is asked for in the middle of a fight, which must not take the question back.
  const [asked, ask, sent] = useAsk({ combat: false, dead: frame.dead }, () => run.step, busy);
  const name = (stage: number) =>
    stage === lordStage
      ? t(run.step === stage ? `hunts.${lord}` : 'hunts.lord')
      : isTurn(stage)
        ? t(run.step > stage || (run.step === stage && run.phase !== 'walk') ? `hunts.${turn}` : 'hunts.surprise')
        : t('hunts.camp', { n: placeOf(stage) + 1 });
  return (
    <>
      <p className="settings__label">{t('hunts.number', { id: String(run.number), grade: t(`hunts.grade${run.grade}`) })}</p>
      {Array.from({ length: stages }, (_, stage) => {
        const done = won || stage < run.step;
        return (
          <p key={stage}>
            <Mark of={done ? 'done' : stage === run.step ? 'full' : 'hollow'} says={done ? t('hunts.cleared') : undefined} />{' '}
            {name(stage)}
          </p>
        );
      })}
      <p>{t(`hunts.rule${run.grade}`)}</p>
      {asked ? (
        <Confirm
          label={t('hunts.leave')}
          cancel={t('hunts.goOn')}
          busy={busy}
          onConfirm={() => {
            sent();
            send('run:leave');
          }}
          onCancel={() => ask('')}
        >
          <p>{run.step ? t('hunts.leaveAsk', { n: run.step, all: stages }) : t('hunts.leaveNone')}</p>
        </Confirm>
      ) : (
        <Button disabled={busy} onClick={() => ask('leave')}>
          {t('hunts.leave')}
        </Button>
      )}
      {h.journey!.friends && run.alive > 1 && <Button onClick={() => open('community')}>{t('hunts.report')}</Button>}
    </>
  );
}
function Gathering({ frame, send, busy, t, grade }: Props & { grade: Grade }) {
  const q = frame.lobby!,
    waited = q.waited ?? 0;
  return (
    <>
      <p className="settings__label">{t(`hunts.grade${grade}`)}</p>
      <p>
        {q.waited === undefined
          ? t(q.search ? 'hunts.joining' : 'hunts.voting', { n: q.left })
          : t('hunts.searching', {
              time:
                waited < 60
                  ? t('hunts.seconds', { n: waited })
                  : t('hunts.minutes', { m: Math.floor(waited / 60), s: waited % 60 }),
            })}
      </p>
      {q.waited !== undefined && <p>{t('hunts.stay')}</p>}
      {q.names.map((name, i) => (
        <p key={i}>
          <Mark of={q.ready[i] ? 'full' : 'hollow'} says={t(q.ready[i] ? 'hunts.ready' : 'hunts.notReady')} />{' '}
          {[name === DEPARTED ? t('depths.left') : name, i === 0 && t('hunts.leader'), q.mine === i && t('hunts.you')].filter(Boolean).join(' · ')}
        </p>
      ))}
      {/* Half a minute is all there is for this, so it stands above whatever there is to read. */}
      {q.search
        ? q.mine === 0 && (
            <Button primary disabled={busy} onClick={() => send('run:seal')}>
              {t('hunts.seal')}
            </Button>
          )
        : !q.ready[q.mine] && (
            <Button primary disabled={busy} onClick={() => send('run:ready')}>
              {t('hunts.ready')}
            </Button>
          )}
      <Button disabled={busy} onClick={() => send('run:leave')}>
        {t('hunts.quit')}
      </Button>
      <p>{t(`hunts.rule${grade}`)}</p>
      <p>{t('hunts.pay', whole(grade))}</p>
    </>
  );
}
/** Why the door is closed, and what opens it. */
function Shut({ hero: h, open, t, why }: Props & { why: NonNullable<ReturnType<typeof barrier>> }) {
  const read = useWords(h);
  return (
    <>
      <p className="world-unmet">{t('hunts.closed', { realm: read(numbered('realm', why.rank + 1)) })}</p>
      {why.lack > 0 && <p>{t('hunts.needXp', { xp: why.lack })}</p>}
      {why.door && <p>{t('hunts.needDoor', { door: read(thing(why.door.id)) })}</p>}
      <Button onClick={() => open('realm')}>{t('hunts.seeRealm')}</Button>
    </>
  );
}
function Doors({ frame: f, self, track, send, busy, t }: Props) {
  const locked = busy || f.combat;
  if (f.area !== 'shore' || distance(self, origin) >= 18)
    return (
      <>
        <p className="world-unmet">{t('hunts.gather')}</p>
        <Button onClick={() => track(f.area === 'shore' ? 'dock' : 'ferry')}>{t('hunts.pin')}</Button>
      </>
    );
  return (
    <>
      {f.combat && <p className="world-unmet">{t('hunts.fighting')}</p>}
      <Button primary disabled={locked} onClick={() => send('solo')}>
        {t('hunts.solo')}
      </Button>
      <div className="world-row">
        <Button disabled={locked} onClick={() => send('party')}>
          {t('hunts.party')}
        </Button>
        <Button disabled={locked} onClick={() => send('seek')}>
          {t('hunts.seek')}
        </Button>
      </div>
    </>
  );
}
/** The highest grade that is open, unless the last hunt was one below it. */
const usual = (h: Hero): Grade => {
  const last = h.journey!.hunts!.last?.grade;
  return last !== undefined && !barrier(h, last) ? last : all.findLast((g) => !barrier(h, g))!;
};
export function WorldHunts(props: AdventureProps) {
  const { hero: h, frame: f } = props;
  const t = useLines(h);
  const [picked, pick] = useState(() => usual(h));
  const run = huntOf(f),
    book = h.journey!.hunts!;
  if (run) return <Under {...props} t={t} run={run} />;
  if (f.lobby?.kind === 'hunt') return <Gathering {...props} t={t} grade={f.lobby.grade} />;
  if (f.run || f.lobby) return <Elsewhere say={t('hunts.inDungeon')} t={t} open={() => props.open('runs')} />;
  const why = barrier(h, picked),
    { last } = book;
  return (
    <>
      <Choice<string>
        label={t('hunts.grade')}
        className="choice--words"
        options={all.map((g) => ({ value: String(g), name: t(`hunts.grade${g}`), content: t(`hunts.grade${g}`) }))}
        value={String(picked)}
        onChange={(g) => pick(Number(g) as Grade)}
      />
      <p>{t(`hunts.rule${picked}`)}</p>
      {why ? (
        <Shut {...props} t={t} why={why} />
      ) : (
        <Doors {...props} t={t} send={(how) => props.send('run:hunt:' + picked + ':' + how)} />
      )}
      <p>{t('hunts.about', { minutes })}</p>
      <p>{t('hunts.road')}</p>
      <p>{t('hunts.pay', whole(picked))}</p>
      {enabled(h, 'gear') && (
        <>
          <p>{t('hunts.chest')}</p>
          <p>{t('hunts.marks', { n: marks[picked], blank: rare.blank!, plate: rare.inscription! })}</p>
          <p>
            {t('hunts.marksLeft', {
              have: book.marks,
              blank: rare.blank! - (book.marks % rare.blank!),
              plate: rare.inscription! - (book.marks % rare.inscription!),
            })}
          </p>
        </>
      )}
      {last && (
        <p>
          {last.cleared < stages
            ? t('hunts.last', { grade: t(`hunts.grade${last.grade}`), cleared: last.cleared, all: stages })
            : t('hunts.lastWon', { grade: t(`hunts.grade${last.grade}`), lord: t(`hunts.${planOf(last.number, last.grade).lord}`) })}
        </p>
      )}
      {book.won[picked] > 0 && <p>{t('hunts.won', { n: book.won[picked] })}</p>}
    </>
  );
}
export function Elsewhere({ say, open, t }: { say: string; open: () => void; t: Say }) {
  return (
    <>
      <p className="world-unmet">{say}</p>
      <Button onClick={open}>{t('hunts.goThere')}</Button>
    </>
  );
}
