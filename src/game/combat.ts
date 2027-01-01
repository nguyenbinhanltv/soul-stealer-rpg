/** Blows against enemies: damage, knockback and whether they are thrown off balance. */
import { AEGIS, BLADES, COUNTER, GATE, GIFTS, isBoss, LAST, TIER_DAMAGE } from './config';
import { undo } from './counters';
import { kneel, shakePoise } from './enemies/boss';
import { CLIPS, defeat, interrupt, isAloft, isHittable } from './enemies/common';
import { isBarred } from './enemies/gate';
import { throughRibs } from './enemies/giant';
import { Math } from './exact';
import { hurl } from './hurl';
import { footing, stiffness } from './ice';
import { length } from './math';
import { powerOf } from './progression';
import type { BladeArchetype, DamageSource, EnemyKind } from './types';
import { gainOf } from './wind';
import { emit, type Blade, type Enemy, type World } from './world';
import { brittle, undoes } from './wounds';

interface Blow {
  technique?: 'flank'|'backstab'|'finisher';
  damage: number;
  /** Direction it travels in, on the ground; any length. */
  dirX: number;
  dirZ: number;
  /** Knockback speed for something as light as a husk. */
  push: number;
  stagger: number;
  /** How hard it shakes the balance of a boss, whose poise breaks at 100. */
  poise: number;
  crit: boolean;
  source: DamageSource;
  /** The family of the flying blade that strikes, if it is one, or the one whose way a skill has. */
  family?: BladeArchetype;
  /** Nothing could follow it, as with One Flash. */
  last?: true;
}

/** Longer staggers knock a target down instead of merely making it flinch. */
const HEAVY_STAGGER = 0.4;
/** A single hit this big, as a share of maximum health, staggers even a brute. */
const BIG_HIT = 0.3;
/** Blows do this much more to whoever is wide open. */
const OPEN_BONUS = 1.35;
const WEIGHT = { husk: 1, wisp: 0.9, kasa: 1.2, toad: 1.8, spider: 1.6, mada: Infinity, brute: 4, gate: Infinity, warden: Infinity, dragon: Infinity, giant: Infinity, fox: Infinity, rival: 9 } as const;

/** What a flying blade does to whatever it strikes. */
export const damageOf = (w: World, blade: Blade) =>
  BLADES[blade.archetype].damage * TIER_DAMAGE[blade.tier] * powerOf(w) * (1 + GIFTS.swords.damage * w.state.blessings.swords);

/** Out of breath after an attack: an umbrella that has rushed, the rival, the dragon, the fox, and the hands of the giant. A gate is open as long as its doors are. */
const PANTS: ReadonlySet<EnemyKind> = new Set(['kasa', 'rival', 'dragon', 'giant', 'fox']);
const isOpen = (enemy: Enemy) => (enemy.anim === 'stagger' && isBoss(enemy)) || (enemy.anim === 'recover' && PANTS.has(enemy.kind)) || (enemy.kind === 'gate' && !isBarred(enemy));

/** What a great blow takes at least from this one, as a share of full health: the lesser fall, stone and lords endure. */
export function partOf(enemy: Enemy, share: { readonly boss: number; readonly gate: number; readonly elite: number; readonly brute: number }): number {
  if (isBoss(enemy)) return share.boss;
  if (enemy.trait) return share.elite;
  return enemy.kind === 'brute' ? share.brute : enemy.kind === 'gate' ? share.gate : 1;
}

/** Lands a blow. Returns false if the enemy cannot be touched right now. */
export function strikeEnemy(w: World, enemy: Enemy, blow: Blow): boolean {
  const last = (blow.source === 'issen' || !!blow.last) && isBoss(enemy);
  if (!isHittable(enemy) && !(last && enemy.kneels > 0)) return false;
  const size = length(blow.dirX, blow.dirZ);
  const dirX = size > 0 ? blow.dirX / size : 0;
  const dirZ = size > 0 ? blow.dirZ / size : 1;
  const { family } = blow;
  const strong = family !== undefined && undoes(family, enemy);
  const barred = isBarred(enemy);
  const ribs = throughRibs(w, enemy);
  const warded = barred || enemy.wardedBy !== 0 || ribs < 1;
  const depth = (strong ? COUNTER.edge : 1) * brittle(enemy) * (isOpen(enemy) ? OPEN_BONUS : 1) * stiffness(enemy) * ribs * (barred ? GATE.through : enemy.wardedBy !== 0 ? AEGIS.through : 1);
  const glazed = enemy.workshopRole === 'beetle' && enemy.anim !== 'recover' &&
    dirX * Math.sin(enemy.facing) + dirZ * Math.cos(enemy.facing) < -0.5;
  const damage = Math.max(1, Math.round(blow.damage * depth * (glazed ? 0.55 : 1)));
  const dealt = Math.min(enemy.hp, damage);
  enemy.hp -= dealt;
  enemy.flash = 1;
  w.state.stats.damageDealt += dealt;
  emit(w, {
    type: 'hit',
    technique: blow.technique,
    enemyId: enemy.id,
    x: enemy.x - dirX * enemy.radius * 0.6,
    y: enemy.y + enemy.height * 0.55,
    z: enemy.z - dirZ * enemy.radius * 0.6,
    dirX,
    dirZ,
    damage,
    crit: blow.crit,
    warded,
    strong,
    source: blow.source,
  });
  const push = (blow.push / WEIGHT[enemy.kind]) * footing(w.state, enemy) * gainOf(w.state, dirX, dirZ);
  enemy.pushX += dirX * push;
  enemy.pushZ += dirZ * push;
  if (strong) undo(w, enemy, family, dirX, dirZ);
  hurl(enemy);
  if (enemy.hp > 0) unbalance(w, enemy, blow, damage);
  else if (last || !kneel(w, enemy, blow.source)) {
    if (last) {
      enemy.souls += LAST.souls;
      emit(w, { type: 'lastStroke', enemyId: enemy.id, kind: enemy.kind, x: enemy.x, y: enemy.y + enemy.height * 0.5, z: enemy.z, dirX, dirZ });
    }
    defeat(w, enemy);
  }
  return true;
}

/** Lands the same blow on everyone within reach of a point, away from it. */
export function strikeAround(w: World, x: number, z: number, radius: number, blow: Omit<Blow, 'dirX' | 'dirZ'>): void {
  for (const enemy of w.state.enemies) {
    const dirX = enemy.x - x;
    const dirZ = enemy.z - z;
    if (length(dirX, dirZ) - enemy.radius <= radius) strikeEnemy(w, enemy, { ...blow, dirX, dirZ });
  }
}

function unbalance(w: World, enemy: Enemy, blow: Blow, damage: number): void {
  if (isBoss(enemy)) {
    shakePoise(w, enemy, blow.poise);
    return;
  }
  if (enemy.kind === 'gate') return;
  // One that reels has lost its balance already, and a flinch would only bring it back sooner.
  if (enemy.steadyLeft > 0 || enemy.anim === 'spawn' || isOpen(enemy)) return;
  const heavy = blow.stagger >= HEAVY_STAGGER || (enemy.kind === 'brute' && damage >= enemy.maxHp * BIG_HIT);
  if (heavy) interrupt(w, enemy, 'stagger', Math.max(blow.stagger, 0.6));
  else if (enemy.kind !== 'brute' && enemy.kind !== 'mada' && !isAloft(enemy)) interrupt(w, enemy, 'hurt', Math.max(blow.stagger, CLIPS[enemy.kind].hurt));
}
