/** The way up: the four seasons he is in the middle of, their omens and lords, as far as he has seen them or can tell. */
import { OMENS, OMENS_FROM, stepOf, UNDOING, WAVES_PER_ZONE } from '../../game/config';
import type { EnemyKind, OmenId } from '../../game/types';
import type { Say } from '../../i18n';
import { useT } from '../../i18n/useT';
import { GATES, seasons } from '../../engine/rush';
import { glossOf, pointed, stopwatch } from '../format';
import { SeasonSwitch } from '../parts/Choice';
import { Emblem } from '../parts/Emblem';
import { Icon } from '../parts/icons';
import { FAMILY } from '../screens/Record';
import { rushOf } from '../screens/Verdict';
import { meaningOf, nameOf, PAGES } from '../screens/pages';
import { useHud, type GameCommands } from '../store';
import { useVoice } from '../voice';
import { gatesOf, wayOf, type Gate, type Stretch } from './course';
import type { Place } from './place';
import { ROLES } from '../../game/workshops/types';
import { CraftMark } from './WorkshopScroll';

/** A name with its meaning in brackets, for whoever does not read the name. */
const withMeaning = (name: string, meaning: string) => (meaning ? `${name} (${meaning})` : name);
const foeIn = (t: Say, kind: EnemyKind) => withMeaning(PAGES[kind].name, meaningOf(t, kind));
const omenIn = (t: Say, omen: OmenId) => glossOf(OMENS[omen].name, t(`fight.${omen}`));

/** Who it can still be. */
function amongOf(t: Say, { among, strangers }: Stretch): string {
  const names = among.map((kind) => foeIn(t, kind));
  if (strangers > 0) names.push(t('pages.stranger', { n: strangers }));
  return t('pages.among', { names: names.join(', ') });
}

/** One season: five floors, the last of them larger because a lord holds it. */
function Season({ stretch, step }: { stretch: Stretch; step: number }) {
  const t = useT('tower');
  const { season, from, to, state, omen, lord } = stretch;
  const done = (floor: number) => (state === 'behind' ? 'done' : state === 'here' ? (floor < step ? 'done' : floor === step ? 'now' : 'ahead') : 'ahead');
  return (
    <li className="page-season" data-state={state} aria-current={state === 'here' ? 'step' : undefined}>
      <Icon name={season} />
      <div>
        <p className="page-season__name">
          <span className="display">{t(`glossary.${season}`)}</span> <span className="page-soft">{t('pages.floors', { from, to })}</span>
          {state !== 'ahead' && <span className="sr-only">, {t(state === 'here' ? 'pages.here' : 'pages.behind')}</span>}
        </p>
        <span className="page-floors" aria-hidden="true">
          {Array.from({ length: WAVES_PER_ZONE }, (_, i) => (
            <i key={i} className="lozenge" data-floor={done(i + 1)} />
          ))}
        </span>
        <p className="page-soft">{omen ? withMeaning(OMENS[omen].name, omenIn(t, omen)) : t(omen === null ? 'pages.clear' : 'pages.veiled')}</p>
        <p className={lord ? 'page-season__lord' : 'page-soft'}>
          {lord && <Emblem sign={lord} />}
          {lord ? (
            <>
              <span className="display" lang="vi">
                {PAGES[lord].name}
              </span>
              <span className="page-soft">{meaningOf(t, lord)}</span>
            </>
          ) : (
            t('pages.hidden')
          )}
        </p>
      </div>
    </li>
  );
}

/** What he knows about the lord he comes to next. */
function NextLord({ stretch }: { stretch: Stretch }) {
  const t = useT('tower');
  const { to: floor, lord, among } = stretch;
  const felled = useHud((s) => (lord ? s.souls.foes[lord] : undefined));
  const by = lord && UNDOING[lord].by;
  return (
    <section className="settings__part">
      <h3 className="menu__label">{t('pages.next', { floor })}</h3>
      {lord && felled !== undefined ? (
        <>
          <p className="page-gift__name">
            <span className="display" lang="vi">
              {PAGES[lord].name}
            </span>{' '}
            <span className="page-soft">{nameOf(t, lord)}</span>
          </p>
          <p>{t(`tales.${lord}Advice`)}</p>
          <p className="page-soft">
            {t('record.undoneBy')}: {t(by ? FAMILY[by] : 'record.onlyYou')}
          </p>
        </>
      ) : (
        <>
          <p>{t('pages.unknown')}</p>
          {among.length > 0 && <p className="page-soft">{amongOf(t, stretch)}</p>}
        </>
      )}
    </section>
  );
}

function Omen() {
  const t = useVoice();
  const omen = useHud((s) => s.omen);
  if (!omen) return null;
  return (
    <section className="settings__part">
      <h3 className="menu__label">
        <span lang="vi">{OMENS[omen].name}</span> <span className="page-soft">{omenIn(t, omen)}</span>
      </h3>
      <p>{t(`notices.${omen}`)}</p>
    </section>
  );
}

