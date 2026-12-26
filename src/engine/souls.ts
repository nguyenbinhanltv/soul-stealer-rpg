/** What the Record of Ten Thousand Souls remembers in this browser: whom he has met and felled, and what he has forged. */
import { BLADES, ENEMIES, FIRST_MET, isLord, MAX_TIER, WAVES_PER_ZONE } from '../game/config';
import type { BladeArchetype, EnemyKind, Exhibit } from '../game/types';
import type { RunRecord } from './record';

import { readSection, saveSection } from './profile';

export interface SoulRecord {
  /** How many of each he has felled. Whoever he has never met is missing. */
  readonly foes: Readonly<Partial<Record<EnemyKind, number>>>;
  /** The highest tier he has forged in each family, 0 for none. */
  readonly blades: Readonly<Record<BladeArchetype, number>>;
}

export const KINDS = Object.keys(FIRST_MET).sort((a, b) => FIRST_MET[a as EnemyKind] - FIRST_MET[b as EnemyKind]) as EnemyKind[];
export const FAMILIES = Object.keys(BLADES) as BladeArchetype[];

/** He sets out with one of each of these. */
export const BLANK: SoulRecord = { foes: {}, blades: { slash: 1, pierce: 1, crush: 0 } };

const whole = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;

export function meet(record: SoulRecord, kind: EnemyKind): SoulRecord {
  return kind in record.foes ? record : { ...record, foes: { ...record.foes, [kind]: 0 } };
}

export function fell(record: SoulRecord, kind: EnemyKind): SoulRecord {
  return { ...record, foes: { ...record.foes, [kind]: (record.foes[kind] ?? 0) + 1 } };
}

export function forge(record: SoulRecord, family: BladeArchetype, tier: number): SoulRecord {
  return record.blades[family] >= tier ? record : { ...record, blades: { ...record.blades, [family]: tier } };
}

/** Whether a page is written already, or he only knows of it from others. */
export const isKnown = ({ foes, blades }: SoulRecord, page: Exhibit): boolean => (page.sort === 'foe' ? page.kind in foes : blades[page.archetype] >= page.tier);

/** The lords come in another order in every run. Once he has got through four zones he has met them all. */
const bringsFor = (kind: EnemyKind) => (isLord(kind) && kind !== 'warden' ? 4 * WAVES_PER_ZONE : FIRST_MET[kind]);

/** Whoever has played before there was a record has met everybody who is sure to come before the wave he fell in. */
export function readSouls(best: RunRecord | null): SoulRecord {
  let record = BLANK;
  for (const kind of KINDS) if (best && bringsFor(kind) < best.wave) record = meet(record, kind);
  try {
    const { foes, blades } = JSON.parse(readSection('souls') ?? '{}') as { foes?: Record<string, unknown>; blades?: Record<string, unknown> };
    const felled: Partial<Record<EnemyKind, number>> = { ...record.foes };
    for (const kind of Object.keys(ENEMIES) as EnemyKind[]) {
      const count = foes?.[kind];
      if (whole(count)) felled[kind] = count;
    }
    record = { ...record, foes: felled };
    for (const family of FAMILIES) {
      const tier = blades?.[family];
      if (whole(tier)) record = forge(record, family, Math.min(MAX_TIER, tier));
    }
  } catch {
    // Storage can be blocked or hold anything. The record then begins anew.
  }
  return record;
}

export function writeSouls(record: SoulRecord): void {
  try {
    saveSection('souls', JSON.stringify(record));
  } catch {
    // It then lasts for this visit only.
  }
}
