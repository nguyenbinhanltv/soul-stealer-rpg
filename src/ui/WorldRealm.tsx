import { useEffect, useState } from 'react';
import type { Say } from '../i18n';
import { combatMarks, doors, fought, grounds, meterSaid, nextStage, profile, realms, stageSaid, type Door } from '../world/progression';
import { drills, repeat, type Beat, type Round } from '../world/realmTrials';
import { hunt } from '../world/route';
import { numbered, say, spot, thing, type Saying } from '../world/say';
import { distance, marks, places } from '../world/shore';
import type { AdventureProps } from './WorldAdventure';
import { Meter } from './parts/Meter';
import { Button } from './parts/Button';
import { Confirm } from './parts/Confirm';
import { Mark } from './parts/Mark';
import { day, number, placeIn, useLines, useWords } from './words';

/** One question at the dummy. The real lesson and its repetition look the same. */
type Asked = {
  beat: Beat;
  stage: number;
  wrong?: boolean;
  busy?: boolean;
  /** The words of whoever is asked. */
  t: Say;
  answer: (i: number) => void;
};
function Exercise({ beat, stage, wrong, busy, t, answer }: Asked) {
  return (
    <>
      <p className="settings__label">{t('way.beat', { n: stage + 1 })}</p>
      <p>{t(beat[0])}</p>
      {wrong && <p className="world-alert">{t(beat[3])}</p>}
      <div className="world-row" key={beat[0]}>
        {beat[1].map((label, i) => (
          <Button key={label} disabled={busy} onClick={() => answer(i)}>
            {t(label)}
          </Button>
        ))}
      </div>
    </>
  );
}
/** A form that has been passed, once more. It lives on this page alone and asks nothing of the server. */
export function Review({ door, passed, t }: { door: Door; passed: number; t: Say }) {
  const [at, move] = useState<Round>();
  const beat = at && drills[door][at.form][at.stage];
  return (
    <>
      <p>{t('way.review')}</p>
      <div className="world-row">
        {drills[door].slice(0, passed).map((_, form) => (
          <Button key={form} aria-pressed={at?.form === form} onClick={() => move({ form, stage: 0 })}>
            {t('way.reviseForm', { n: form + 1 })}
          </Button>
        ))}
      </div>
      {beat ? (
        <Exercise
          beat={beat}
          stage={at.stage}
          wrong={at.wrong}
          t={t}
          answer={(i) => move(repeat(door, at, i))}
        />
      ) : (
        at && <p role="status">{t('way.revised', { n: at.form + 1 })}</p>
      )}
    </>
  );
}
/** Where the last form of a door was done, for books that kept it. */
export function placeOf(place?: string): Saying | undefined {
  const [area, id] = place?.split('/') ?? [];
  if ((area === 'shore' || area === 'lake') && Object.hasOwn(marks(area), id)) return spot(area, id);
}

