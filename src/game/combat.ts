/** Blows against enemies: damage, knockback and whether they are thrown off balance. */
import { AEGIS, BLADES, GIFTS, TIER_DAMAGE } from './config';
import { CLIPS, defeat, interrupt, isHittable } from './enemies/common';
import { shakePoise } from './enemies/warden';
import { length } from './math';
import { powerOf } from './progression';
import type { DamageSource } from './types';
import { emit, type Blade, type Enemy, type World } from './world';

interface Blow {
  damage: number;
  /** Direction it travels in, on the ground; any length. */
  dirX: number;
  dirZ: number;
  /** Knockback speed for something as light as a husk. */
  push: number;
  stagger: number;
  /** How hard it shakes the warden's balance; his poise breaks at 100. */
  poise: number;
  crit: boolean;
  source: DamageSource;
}

/** Longer staggers knock a target down instead of merely making it flinch. */
const HEAVY_STAGGER = 0.4;
/** A single hit this big, as a share of maximum health, staggers even a brute. */
const BIG_HIT = 0.3;
/** A staggered warden is wide open: blows do this much more. */
const OPEN_BONUS = 1.35;
const WEIGHT = { husk: 1, wisp: 0.9, brute: 4, warden: Infinity } as const;

/** What a flying blade does to whatever it strikes. */
export const damageOf = (w: World, blade: Blade) =>
  BLADES[blade.archetype].damage * TIER_DAMAGE[blade.tier] * powerOf(w) * (1 + GIFTS.swords.damage * w.state.blessings.swords);

/** Lands a blow. Returns false if the enemy cannot be touched right now. */
export function strikeEnemy(w: World, enemy: Enemy, blow: Blow): boolean {
  if (!isHittable(enemy)) return false;
  const size = length(blow.dirX, blow.dirZ);
  const dirX = size > 0 ? blow.dirX / size : 0;
  const dirZ = size > 0 ? blow.dirZ / size : 1;
  const open = enemy.kind === 'warden' && enemy.anim === 'stagger' ? OPEN_BONUS : 1;
  const warded = enemy.wardedBy !== 0;
  const damage = Math.max(1, Math.round(blow.damage * open * (warded ? AEGIS.through : 1)));
  const dealt = Math.min(enemy.hp, damage);
  enemy.hp -= dealt;
  enemy.flash = 1;
  w.state.stats.damageDealt += dealt;
  emit(w, {
    type: 'hit',
    enemyId: enemy.id,
    x: enemy.x - dirX * enemy.radius * 0.6,
    y: enemy.y + enemy.height * 0.55,
    z: enemy.z - dirZ * enemy.radius * 0.6,
    dirX,
    dirZ,
    damage,
    crit: blow.crit,
    warded,
    source: blow.source,
  });
  enemy.pushX += (dirX * blow.push) / WEIGHT[enemy.kind];
  enemy.pushZ += (dirZ * blow.push) / WEIGHT[enemy.kind];
  if (enemy.hp <= 0) defeat(w, enemy);
  else unbalance(w, enemy, blow, damage);
  return true;
}

function unbalance(w: World, enemy: Enemy, blow: Blow, damage: number): void {
  if (enemy.kind === 'warden') {
    shakePoise(w, enemy, blow.poise);
    return;
  }
  if (enemy.steadyLeft > 0 || enemy.anim === 'spawn') return;
  const heavy = blow.stagger >= HEAVY_STAGGER || (enemy.kind === 'brute' && damage >= enemy.maxHp * BIG_HIT);
  if (heavy) interrupt(w, enemy, 'stagger', Math.max(blow.stagger, 0.6));
  else if (enemy.kind !== 'brute') interrupt(w, enemy, 'hurt', Math.max(blow.stagger, CLIPS[enemy.kind].hurt));
}
