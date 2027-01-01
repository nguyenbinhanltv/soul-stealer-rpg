/**
 * Announcements in two lanes: headlines above the fight for waves, bosses and
 * zones, and small notes at the side for ranks and blades. The store holds only
 * the latest banner, so the lanes keep a note from cutting a headline short.
 */
import { useEffect, useReducer, type Dispatch } from 'react';
import { useVoice } from '../voice';
import { inWords } from '../notices';
import { Brush } from '../parts/Brush';
import { hud, useHud, type HudBanner } from '../store';
import { afterReading } from '../reading';
import { needs } from './queue';
import { useWorkshopBanner } from '../tower/WorkshopFight';

type Kind = HudBanner['kind'];

export const HOLD_MS: Record<Kind, number> = { wave: 2300, ordeal: 3600, duel: 2300, boss: 3200, entrance: 2700, zone: 3400, phase: 2800, rank: 4200, blade: 3000, merge: 2600, wheel: 5200, still: 5200, edge: 5200, elite: 5200, temper: 5200, omen: 6500, offer: 3000, blessing: 4600, bond: 6500, oath: 7000, formation: 4200, counter: 5200, relic: 6500, issen: 5200, iaido: 5200, turned: 5200, ride: 5200, point: 5200, crane: 6500, toll: 5200, grove: 5200, ferry: 5200, army: 5200, ice: 5200, wind: 5200, last: 5200, guard: 6500, myriad: 5200, beyond: 5200, keys: 9000 };
const HEADLINES: ReadonlySet<Kind> = new Set<Kind>(['wave', 'ordeal', 'duel', 'boss', 'entrance', 'zone', 'phase', 'offer']);
/** Kinds whose title is a Vietnamese name. */
export const VIETNAMESE: ReadonlySet<Kind> = new Set<Kind>(['ordeal', 'duel', 'boss', 'entrance', 'rank', 'blade', 'merge', 'wheel', 'still', 'edge', 'elite', 'temper', 'omen', 'blessing', 'bond', 'oath', 'formation', 'point', 'counter', 'relic', 'issen', 'iaido', 'turned', 'myriad', 'ride', 'crane', 'toll', 'grove', 'ferry', 'army', 'ice', 'wind', 'last', 'guard', 'beyond']);
/** The lords of the pond have their names written with a brush. */
const BRUSHED: ReadonlySet<Kind> = new Set<Kind>(['boss', 'entrance']);
const MAX_NOTES = 3;
/** Blade news can come many times a minute; it is spoken only after this much silence. */
const QUIET_MS = 5000;

interface Lanes {
  headline: HudBanner | null;
  notes: readonly HudBanner[];
  spoken: HudBanner | null;
  spokenAt: number;
}

export type Action = { type: 'show'; banner: HudBanner; now: number } | { type: 'expire'; id: number } | { type: 'clear' };

const EMPTY: Lanes = { headline: null, notes: [], spoken: null, spokenAt: -Infinity };

function reduce(lanes: Lanes, action: Action): Lanes {
  switch (action.type) {
    case 'clear':
      return EMPTY;
    case 'expire':
      return {
        ...lanes,
        headline: lanes.headline?.id === action.id ? null : lanes.headline,
        notes: lanes.notes.filter((note) => note.id !== action.id),
      };
    case 'show': {
      const { banner, now } = action;
      const major = HEADLINES.has(banner.kind);
      const speak = major || banner.kind === 'rank' || banner.kind === 'omen' || now - lanes.spokenAt > QUIET_MS;
      return {
        headline: major ? banner : lanes.headline,
        // Mounting can read the same banner twice, and a note must not appear twice. Of the formations only the last one counts.
        notes: major ? lanes.notes : [...lanes.notes.filter(({ id, kind }) => id !== banner.id && !(kind === 'formation' && banner.kind === kind)), banner].slice(-MAX_NOTES),
        spoken: speak ? banner : lanes.spoken,
        spokenAt: speak ? now : lanes.spokenAt,
      };
    }
  }
}

/**
 * Follows the store directly rather than through a selector: two banners can
 * arrive within one frame, and a render would only ever see the second.
 */
export function useBanners(): Lanes & { dispatch: Dispatch<Action> } {
  const [lanes, dispatch] = useReducer(reduce, EMPTY);
  useEffect(() => {
    let last: HudBanner | null = null;
    const read = () => {
      const { banner } = hud.get();
      if (banner === last) return;
      last = banner;
      dispatch(banner ? { type: 'show', banner, now: performance.now() } : { type: 'clear' });
    };
    read();
    return hud.subscribe(read);
  }, []);
  return { ...lanes, dispatch };
}

interface BannerProps {
  banner: HudBanner;
  className: 'headline' | 'note';
  dispatch: Dispatch<Action>;
}

function Banner({ banner, className, dispatch }: BannerProps) {
  const { id, kind, title, sub } = banner;
  const t = useVoice();
  const workshop = useWorkshopBanner(t, kind);
  const hold = HOLD_MS[kind];
  useEffect(() => {
    const timer = setTimeout(() => dispatch({ type: 'expire', id }), hold);
    return () => clearTimeout(timer);
  }, [dispatch, id, hold]);
  // Newer notes can push it out before its time is over.
  useEffect(() => {
    if (!banner.read) return;
    return afterReading(needs(banner), banner.read);
  }, [banner]);
  return (
    <div className={className} data-kind={kind} style={{ animationDuration: `${hold}ms` }}>
      {BRUSHED.has(kind) && <Brush />}
      <p className={`${className}__title display`} lang={!workshop && VIETNAMESE.has(kind) ? 'vi' : undefined}>
        {workshop?.title ?? inWords(t, title)}
      </p>
      <p className={className === 'headline' ? 'headline__sub display-italic' : 'note__sub'}>{workshop?.sub ?? inWords(t, sub)}</p>
    </div>
  );
}

export function Headline({ banner, dispatch }: { banner: HudBanner | null; dispatch: Dispatch<Action> }) {
  // Once control returns the health bar carries the name and hint. Leave the first attack visible.
  const inCombat = useHud((s) => !!s.workshop?.site && !!s.boss && !s.entrance);
  return (
    <div className="headlines" aria-hidden="true" style={inCombat && banner && BRUSHED.has(banner.kind) ? { visibility: 'hidden' } : undefined}>
      {banner && <Banner key={banner.id} banner={banner} className="headline" dispatch={dispatch} />}
    </div>
  );
}

export function Notes({ banners, dispatch }: { banners: readonly HudBanner[]; dispatch: Dispatch<Action> }) {
  return (
    <div className="notes" aria-hidden="true">
      {banners.map((banner) => (
        <Banner key={banner.id} banner={banner} className="note" dispatch={dispatch} />
      ))}
    </div>
  );
}

/** The spoken version, for screen readers. */
export function Announcer({ banner }: { banner: HudBanner | null }) {
  const t = useVoice();
  const workshop = useWorkshopBanner(t, banner?.kind);
  return (
    <div className="sr-only" role="status">
      {banner && (
        <p key={banner.id}>
          {workshop?.title ?? inWords(t, banner.title)}. {workshop?.sub ?? inWords(t, banner.sub)}.
        </p>
      )}
    </div>
  );
}