function Climb({ game, place }: { game: GameCommands; place: Place }) {
  const t = useT('tower');
  const course = useHud((s) => s.course);
  const season = useHud((s) => s.biome);
  const trial = useHud((s) => s.onTrial);
  const foes = useHud((s) => s.souls.foes);
  const wave = useHud((s) => s.wave);
  const conquered = useHud((s) => s.wavePhase === 'cleared');
  const { behind, round } = wayOf({ course, season, trial, met: (lord) => lord in foes });
  const step = stepOf(wave) + (conquered ? 1 : 0);
  const here = round.find(({ state }) => state === 'here');
  const ahead = here && step <= WAVES_PER_ZONE ? here : round.find(({ state }) => state === 'ahead');
  const list = (all: readonly Stretch[]) => (
    <ol className="page-seasons">
      {all.map((stretch) => (
        <Season key={stretch.zone} stretch={stretch} step={step} />
      ))}
    </ol>
  );
  return (
    <>
      <section className="settings__part">
        {place === 'title' && (
          <div className="settings__line">
            <p className="settings__label">{t('lobby.firstSeason')}</p>
            <SeasonSwitch onChange={(biome) => game.setBiome(biome)} />
          </div>
        )}
        {list(round)}
      </section>
      {ahead && <NextLord stretch={ahead} />}
      <Omen />
      {behind.length > 0 && (
        <details className="settings__part">
          <summary>{t('pages.before')}</summary>
          {list(behind)}
        </details>
      )}
      <p className="settings__hint">{t('pages.omens', { floor: (OMENS_FROM - 1) * WAVES_PER_ZONE + 1 })}</p>
    </>
  );
}

/** Who stands in a gate, or both who may. Whom he knows comes first. */
function whoOf(t: Say, { foes }: Gate): string {
  const names = foes.flatMap((foe) => (foe ? foeIn(t, foe) : []));
  if (names.length === 0) return t('pages.hidden');
  if (names.length < foes.length) names.push(t('pages.stranger', { n: foes.length - names.length }));
  return names.join(` ${t('controls.or')} `);
}

/** Gate after gate: those behind him with their times, the one he stands at, and who waits further on. */
function Gates() {
  const t = useT('tower');
  const rush = useHud((s) => s.rush);
  const known = useHud((s) => s.souls.foes);
  if (!rush) return <p>{t('pages.duel')}</p>;
  const { route, gate } = rush;
  return (
    <section className="settings__part">
      <p className="page-run">
        <span className="page-run__at display">{t('pages.gates', { gate: gate + 1, gates: route ? seasons.length : GATES.length })}</span>
        <span>{rushOf(t, rush)}</span>
      </p>
      <ol className="page-gates">
        {gatesOf(rush, (foe) => foe in known).map((stand, i) => {
          const { state, split } = stand;
          return (
            <li key={i} className="page-gate" data-state={state} aria-current={state === 'here' ? 'step' : undefined}>
              <i className="lozenge" aria-hidden="true" />
              <span className="page-gate__who display">{whoOf(t, stand)}</span>
              <span className="page-soft">
                {split ? pointed(t, stopwatch(split.time)) : state === 'here' ? t('pages.here') : route && t(`glossary.${seasons[i]}`)} {split?.clean && t('run.clean')}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Read the actual itinerary. The pond's usual five-lord rotation cannot predict the expanded route. */
function WorkshopMap() {
  const t = useT('tower');
  const course = useHud((s) => s.course);
  const current = useHud((s) => s.workshop);
  const wave = useHud((s) => s.wave);
  const site = current?.site;
  const phase = useHud((s) => s.boss?.phase);
  const rehearsal = !!current?.start.site;
  return (
    <section className="settings__part">
      <h3 className="menu__label">{t('workshops.atlas')}</h3>
      {site && (
        <div className="atelier__lesson">
          <span className="display">{t(`workshops.${site}`)}</span>
          <p>{current?.ready ? t('workshops.loan') : phase === 2 ? t(`workshops.${site}Second`) : t(`workshops.${site}Hint`)}</p>
          <p className="page-soft">{rehearsal ? t('workshops.practiceOnly') : t(`workshops.${site}Goal`)}</p>
        </div>
      )}
      <ol className="atelier__route" aria-label={t('workshops.trail')}>
        {course.map(({ site, season, omen, lord }, index) => {
          const first = index * WAVES_PER_ZONE + 1;
          const last = first + WAVES_PER_ZONE - 1;
          if (first > wave || (rehearsal && wave > last)) return null;
          const from = first + (rehearsal ? (current?.start.step ?? 1) - 1 : 0);
          const to = Math.min(wave, last);
          return (
            <li key={first} aria-current={to === wave ? 'step' : undefined}>
              {site ? <CraftMark site={site} /> : <Icon name={season} />}
              <div>
                <p className="display">{t(`workshops.${site ?? 'pond'}`)} · {from === to ? t('workshops.step', { n: to }) : t('pages.floors', { from, to })}</p>
                <p className="page-soft">{t(`glossary.${season}`)} · {omen ? withMeaning(OMENS[omen].name, omenIn(t, omen)) : t('pages.clear')}</p>
                {lord && <p>{site ? t(`workshops.${ROLES[site][2]}`) : foeIn(t, lord)}</p>}
              </div>
            </li>
          );
        }).reverse()}
      </ol>
    </section>
  );
}

export function MapPage({ game, place }: { game: GameCommands; place: Place }) {
  const duel = useHud((s) => s.duel);
  const workshop = useHud((s) => !!s.workshop);
  if (place !== 'title' && workshop) return <WorkshopMap />;
  return place !== 'title' && duel ? <Gates /> : <Climb game={game} place={place} />;
}
