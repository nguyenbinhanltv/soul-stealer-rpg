/**
 * How far a run has taken him and what it has shown him on the way, zone by zone, for the map in his book. What still lies
 * ahead is not in here: the seed knows it already, and he does not.
 */
import { BIOME_ORDER, WAVES_PER_ZONE, zoneOf } from '../game/config';
import { lordOf, omenOf } from '../game/signs';
import { pondLord, siteAt } from '../game/workshops/route';
import type { Site, WorkshopOptions } from '../game/workshops/types';
import type { BiomeId, LordKind, OmenId } from '../game/types';

export interface Leg {
  readonly site?: Site | null;
  readonly season: BiomeId;
  readonly omen: OmenId | null;
  /** Null until he has risen. */
  readonly lord: LordKind | null;
}

interface Moment {
  workshop?: WorkshopOptions;
  seed: number;
  wave: number;
  season: BiomeId;
  /** The lord of the zone has fallen. The season that comes after him is there already. */
  cleared: boolean;
  /** The lord who stands before him now. */
  lord: LordKind | null;
}

const back = (season: BiomeId, zones: number): BiomeId => {
  const { length } = BIOME_ORDER;
  return BIOME_ORDER[(((BIOME_ORDER.indexOf(season) - zones) % length) + length) % length];
};

const same = (a: Leg | undefined, b: Leg) => !!a && a.season === b.season && a.omen === b.omen && a.lord === b.lord && a.site === b.site;

/** The way up to this moment. It is the same object as before as long as nothing on it has changed. */
export function walked(course: readonly Leg[], { seed, wave, season, cleared, lord, workshop }: Moment): readonly Leg[] {
  const here = zoneOf(wave) - 1;
  const way = Array.from({ length: here + 1 }, (_, zone): Leg => {
    const last = (zone + 1) * WAVES_PER_ZONE;
    // He may have changed the season by hand, so what is known goes before what should have been. A run that was brought
    // back from its tape has gone past those zones without anybody looking.
    const known = course[zone];
    const where = workshop ? {site:workshop.site ?? siteAt(seed,last)} : {};
    if (zone < here) return { ...where, season: known?.season ?? back(season, here - zone), omen: omenOf(seed, last), lord: where.site ? 'warden' : (workshop ? pondLord : lordOf)(seed, last) };
    return { ...where, season: cleared && known ? known.season : season, omen: omenOf(seed, wave), lord: lord ?? known?.lord ?? null };
  });
  return way.length === course.length && way.every((leg, i) => same(course[i], leg)) ? course : way;
}