export function WorldRealm({ hero, self, frame, send, track, open, busy }: AdventureProps) {
  const now = profile(hero)!,
    v = useWords(hero),
    t = useLines(hero);
  const book = hero.journey!.book;
  const [picked, choose] = useState<number>();
  const [ask, confirm] = useState('');
  const selected = picked ?? Math.min(book.passed, doors.length - 1);
  const door = doors[selected];
  const trial = book.trials[door.id];
  const step = trial.steps.length;
  const ready = step === door.hints.length;
  const lesson = drills[door.id][step]?.[trial.stage];
  const shore = frame.area === 'shore';
  const atStone = shore && distance(self, places.shrine) <= 8;
  const atDummy = shore && distance(self, places.dummy) <= 3;
  const gate = selected === book.passed && now.waiting;
  const proven = combatMarks(book, door.id);
  const place = placeOf(trial.place);
  // The dummy opens the door. What it taught can still be done in the open, form by form.
  const form = ready ? door.hints.findIndex((_, i) => !fought(book, door.id, i)) : step;
  const kind = grounds[door.id][form];
  const field = shore
    ? { lure: 'camp5', reply: hunt(frame, self), light: 'ferry', '': '' }[kind ?? '']
    : kind === 'light'
      ? 'shrine'
      : '';
  const canAct = !frame.combat && !frame.dead;
  // A fight or a walk away from the stone ends what the first tap agreed to.
  useEffect(() => confirm(''), [canAct, atStone]);
  return (
    <>
      <p className="settings__label">
        {hero.name} · {t('plan.cultivated', { xp: hero.xp })}
      </p>
      <h3 className="display">{v(stageSaid(now))}</h3>
      <Meter label={t('glossary.cultivation')} value={now.ratio} text={v(meterSaid(now))} className="meter--thin" />
      <p>
        {now.waiting
          ? t('way.held', { xp: now.held })
          : v(meterSaid(now)) + ' · ' + t('way.left', { xp: now.remaining, stage: v(nextStage(now)) })}
      </p>
      <p className="settings__label">
        {selected < book.passed ? t('way.again') : t('way.trial', { n: selected + 1 })} ·{' '}
        {t('plan.cultivated', { xp: door.xp })}
      </p>
      <h3 className="display">
        {v(thing(door.id))} · {step}/{door.hints.length}
      </h3>
      {ready ? (
        <p>
          {t('way.passed')} · {trial.steps.map((m) => t(m === 'lesson' ? 'things.dummy' : 'plan.realFight')).join(' · ')}
        </p>
      ) : (
        <p>{v(say(door.hints[step]))}</p>
      )}
      <p className="settings__label">
        {t('plan.realFight')} {proven.done}/{proven.need}
      </p>
      {ready && form >= 0 && <p>{v(say(door.hints[form]))}</p>}
      {field && canAct && <Button onClick={() => track(field)}>{t('chronicle.pin', { place: placeIn(v, frame.area, field) })}</Button>}
      {trial.at && (
        <p>
          {t('way.brokenWith', { n: (trial.set ?? 0) + 1 })} · {day(trial.at)}
          {place && ' · ' + t('way.lastForm', { place: v(place) })}
        </p>
      )}
      {book.inherited >= door.xp && <p>{t('way.inherited')}</p>}
      {!canAct ? (
        <p className="world-unmet">{t('relics.fighting')}</p>
      ) : gate && ready && atStone ? (
        ask === door.id ? (
          <Confirm
            label={t('relics.confirm')}
            busy={busy}
            onConfirm={() => {
              choose(undefined);
              send('path:door:' + door.id);
            }}
            onCancel={() => confirm('')}
          >
            <p>
              {t('way.enter', { realm: v(numbered('realm', 3 * (selected + 1) + 1)), xp: hero.xp })}
            </p>
          </Confirm>
        ) : (
          <Button primary disabled={busy} onClick={() => confirm(door.id)}>
            {t('glossary.breakthrough')}
          </Button>
        )
      ) : !shore && (!ready || gate) ? (
        <Button onClick={() => track('ferry')}>{t('way.pinHome')}</Button>
      ) : !ready && atDummy && lesson ? (
        <Exercise
          beat={lesson}
          stage={trial.stage}
          wrong={trial.wrong}
          busy={busy}
          t={t}
          answer={(i) => send(['path', 'lesson', door.id, step, trial.stage, i].join(':'))}
        />
      ) : !ready ? (
        <div className="world-row">
          <Button primary onClick={() => track('dummy')}>
            {t('field.pinDummy')}
          </Button>
        </div>
      ) : gate ? (
        <Button primary onClick={() => track('shrine')}>
          {t('way.pinStone')}
        </Button>
      ) : (
        selected === book.passed && (
          <p className="world-unmet">{t('way.toDoor', { xp: door.xp - hero.xp })}</p>
        )
      )}
      {step > 0 && canAct && shore && (
        <>
          <h3 className="display">
            {t('way.again')} {v(thing(door.id))}
          </h3>
          {atDummy ? (
            <Review key={door.id} door={door.id} passed={step} t={t} />
          ) : (
            <>
              <p className="world-unmet">{t('way.byDummy')}</p>
              {ready && (
                <div className="world-row">
                  <Button onClick={() => track('dummy')}>{t('field.pinDummy')}</Button>
                </div>
              )}
            </>
          )}
        </>
      )}
      {book.passed > 0 && (
        <div className="world-row">
          {doors.map(
            (d, i) =>
              i <= book.passed && (
                <Button
                  key={d.id}
                  aria-pressed={selected === i}
                  onClick={() => {
                    choose(i);
                    confirm('');
                  }}
                >
                  {v(thing(d.id))}
                </Button>
              ),
          )}
        </div>
      )}
      <Button onClick={() => open('merits')}>{t('field.merits')}</Button>
      <h3 className="display">{t('way.title')}</h3>
      <p>
        {t('way.rule')}
      </p>
      {realms.map(([, xp], rank) => (
        <div key={xp} className="world-row world-recipe world-milestone">
          <span className={rank === now.rank ? 'display-italic' : ''}>
            <Mark of={rank === now.rank ? 'full' : rank < now.rank ? 'done' : 'hollow'} />{' '}
            {v(numbered('realm', rank + 1))}
          </span>
          <span>{number(xp)}</span>
        </div>
      ))}
    </>
  );
}
