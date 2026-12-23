/** Soul fervor and Conquest Rank: what makes the ronin stronger as a run goes on. */
import { GIFTS, RANK_BONUS, RANKS, RESONANCE, SLASH, SOUL, TICK } from './config';
import { clamp, lerp } from './math';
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
  const { soul, blessings } = w.state;
  const slowed = 1 - GIFTS.ember.drain * blessings.ember;
  addFervor(w, -SOUL.fervorDecay * lerp(SLOWEST_DRAIN, 1, soul.fervor) * slowed * TICK);
}

/** Damage bonus shared by the katana and the flying blades. */
export const powerOf = (w: World) =>
  (1 + w.state.soul.fervor * SOUL.damage) * (1 + w.state.rank.index * RANK_BONUS.damage);

/** How much stronger the katana is for the blades in the fan. The two a run starts with count for nothing. */
function resonanceOf(w: World): number {
  let tiers = 0;
  for (const blade of w.state.blades) tiers += blade.tier;
  return 1 + RESONANCE * Math.max(0, tiers - 2);
}

/** Brings the katana's multipliers up to date. */
export function refreshMultipliers(w: World): void {
  const { player, soul } = w.state;
  const burst = !player.autoSlash;
  player.attackSpeed = (1 + soul.fervor * SOUL.attackSpeed) * (burst ? SLASH.burstSpeed : 1);
  player.damageMul = powerOf(w) * resonanceOf(w) * (burst ? SLASH.burstDamage : 1);
}

export function addPoints(w: World, points: number): void {
  const { rank } = w.state;
  rank.points += points;
  while (rank.next !== null && rank.points >= rank.next) promote(w);
}

function promote(w: World): void {
  const { rank, player } = w.state;
  rank.index++;
  rank.floor = RANKS[rank.index].points;
  rank.next = rank.index + 1 < RANKS.length ? RANKS[rank.index + 1].points : null;
  player.maxHp += RANK_BONUS.hp;
  player.hp += RANK_BONUS.hp;
  emit(w, { type: 'rankUp', index: rank.index });
}
