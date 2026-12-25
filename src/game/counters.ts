/** Tương Khắc: a flying blade meets what it undoes. Sabres loosen the soul of a husk and cut toads open, thunder tears paper, the breaker cracks stone. */
import { COUNTER, GATE, isBoss, RUSH, UNDOING } from './config';
import { shakePoise } from './enemies/boss';
import { interrupt, setAnim, spill } from './enemies/common';
import { pin } from './enemies/giant';
import { severHands } from './enemies/mada';
import { Math } from './exact';
import { dropWarning } from './hazards';
import type { BladeArchetype } from './types';
import { emit, type Enemy, type World } from './world';
import { depthOf } from './wounds';

/** Enough to break the balance of any boss that can lose it right now. */
const BREAKING = 100;
/** What any other thunder sword takes from the balance of a dragon or a fox. */
const SHOCK = 7;

/** Lands together with a blow of the family that undoes the enemy, whether it survives that or not. */
export function undo(w: World, enemy: Enemy, family: BladeArchetype, dirX: number, dirZ: number): void {
  const fresh = enemy.wounds < UNDOING[enemy.kind].most;
  if (fresh) enemy.wounds++;
  const depth = depthOf(enemy);
  let climax = false;
  if (enemy.hp > 0 && enemy.anim !== 'spawn') {
    if (family === 'pierce') climax = tear(w, enemy, dirX, dirZ);
    else if (family === 'slash') climax = cutOpen(w, enemy);
    else if (family === 'crush' && fresh && depth === 1) climax = giveWay(w, enemy);
  }
  if (!fresh && !climax) return;
  const { id, kind, x, y, z, height } = enemy;
  emit(w, { type: 'counter', enemyId: id, family, kind, x, y: y + height * 0.55, z, dirX, dirZ, depth, climax });
}

/** Whatever paper was about to do is over, even the rush of an umbrella. Returns whether there was anything. */
function tear(w: World, enemy: Enemy, dirX: number, dirZ: number): boolean {
  const { kind, anim } = enemy;
  if (kind === 'dragon' || kind === 'fox') return choke(w, enemy);
  const umbrella = kind === 'kasa';
  // One that reels already goes on reeling.
  if (umbrella && anim === 'recover') return false;
  const caught = anim === 'windup' || (umbrella && anim === 'attack');
  if (umbrella) {
    dropWarning(w, enemy);
    enemy.attack = null;
    setAnim(enemy, 'recover', caught ? RUSH.crash : RUSH.reel);
  } else {
    interrupt(w, enemy, 'stagger', COUNTER.daze);
    enemy.cooldown = Math.max(enemy.cooldown, COUNTER.hush);
  }
  enemy.vx = enemy.vz = 0;
  enemy.pushX = dirX * COUNTER.push;
  enemy.pushZ = dirZ * COUNTER.push;
  return caught;
}

/** Thunder runs through water, and is what foxes fear: whoever is about to spit water or to send out fire loses its balance, unless it has only just got it back. */
function choke(w: World, lord: Enemy): boolean {
  const caught = lord.anim === 'windup' && (lord.attack === 'jets' || lord.attack === 'fires');
  shakePoise(w, lord, caught ? BREAKING : SHOCK);
  return caught && lord.anim === 'stagger';
}

/** A toad gives back what it has swallowed, or what sticks to its tongue, a ghost lets go, and a giant leaves his hand where it is. A husk has nothing but its own soul. */
function cutOpen(w: World, enemy: Enemy): boolean {
  if (enemy.kind === 'mada') return severHands(w, enemy);
  if (enemy.kind === 'giant') return pin(w, enemy);
  if (enemy.kind !== 'toad' || !(enemy.tongue || enemy.belly > 0)) return false;
  spill(w, enemy);
  interrupt(w, enemy, 'stagger', COUNTER.daze);
  enemy.cooldown = Math.max(enemy.cooldown, COUNTER.hush);
  return true;
}

/** The last crack opens, or the doors of a gate break in, and never shut again. */
function giveWay(w: World, enemy: Enemy): boolean {
  if (isBoss(enemy)) shakePoise(w, enemy, BREAKING);
  else interrupt(w, enemy, 'stagger', enemy.kind === 'gate' ? GATE.daze : COUNTER.collapse);
  return enemy.anim === 'stagger';
}
