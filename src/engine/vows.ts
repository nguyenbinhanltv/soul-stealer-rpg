/**
 * Tầng Kiếp: the rules of Huyết Thệ that he has sworn before he sets out (src/game/vows.ts). They stay sworn for his next runs, until
 * he takes them back. The page alone asks how far he has come: the board only wants to know what he has sworn.
 */
import { flags } from '../flags';
import { OATH_ORDER } from '../game/config';
import type { OathId } from '../game/types';
import { vowsIn } from '../game/vows';
import type { TowerState } from '../net/tower';
import { farthestOf } from '../tower/profile';
import type { Records } from './record';

/** The floor that he has to leave behind him first, as whomever he likes. */
export const OPENS_BEHIND = 25;
export const NONE: readonly OathId[] = [];
const KEPT = 'hon-kiem.vows';

/** By what this browser knows, or his account. */
export function opensVows(here: Records, tower: TowerState): boolean {
  const { profile } = tower.state === 'kept' ? tower : {};
  const there = profile && farthestOf({ sword: profile.record, fist: profile.callings.fist?.record, seal: profile.callings.seal?.record });
  return [farthestOf(here), there, profile?.proven].some((run) => !!run && run.wave > OPENS_BEHIND);
}

export function readVows(): readonly OathId[] {
  if (!flags.ordeal) return NONE;
  try {
    const kept = vowsIn((localStorage.getItem(KEPT) ?? '').split('-'));
    return kept.length ? kept : NONE;
  } catch {
    // Storage can be blocked. He then sets out as ever.
    return NONE;
  }
}

export function writeVows(vows: readonly OathId[]): void {
  try {
    if (vows.length) localStorage.setItem(KEPT, vows.join('-'));
    else localStorage.removeItem(KEPT);
  } catch {
    // It then lasts for this visit only.
  }
}

/** With one more, or one less. */
export const turned = (vows: readonly OathId[], id: OathId): readonly OathId[] =>
  OATH_ORDER.filter((each) => (each === id) !== vows.includes(each));
