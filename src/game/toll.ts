/**
 * Hồng Chung, the great bell between two of the lanterns. Whatever hits it hard makes it sound: his cut, his dash, a
 * foe sent flying, or the fist of a giant that meant somebody else. The toll goes over the whole pond. Everyone it
 * reaches reels, fire goes out, the drowned come up from the water, and whoever falls while it still rings in their
 * ears leaves one more soul. Then the bell has to gather its voice again.
 */
import { MADA, TICK, TOLL } from './config';
import { shakePoise } from './enemies/boss';
import { interrupt, isAlive, isAloft, isHittable, isSunken, spill } from './enemies/common';
import { Math } from './exact';
import { shatterBolts } from './hazards';
import { countDown, length } from './math';
import type { TollCause } from './types';
import { emit, type Enemy, type World } from './world';

/** A dash has to go for the bell to count, not past it (1: straight at it). */
const HEAD_ON = 0.45;
const TOUCH = 0.12;

export const isTolling = (w: World) => w.state.toll.age >= 0;

/** Something has hit it, moving along (dirX, dirZ). It only clanks as long as its voice is not back. */
export function strikeBell(w: World, by: TollCause, dirX: number, dirZ: number): void {
  const { toll } = w.state;
  const full = toll.charge >= 1;
  if (!full && by !== 'cut') return;
  const size = Math.max(1e-6, length(dirX, dirZ));
  emit(w, { type: 'toll', by, full, x: TOLL.x, z: TOLL.z, dirX: dirX / size, dirZ: dirZ / size });
  if (!full) return;
  toll.charge = 0;
  toll.age = 0;
  w.heard.length = 0;
}

/** Whether a circle on the ground touches it. */
export const reachesBell = (x: number, z: number, radius: number) => length(TOLL.x - x, TOLL.z - z) <= TOLL.radius + radius;

/** He runs into it with his shoulder. */
function feelDash(w: World): void {
  const { player } = w.state;
  if (player.action !== 'dash' || !reachesBell(player.x, player.z, TOLL.shoulder + TOUCH)) return;
  const x = TOLL.x - player.x;
  const z = TOLL.z - player.z;
  if (x * player.dashX + z * player.dashZ < HEAD_ON * length(x, z)) return;
  strikeBell(w, 'dash', player.dashX, player.dashZ);
}

/** Heavy blows that came down beside it in this tick, whoever dealt them. */
function feelBlows(w: World, from: number): void {
  for (let i = from; i < w.events.length; i++) {
    const event = w.events[i];
    const heavy = event.type === 'groundImpact' || (event.type === 'bladeImpact' && event.archetype === 'crush');
    if (heavy && reachesBell(event.x, event.z, event.radius)) strikeBell(w, 'blow', TOLL.x - event.x, TOLL.z - event.z);
  }
}

/** What the toll does to one of them. */
function reel(w: World, enemy: Enemy): void {
  if (enemy.kind === 'gate') return;
  enemy.tolled = TOLL.lasts;
  if (enemy.mind) {
    if (isHittable(enemy)) shakePoise(w, enemy, TOLL.poise);
    return;
  }
  if (isSunken(enemy)) {
    interrupt(w, enemy, 'stagger', MADA.reels);
    emit(w, { type: 'dredge', enemyId: enemy.id, x: enemy.x, z: enemy.z });
    return;
  }
  if (enemy.anim === 'spawn' || enemy.thrown > 0 || isAloft(enemy)) return;
  spill(w, enemy);
  interrupt(w, enemy, 'stagger', TOLL.reels);
}

/** One tick: the bell listens, gathers its voice, and its toll goes on over the water. */
export function updateToll(w: World, from: number): void {
  const { toll, wave, duel, enemies } = w.state;
  for (const enemy of enemies) enemy.tolled = countDown(enemy.tolled);
  feelDash(w);
  feelBlows(w, from);
  if (!isTolling(w)) {
    if (toll.charge < 1 && (duel || wave.phase === 'fighting' || wave.phase === 'boss')) {
      toll.charge = Math.min(1, toll.charge + TICK / TOLL.rest);
      if (toll.charge === 1) emit(w, { type: 'tollReady', x: TOLL.x, z: TOLL.z });
    }
    return;
  }
  toll.age += TICK;
  const reach = toll.age * TOLL.speed;
  shatterBolts(w, TOLL.x, TOLL.z, reach);
  // Those it calls up on the way are heard of in the next tick.
  for (const enemy of [...enemies]) {
    if (!isAlive(enemy) || w.heard.includes(enemy.id) || length(enemy.x - TOLL.x, enemy.z - TOLL.z) > reach) continue;
    w.heard.push(enemy.id);
    reel(w, enemy);
  }
  if (reach >= TOLL.reach) toll.age = -1;
}
