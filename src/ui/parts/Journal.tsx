/** What this browser remembers of his runs. The settings show all of it in one list, and the pages of the hub each a part. */
import { Fragment, useState } from 'react';
import { RULES } from 'virtual:rules';
import { carriesBlades } from '../../engine/calling';
import { checkpoint, isOutgrown } from '../../engine/checkpoint';
import { journal, titleFor, type Entry } from '../../engine/history';
import { flags } from '../../flags';
import { pages, paths } from '../../engine/manual';
import { favourite, weekly } from '../../engine/weekly';
import { useT } from '../../i18n/useT';
import { playsOn } from '../../storage/compat';
import { countIn, dayIn, roman } from '../format';
import type { BlessingId } from '../../game/types';
import { useHud, type GameCommands } from '../store';
import { fighting, voiced } from '../voice';
import { Button } from './Button';
import { CallingSign } from './CallingSign';
import { SwordOnly } from './SwordOnly';
import { vowNames } from './vows';

interface Commands {
  game: GameCommands;
}

const SLOTS = [0, 1, 2];
const GOALS = [10, 25, 50, 100];

/** Runs without the leaderboard, kept so that he can go on with them. */
export function Offline({ game }: Commands) {
  const t = useT('tower');
  const [slot, select] = useState(0);
  const [saves] = useState(() => SLOTS.map((i) => [checkpoint(RULES, false, i), checkpoint(RULES, true, i)]));
  const [outgrown] = useState(() => SLOTS.map((i) => isOutgrown(RULES, i)));
  const [saved, older] = saves[slot];
  return (
    <>
      <h3 className="menu__label">{t('journal.offline')}</h3>
      <div role="group" aria-label={t('journal.vault')} className="settings__line">
        {saves.map(([current, last], i) => {
          const kept = current ?? last;
          return (
            <Button key={i} aria-pressed={i === slot} onClick={() => select(i)}>
              {i === slot ? '◆ ' : ''}
              {t('journal.slot', { slot: i + 1, state: kept ? t('journal.slotFloor', { floor: kept.wave }) : t('journal.empty') })}
            </Button>
          );
        })}
      </div>
      {older && (
        <Button
          onClick={() => {
            if (confirm(t('journal.restoreAsk'))) game.localRun(true, true, slot);
          }}
        >
          {t('journal.previous', { floor: older.wave, seconds: Math.floor(older.ticks / 60) })}
        </Button>
      )}
      {outgrown[slot] && <p className="settings__hint">{t('journal.outgrown')}</p>}
      <p className="settings__hint">{t('journal.offlineText')}</p>
      <div className="settings__line">
        <Button
          onClick={() => {
            if ((!saved && !older) || confirm(t('journal.beginAsk'))) game.localRun(false, false, slot);
          }}
        >
          {t('journal.begin')}
        </Button>
        {saved && (
          <Button onClick={() => game.localRun(true, false, slot)}>
            {/* It goes on as whom it was begun, whoever is chosen now. */}
            {flags.tower_classes && <CallingSign of={saved.calling} says />}
            {t('journal.goOn', { floor: saved.wave })}
            {!!saved.vows?.length && `, ${t('glossary.vowed')}`}
          </Button>
        )}
      </div>
    </>
  );
}

/** The challenge of the week, and after it how the week went. They share what is kept of it. Without `goals` only the
 * latter: where there are tasks of the day, they are the only ones. */
export function Week({ goals = true }: { goals?: boolean }) {
  const t = useT('tower');
  const [week, refresh] = useState(() => weekly());
  const { current, previous, goal, target } = week;
  const kept = useHud((s) => s.tower.state === 'kept');
  const blade = favourite(current);
  const armed = useHud((s) => carriesBlades(s.calling));
  const than = (now: number, last: number) => (previous.runs ? ` (${now > last ? '+' : ''}${countIn(t, now - last)})` : '');
  return (
    <>
      {goals && (
        <>
          <h3 className="menu__label">{t('journal.week')}</h3>
          <p>{t('journal.progress', { goal: t(week.earned ? 'journal.complete' : goal.title), now: Math.floor(week.progress), target: goal.target })}</p>
          <p>{t('journal.streak', { days: week.streak, seals: week.medals.length })}</p>
          <p className="week">
            {t('journal.days')
              .split(' ')
              .map((day, i) => (
                <Fragment key={i}>
                  {i > 0 && ' '}
                  <span>
                    {week.days[i] ? '●' : '○'} {day}
                  </span>
                </Fragment>
              ))}
          </p>
          <p className="settings__hint">{t(kept ? 'journal.weekKeptText' : 'journal.weekText')}</p>
        </>
      )}
      <h3 className="menu__label">{t('journal.recap')}</h3>
      <p>
        {t('journal.runs', { runs: current.runs, floor: current.wave })}
        {than(current.wave, previous.wave)}
      </p>
      <p>
        {t('journal.parries', {
          parries: `${countIn(t, current.parries)}${than(current.parries, previous.parries)}`,
          bosses: `${countIn(t, current.bosses)}${than(current.bosses, previous.bosses)}`,
        })}
      </p>
      {(blade || armed) && <p>{t('journal.favourite', { blade: blade ? t(`short.${blade}`) : '—' })}</p>}
      <p className="settings__hint">{t(previous.runs ? 'journal.compared' : 'journal.uncompared')}</p>
      {goals && (
        <>
          <p>
            {current.parries >= target && '◆ '}
            {t('journal.parryGoal', { now: current.parries, target })}
          </p>
          <div className="settings__line" role="group" aria-label={t('journal.setGoal')}>
            {GOALS.map((each) => (
              <Button key={each} aria-pressed={each === target} onClick={() => refresh(weekly(Date.now(), undefined, 0, undefined, each))}>
                {each}
              </Button>
            ))}
          </div>
        </>
      )}
      {!week.saved && <p role="status">{t('journal.unsaved')}</p>}
    </>
  );
}

