/**
 * Hồ sơ: the three ladders of one player side by side, Tầng, Võ cảnh and Hạng, each with how far he is and what comes
 * next. The lobby, the open world and the arena show this one. What cannot be said this moment is said in its own part, and
 * the others go on. A ladder that the server does not have, or does not tell this page about, is not there at all.
 */
import { useMemo, type ReactNode } from 'react';
import { readRecords } from '../../engine/record';
import { WAVES_PER_ZONE } from '../../game/config';
import { accountTower, flags } from '../../flags';
import type { Say } from '../../i18n';
import { useT } from '../../i18n/useT';
import type { ModeId } from '../../modes';
import { placesOf, type Session, type Traveler } from '../../net/account';
import { belongsTo } from '../../net/tower';
import { farther, farthestOf, type Farthest } from '../../tower/profile';
import type { Ladder } from '../../world/ranks';
import { standingIn, termIn } from '../arena/standing';
import { streamName, streams } from '../arena/streams';
import { Shut, whyNot, type Why } from '../boards/Shut';
import { clock, countIn } from '../format';
import { stageOf } from '../lobby/doors';
import { nextOf, realmName } from '../lobby/realm';
import { useSession } from '../lobby/useSession';
import { Crest } from '../parts/Crest';
import { Meter } from '../parts/Meter';
import { seasonName } from '../parts/Season';
import { useHud } from '../store';
import { Season, useSeason } from './Season';

const outside = import.meta.env.VITE_WORLD === '1';
/** Who climbs, as far as the ladder of the realms goes. */
export type Climber = Pick<Traveler, 'xp' | 'passed' | 'calling'>;

/** One ladder: where he is, a line about that, and how far the next rung is. `beside`: where he is in the season. */
type Rung = { at: ReactNode; beside?: string; about?: string; way: string; ratio: number; next: string; then?: string };

function Rungs({ name, rung }: { name: string; rung: Rung | ReactNode }) {
  const one = rung && typeof rung === 'object' && 'ratio' in rung ? (rung as Rung) : undefined;
  return (
    <section className="ladders__one">
      <h3 className="menu__label">{name}</h3>
      {one ? (
        <>
          <p className="ladders__at display">{one.at}</p>
          <p className="ladders__about">{one.about}</p>
          {one.beside && <p className="ladders__beside">{one.beside}</p>}
          <Meter label={one.way} value={one.ratio} text={one.next} className="meter--thin" />
          <p className="ladders__next">{one.next}</p>
          {one.then && <p className="ladders__about">{one.then}</p>}
        </>
      ) : (
        (rung as ReactNode)
      )}
    </section>
  );
}

/** The farthest run of whoever is here. The lobby brings this browser and the account together, or asks him first. The open
 * world does neither: there the account knows better, and what lies in the browser counts as well only if it belongs to the
 * same one. */
function farthest(mode: ModeId, here: Farthest | null, tower: Session['tower']): Farthest | null {
  if (!accountTower || !tower || (mode === 'tower' && here)) return here;
  const { account, record } = tower;
  return here && belongsTo(account) && (!record || farther(here, record)) ? here : record;
}
function floorsOf(t: Say, best: Farthest | null): Rung {
  const floor = best?.wave ?? 0,
    behind = Math.floor(floor / WAVES_PER_ZONE) * WAVES_PER_ZONE,
    lord = behind + WAVES_PER_ZONE;
  const run = best && t('ladders.bestRun', { points: countIn(t, best.points), time: clock(best.time) });
  return {
    at: best ? t('ladders.floorAt', { floor }) : t('ladders.noFloor'),
    about: run ? (flags.tower_classes ? t('ladders.bestRunAs', { run, name: t(`glossary.${best.calling ?? 'sword'}`) }) : run) : undefined,
    way: t('ladders.towerWay'),
    ratio: (floor - behind) / WAVES_PER_ZONE,
    next: best ? t('ladders.nextLord', { floor: lord, n: lord - floor }) : t('ladders.firstLord', { floor: lord }),
  };
}

/** `who`: the fighter as the open world has him this moment, where that is what is being played. */
export function Ladders({ mode, who }: { mode: ModeId; who?: Climber }) {
  const t = useT(mode);
  const last = useHud((s) => s.best);
  const calling = useHud((s) => s.calling);
  // He may have come farther as somebody else.
  const here = useMemo(() => farthestOf({ ...readRecords(), ...(last && { [calling]: last }) }), [calling, last]);
  const { known, left, ask } = useSession(outside);
  const floors = floorsOf(t, farthest(mode, here, known.session?.tower)),
    season = useSeason(mode, known);
  if (season?.term && season.floor !== undefined) {
    const { term, floor } = season,
      called = seasonName(t, mode, term);
    floors.beside = floor ? t('seasons.floor', { season: called, floor }) : t('seasons.noFloor', { season: called });
  }
  if (!outside) return <Rungs name={t('glossary.floor')} rung={floors} />;
  const { session } = known,
    shut = (why: Why) => <Shut mode={mode} why={why} left={left} ask={ask} />;

  const climber = who ?? session?.fighter,
    stage = climber && stageOf(climber);
  // Without accounts the server tells the lobby no more than a name, whether or not it has realms.
  const untold = !who && !!session && !session.fighter && session.account === undefined;
  const realms = (): Rung | ReactNode => {
    const why = who ? (stage ? undefined : 'noRealms') : whyNot(known, () => !stage && 'noRealms');
    if (why || !stage) return shut(why ?? 'noRealms');
    const [name, takes] = nextOf(t, stage);
    return {
      at: realmName(t, stage),
      about: t('ladders.cultivated', { n: climber.xp }),
      way: t('glossary.cultivation'),
      ratio: stage.ratio,
      next: t('ladders.nextRealm', { realm: name }),
      then: takes,
    };
  };

  // Each ladder of the arena that is open is one here too.
  const stands = placesOf(session),
    places = streams.filter((of) => stands[of]),
    standing = places.length ? stands[places[0]] : undefined;
  const ranks = (of: Ladder): Rung | ReactNode => {
    const standing = stands[of],
      why = whyNot(known, () => !standing && 'noRanks');
    if (why || !standing) return shut(why ?? 'noRanks');
    const { title, name, next, ratio } = standingIn(t, standing, of);
    return {
      at: (
        <>
          {title && <Crest title={title} />} {name}
        </>
      ),
      about: t('ladders.rated', { points: countIn(t, standing.rating), n: standing.played }),
      way: t('ranked.rating'),
      ratio,
      next,
    };
  };
  // Until the account has answered, the open world cannot say whose floor it is.
  const unknown = accountTower && mode !== 'tower' && !session && known.reach !== 'here' ? known.reach : undefined;
  // Where the seasons are not shown, only the arena says what its points belong to.
  const runs = known.reach === 'here' && !season && standing && termIn(t, mode, standing, Date.now());
  return (
    <div className="ladders">
      <Rungs name={t('glossary.floor')} rung={unknown ? shut(unknown) : floors} />
      {!untold && <Rungs name={t('glossary.realm')} rung={realms()} />}
      {session?.arena &&
        (places.length ? places : (['own'] as const)).map((of) => (
          <Rungs key={of} name={places.length > 1 ? t('ladders.rankOn', { ladder: streamName(t, of) }) : t('ladders.rank')} rung={ranks(of)} />
        ))}
      {runs && <p className="settings__hint ladders__season">{runs}</p>}
      {season && <Season mode={mode} season={season} session={session} ask={ask} />}
    </div>
  );
}
