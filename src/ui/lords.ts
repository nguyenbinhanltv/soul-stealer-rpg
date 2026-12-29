/**
 * The rules tell who a lord is and what its great blow means in one language, and that text is part of what a run is held
 * against. So it stays as it is, and is only looked up here: which line of the dictionary says the same.
 */
import { BIOME_ORDER, BOSS_ARTS, BOSS_NAMES, DRAGON, FOX, GIANT, RIVAL } from '../game/config';
import type { PlainKey, Say } from '../i18n';

const LINES: ReadonlyMap<string, PlainKey> = new Map([
  ...BIOME_ORDER.map((biome): [string, PlainKey] => [BOSS_NAMES[biome].epithet, `foes.${biome}Title`]),
  ...BIOME_ORDER.map((biome): [string, PlainKey] => [BOSS_ARTS[biome].meaning, `foes.${biome}Art`]),
  [RIVAL.epithet, 'foes.rivalTitle'],
  [RIVAL.art.meaning, 'foes.rivalArt'],
  [DRAGON.epithet, 'foes.dragonTitle'],
  [DRAGON.art.meaning, 'foes.dragonArt'],
  [GIANT.epithet, 'foes.giantTitle'],
  [GIANT.art.meaning, 'foes.giantArt'],
  [FOX.epithet, 'foes.foxTitle'],
  [FOX.art.meaning, 'foes.foxArt'],
]);

/** An epithet or the meaning of an art, in the language he reads. What no rule says by now is shown as it came. */
export function ofLord(t: Say, told: string): string {
  const line = LINES.get(told);
  return line ? t(line) : told;
}
