/**
 * How much a blessing gives him, in the numbers of the rules as they stand for him now. The words over a lotus say what it does, and this
 * from what to what it goes, so that he can weigh one against another.
 */
import { CALLINGS } from '../game/callings';
import { GIFTS, PLAYER, SOUL, STILL, SWORN, TICK, VOLLEY } from '../game/config';
import { FIST } from '../game/fistTable';
import type { BlessingId, SimState } from '../game/types';
import { burden, isSworn } from '../game/vows';

export type What =
  | 'dash' | 'dashRests' | 'leaps' | 'crit' | 'lesser' | 'blades' | 'bladesRest' | 'lasts' | 'returns' | 'rises' | 'fades'
  | 'soul' | 'health' | 'bears' | 'answers' | 'rumbles' | 'pull' | 'inside';
/** `times` counts something that the words of the first level name already. */
export type Unit = 'points' | 'times' | 'decimal' | 'percent';
export interface Worth {
  readonly what: What;
  readonly unit: Unit;
  /** What he has of it, or null if that is nothing. */
  readonly was: number | null;
  readonly will: number;
}
type Amount = readonly [what: What, unit: Unit, much: number];
type Shown = Readonly<SimState>;

/** All that depends on so many levels of it. */
function amounts(state: Shown, blessing: BlessingId, level: number): readonly Amount[] {
  const who = { state } as Parameters<typeof burden>[0];
  const swift = isSworn(who, 'frail') ? SWORN.frail.cooldown : 1;
  switch (blessing) {
    case 'gale': {
      // Without his fervor, which comes and goes, and in whole points: the last digits change from tick to tick.
      const power = state.player.damageMul / (1 + state.soul.fervor * SOUL.damage);
      return [['dash', 'points', Math.round(GIFTS.gale.damage * level * power)], ['dashRests', 'decimal', PLAYER.dashCooldown * (1 - GIFTS.gale.haste * level) * swift]];
    }
    case 'thunder':
      return [['leaps', 'times', level], ['crit', 'percent', CALLINGS[state.calling].crit.chance + GIFTS.thunder.crit * level]];
    case 'moons':
      return [['lesser', 'percent', level && GIFTS.moons.first + GIFTS.moons.more * (level - 1)]];
    case 'swords':
      return [['blades', 'percent', GIFTS.swords.damage * level], ['bladesRest', 'decimal', VOLLEY.cooldown * (1 - GIFTS.swords.haste * level) * swift]];
    case 'mirror':
      return [['lasts', 'decimal', STILL.lasts + GIFTS.mirror.lasts * level], ['returns', 'decimal', STILL.rest - GIFTS.mirror.rest * level]];
    case 'ember':
      return [['rises', 'percent', GIFTS.ember.gain * level], ['fades', 'percent', GIFTS.ember.drain * level]];
    case 'lotus':
      return [['soul', 'decimal', (SOUL.healPerSoul + GIFTS.lotus.heal * level) * burden(who, 'soulless', 'heal') * burden(who, 'soulless', 'mend')]];
    case 'bones':
      return [
        ['health', 'points', state.player.maxHp + Math.round(GIFTS.bones.hp * burden(who, 'frail', 'growth')) * (level - state.blessings.bones)],
        ['bears', 'percent', GIFTS.bones.armour * level],
      ];
    case 'aftershock':
      return [['answers', 'times', GIFTS.aftershock.more * level]];
    case 'twinforce':
      return [['rumbles', 'decimal', FIST.thunder.rests * TICK * (1 - GIFTS.twinforce.haste * Math.max(0, level - 1)) * swift]];
    case 'gather':
      return [['pull', 'times', level]];
    case 'eye':
      return [['inside', 'percent', GIFTS.eye.haste * level], ['bears', 'percent', GIFTS.eye.armour * level]];
  }
}

/** What this level of it would change, for a lotus that offers it. */
export function worthOf(state: Shown, blessing: BlessingId, level: number): Worth[] {
  const before = amounts(state, blessing, level - 1);
  return amounts(state, blessing, level).flatMap(([what, unit, will], i) => {
    const was = before[i][2];
    return was === will || (unit === 'times' && !was) ? [] : [{ what, unit, was: was || null, will }];
  });
}

/** What he has of it, for the page on which he reads up on himself. His health stands there anyway. */
export const heldOf = (state: Shown, blessing: BlessingId): Worth[] =>
  amounts(state, blessing, state.blessings[blessing]).flatMap(([what, unit, will]) => (what === 'health' || (unit === 'times' && will < 2) ? [] : [{ what, unit, was: null, will }]));

/** What his fervor does for his blows just now, as shares of what they are without it. */
export const heatOf = (fervor: number) => ({ damage: fervor * SOUL.damage, speed: fervor * SOUL.attackSpeed });
