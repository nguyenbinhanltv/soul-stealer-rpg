/** Soul fervor and Conquest Rank: what makes the ronin stronger as a run goes on. */
import { isBonded } from './bonds';
import { callingOf } from './callings';
import { GIFTS, ORDEAL, PLAYER, RANK_BONUS, rankFrom, RANKS, RESONANCE, SLASH, SOUL, SWORN, TEMPER, TICK, VOLLEY } from './config';
import { Math } from './exact';
import { clamp, lerp } from './math';
import { guidance } from './signs';
import type { RankState } from './types';
import { isSworn, strengthen } from './vows';
import { emit, type World } from './world';

export function addFervor(w: World, amount: number): void {
  const { soul } = w.state;
  soul.fervor = clamp(soul.fervor + amount, 0, 1);
}

/** What a soul adds to it. */
export const stir = (w: World, souls: number) => addFervor(w, souls * SOUL.fervorPerSoul * (1 + GIFTS.ember.gain * w.state.blessings.ember));

/** The last of it still runs out within reasonable time. */
const SLOWEST_DRAIN = 0.25;

export function drainFervor(w: World): void {
  const { soul, blessings, still } = w.state;
  if (still.left > 0 && isBonded(blessings, 'tide')) return;
  const slowed = 1 - GIFTS.ember.drain * blessings.ember;
  addFervor(w, -SOUL.fervorDecay * lerp(SLOWEST_DRAIN, 1, soul.fervor) * slowed * TICK);
}

/** What rank and the waves behind him have made of his strength, for good. 1 at the start of a run. */
export const lastingPower = ({ index, tempered }: Pick<RankState, 'index' | 'tempered'>) =>
  (1 + index * RANK_BONUS.damage) * (1 + tempered * TEMPER.damage);

/** Damage bonus shared by the katana and the flying blades. */
export const powerOf = (w: World) => (w.glass ? 1.5 : 1) * (1 + w.state.soul.fervor * SOUL.damage) * lastingPower(w.state.rank) * guidance(w) * (isSworn(w, 'soulless') ? SWORN.soulless.damage : 1);

/** How much stronger the katana is for the blades in the fan. The two a run starts with count for nothing. */
export function resonanceOf(w: World): number {
  let tiers = 0;
  for (const blade of w.state.blades) tiers += blade.tier;
  return 1 + RESONANCE * Math.max(0, tiers - 2);
}

/** Brings the multipliers of his own blows up to date. */
export function refreshMultipliers(w: World): void {
  const { player, soul } = w.state;
  const burst = !player.autoSlash;
  player.attackSpeed = (1 + soul.fervor * SOUL.attackSpeed) * (burst ? SLASH.burstSpeed : 1) * (isSworn(w, 'frail') ? SWORN.frail.attackSpeed : 1) * (callingOf(w).haste?.(w) ?? 1);
  player.damageMul = powerOf(w) * callingOf(w).souls.power(w) * (burst ? SLASH.burstDamage : 1);
  const school = w.state.school;
  if (school) {
    player.damageMul *= school.stats.power / 100;
    player.attackSpeed *= school.stats.tempo / 100;
  }
}

/** How long he waits for the next dash and the next volley, after a gift or an oath. */
export function refreshCooldowns(w: World): void {
  const { player, volley, blessings } = w.state;
  const swift = isSworn(w, 'frail') ? SWORN.frail.cooldown : 1;
  player.dashCooldown = PLAYER.dashCooldown * (1 - GIFTS.gale.haste * blessings.gale) * swift;
  volley.cooldown = VOLLEY.cooldown * (1 - GIFTS.swords.haste * blessings.swords) * swift;
}

/** A duel earns him nothing but its time. */
export function addPoints(w: World, points: number): void {
  if (w.state.duel) return;
  const { rank } = w.state;
  rank.points += points;
  while (rank.points >= rank.next) promote(w);
}

/** Whether heaven tries him for this rank. */
export function isTried(rank: number): boolean {
  const beyond = rank - (RANKS.length - 1);
  return beyond <= 0 || beyond % ORDEAL.beyond === 0;
}

function promote(w: World): void {
  const { rank, player } = w.state;
  rank.index++;
  rank.floor = rank.next;
  rank.next = rankFrom(rank.index + 1);
  const more = strengthen(w, RANK_BONUS.hp);
  if (w.state.phase !== 'dead') player.hp += more;
  if (isTried(rank.index)) w.director.trial = rank.index;
  emit(w, { type: 'rankUp', index: rank.index });
}

/** A wave is behind him. */
export function temper(w: World): void {
  const { rank, player } = w.state;
  rank.tempered++;
  player.hp += strengthen(w, TEMPER.hp);
}
