/**
 * Lightning out of the sky, from a storm or from heaven itself. A circle shows where it will come down, and it spares nobody who stands there.
 * Dẫn Lôi: a slash at the last moment holds the sword up to it. Then it runs down the steel and into the flying blades, and their
 * next blows carry it to whomever they strike, and on to those beside him.
 */
import { callingOf } from './callings';
import { strikeEnemy } from './combat';
import { foeDamage, foeHealth, LEVIN, PARRY, STORM } from './config';
import { isHittable } from './enemies/common';
import { Math } from './exact';
import { covers, erase, inCircle } from './hazards';
import { length } from './math';
import { addFervor } from './progression';
import type { DamageSource, TelegraphState } from './types';
import { setAction, strikePlayer } from './vitals';
import { emit, findEnemy, type Enemy, type World } from './world';

export type Fate = 'caught' | 'missed' | 'struck';

/** Blows of a flying blade, on its way out and on its way home, and those of the skills of whoever has none. */
const STEEL: ReadonlySet<DamageSource> = new Set<DamageSource>(['slash', 'pierce', 'crush', 'recall', 'rumble', 'burst', 'quake', 'chain', 'star', 'circle', 'grand', 'unseal']);

// --- Coming down ------------------------------------------------------------------

/** Whether this circle was painted for lightning. */
function isBolt(w: World, { ownerId }: TelegraphState): boolean {
  const { omen, ordeal } = w.state;
  return ownerId === ordeal?.ownerId || (omen?.id === 'storm' && ownerId === omen.ownerId);
}

/** Seconds until the next bolt comes down on him where he stands, or Infinity. */
export function boltIn(w: World): number {
  let soonest = Infinity;
  for (const warning of w.state.telegraphs) if (isBolt(w, warning) && covers(w, warning)) soonest = Math.min(soonest, warning.duration - warning.time);
  return soonest;
}

/** His sword is up: against whatever comes, or because it has just taken a bolt and can take the next. */
function isRaised(w: World): boolean {
  const { player } = w.state;
  const { shield } = callingOf(w);
  if (shield) return shield.isUp(w);
  return player.action === 'guard' || player.action === 'bear' || (player.action === 'parry' && player.actionTime < PARRY.holds);
}

/** `harm` to him, before the growth of the waves. `mercy`: it leaves him his last breath. */
export function comeDown(w: World, mark: TelegraphState, harm: number, great = false, mercy = false): Fate {
  const { player, enemies, wave, phase } = w.state;
  const { x, z, radius } = mark;
  erase(w, mark);
  const under = phase === 'playing' && inCircle(w, x, z, radius);
  if (under && isRaised(w)) {
    bear(w, great);
    return 'caught';
  }
  emit(w, { type: 'skyfall', x, z, radius });
  if (phase !== 'playing') return 'missed';
  const struck = under && strikePlayer(w, 'sky', harm * foeDamage(wave.number), player.x - x, player.z - z, mercy);
  const { push, stagger, poise } = STORM;
  const damage = STORM.damage * foeHealth(wave.number);
  for (const enemy of enemies) {
    const dirX = enemy.x - x;
    const dirZ = enemy.z - z;
    if (length(dirX, dirZ) > radius + enemy.radius) continue;
    strikeEnemy(w, enemy, { damage, dirX, dirZ, push, stagger, poise, crit: false, source: 'sky' });
  }
  return struck ? 'struck' : 'missed';
}

/** It is his. */
function bear(w: World, great: boolean): void {
  const { state } = w;
  const { player } = state;
  state.laden = Math.min(LEVIN.most, state.laden + (great ? LEVIN.great : LEVIN.bolt));
  const { shield } = callingOf(w);
  if (shield) shield.takes(w);
  else setAction(player, 'bear', LEVIN.bears);
  player.invulnLeft = Math.max(player.invulnLeft, LEVIN.bears);
  // The next press is as deliberate as this one was.
  player.restless = 0;
  addFervor(w, LEVIN.fervor);
  emit(w, { type: 'boltCaught', x: player.x, z: player.z, great, laden: state.laden });
}

// --- In his blades ----------------------------------------------------------------

const heart = (enemy: Enemy) => enemy.y + enemy.height * 0.55;

function nearestTo(w: World, { x, z }: Enemy, struck: readonly number[]): Enemy | null {
  let best: Enemy | null = null;
  let closest: number = LEVIN.range;
  for (const enemy of w.state.enemies) {
    if (!isHittable(enemy) || struck.includes(enemy.id)) continue;
    const distance = length(enemy.x - x, enemy.z - z) - enemy.radius;
    if (distance >= closest) continue;
    best = enemy;
    closest = distance;
  }
  return best;
}

/** Out of the blade that has just struck somebody, and from one to the next. */
function discharge(w: World, first: Enemy, y: number): void {
  const { state } = w;
  state.laden--;
  const { strength, crit } = callingOf(w);
  const damage = strength * crit.harm * state.player.damageMul;
  const { leaps, push, share, stagger } = LEVIN;
  const struck = [first.id];
  let from = { x: first.x, y: y + LEVIN.above, z: first.z };
  for (let to: Enemy | null = first, leap = 0; to && leap <= leaps; leap++) {
    emit(w, { type: 'thunder', divine: false, fromX: from.x, fromY: from.y, fromZ: from.z, x: to.x, y: heart(to), z: to.z });
    if (isHittable(to)) strikeEnemy(w, to, { damage: damage * share, dirX: to.x - from.x, dirZ: to.z - from.z, push, stagger, poise: 0, crit: false, source: 'levin' });
    from = { x: to.x, y: heart(to), z: to.z };
    to = nearestTo(w, to, struck);
    if (to) struck.push(to.id);
  }
}

/** Every blow of a blade since event number `from` lets some of it go. */
export function letFly(w: World, from: number): void {
  // Lightning strikes as well, so the end of the list is fixed first.
  for (let i = from, end = w.events.length; i < end && w.state.laden > 0; i++) {
    const event = w.events[i];
    if (event.type !== 'hit' || !STEEL.has(event.source)) continue;
    const enemy = findEnemy(w, event.enemyId);
    if (enemy) discharge(w, enemy, event.y);
  }
}