const PATHS = ['journal.path0', 'journal.path1', 'journal.path2', 'journal.path3'] as const;

/** Kiếm Phổ Kỹ Năng: four seals for what he has shown often enough. The last opens after the others. */
export function Seals() {
  const t = useT('tower');
  const [shown] = useState(pages);
  const shut = paths.slice(0, 3).some((goal, i) => shown[i] < goal);
  return (
    <>
      <h3 className="menu__label">{t('journal.seals', { state: t(shown[3] ? 'journal.jade' : 'journal.sealsShort') })}</h3>
      <SwordOnly />
      {paths.map((goal, i) => (
        <p key={i} className="settings__label">
          {shown[i] === goal ? '◆' : '◇'} {t(PATHS[i])} · {i === 3 && shut ? t('journal.sealsFirst') : `${shown[i]}/${goal}`}
        </p>
      ))}
    </>
  );
}

export function Mastery() {
  const t = useT('tower');
  const [{ mastery }] = useState(journal);
  return (
    <>
      <h3 className="menu__label">{t('journal.mastery')}</h3>
      <p className="settings__hint">{t('journal.masteryText')}</p>
      <SwordOnly />
      {(['slash', 'pierce', 'crush'] as const).map((family) => (
        <p className="settings__label" key={family}>
          {t(`short.${family}`)} · {titleFor(t, mastery[family])} · {countIn(t, mastery[family])}
        </p>
      ))}
    </>
  );
}

const playable = (run: Entry) => playsOn(run, RULES, run.details.calling, run.details.vows);

/** The last ten runs, to be read, watched and raced. That begins from the title, so `free` says whether he is there. */
export function Runs({ game, free = true }: Commands & { free?: boolean }) {
  const t = useT('tower');
  const [{ entries }] = useState(journal);
  const best = entries.filter((run) => run.tape && playable(run)).sort((a, b) => b.points - a.points || b.wave - a.wave)[0];
  return (
    <>
      <h3 className="menu__label">{t('journal.journal')}</h3>
      {free && best && <Button onClick={() => game.raceGhost(best)}>{t('journal.race', { points: best.points })}</Button>}
      {!entries.length && <p className="settings__hint">{t('journal.none')}</p>}
      {entries.map((run, i) => (
        <details key={i}>
          <summary>
            {flags.tower_classes && <CallingSign of={fighting(run.details.calling)} says />}
            {t('journal.run', { floor: run.wave, points: run.points, day: dayIn(t, run.at) })}
          </summary>
          {!!run.details.vows?.length && <p className="oath__takes">{`${t('glossary.vowed')}: ${vowNames(run.details.vows)}`}</p>}
          <p>{t('journal.figures', { seconds: run.time, kills: run.kills, taken: Math.round(run.taken) })}</p>
          <p>{run.downfall ? t('journal.fell', {
            by: run.downfall.byCraft ? t(`workshops.${run.downfall.byCraft}`) : t(`short.${run.downfall.by}`),
            worst: run.downfall.worstCraft ? t(`workshops.${run.downfall.worstCraft}`) : t(`short.${run.downfall.worst}`),
          }) : t('journal.retired')}</p>
          <p>{run.details.blades.map(([family, tier]) => `${t(`short.${family}`)} ${tier}`).join(' · ')}</p>
          {!!run.details.force && <p>{`${voiced(t, fighting(run.details.calling))('fight.force')} ${roman(run.details.force)}`}</p>}
          <p>
            {Object.entries(run.details.blessings ?? {})
              .map(([blessing, level]) => `${t(`short.${blessing as BlessingId}`)} ×${level}`)
              .join(' · ')}
          </p>
          {playable(run) && run.tape ? (
            free && <Button onClick={() => game.watch(run)}>{t('journal.watch')}</Button>
          ) : (
            <p className="settings__hint">{t('journal.unwatchable')}</p>
          )}
        </details>
      ))}
    </>
  );
}

export const Journal = ({ game }: Commands) => (
  <section className="settings__part">
    <Offline game={game} />
    <Week />
    <Seals />
    <Mastery />
    <Runs game={game} />
  </section>
);
