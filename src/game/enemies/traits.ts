/** The traits of the elites; see EliteTrait. Whatever else they do, they do like others of their kind. */
import { freeSpot } from '../arena';
import { AEGIS, isBoss, SHADE } from '../config';
import { leaveCore } from '../cores';
import { Math } from '../exact';
import { countDown, length } from '../math';
import { emit, type Enemy, type World } from '../world';
import { animDone, distanceToPlayer, interrupt, isAlive, isHittable, setAnim } from './common';

/** A shield reaches this much further for those who already stand behind it. */
const GRACE = 0.5;
/** A shade comes out up to this far to either side of the point right behind the ronin, in radians. */
const ASIDE = 0.7;
/** Seconds by which it runs ahead of a moving ronin, and the pause before its first attack. */
const LEAD = 0.4;
const BREATH = 0.3;

// --- Aegis ------------------------------------------------------------------------

const guards = (enemy: Enemy) => enemy.trait === 'aegis' && isAlive(enemy) && enemy.anim !== 'spawn';

/** Elites and bosses look after themselves, and a gate has its doors. */
const needsWard = (enemy: Enemy) => enemy.trait === null && enemy.kind !== 'gate' && !isBoss(enemy) && isAlive(enemy);

function guardianOf(w: World, enemy: Enemy): number {
  let best = 0;
  let bestDistance = Infinity;
  for (const other of w.state.enemies) {
    if (!guards(other)) continue;
    const distance = length(other.x - enemy.x, other.z - enemy.z) - (other.id === enemy.wardedBy ? GRACE : 0);
    if (distance > AEGIS.reach || distance >= bestDistance) continue;
    best = other.id;
    bestDistance = distance;
  }
  return best;
}

function breakWard(w: World, aegis: Enemy): void {
  emit(w, { type: 'wardBreak', x: aegis.x, z: aegis.z, radius: AEGIS.reach });
  for (const enemy of w.state.enemies) {
    if (enemy.wardedBy === aegis.id && enemy.anim !== 'spawn' && isHittable(enemy)) interrupt(w, enemy, 'stagger', AEGIS.reel);
  }
}

// --- Shade --------------------------------------------------------------------------

/** Only between attacks: one that has begun is carried through. */
export function maySlip(w: World, enemy: Enemy): boolean {
  if (enemy.trait !== 'shade' || enemy.slipRest > 0 || (enemy.anim !== 'idle' && enemy.anim !== 'move')) return false;
  const distance = distanceToPlayer(w, enemy);
  return distance >= SHADE.nearest && distance <= SHADE.farthest;
}

/** Goes up in smoke. Where it will stand is settled now, so the sign it leaves there can be trusted. */
export function slipOut(w: World, enemy: Enemy): void {
  const { player } = w.state;
  const { duration, behind, restMin, restMax } = SHADE;
  const angle = player.facing + Math.PI + w.rng.range(-ASIDE, ASIDE);
  const reach = enemy.radius + behind;
  const to = freeSpot(player.x + player.vx * LEAD + Math.sin(angle) * reach, player.z + player.vz * LEAD + Math.cos(angle) * reach, enemy.radius);
  enemy.slipTo = { x: to.x, z: to.z };
  enemy.slipRest = duration + w.rng.range(restMin, restMax);
  enemy.pushX = enemy.pushZ = enemy.vx = enemy.vz = 0;
  setAnim(enemy, 'slip', duration);
  emit(w, { type: 'slip', enemyId: enemy.id, fromX: enemy.x, fromZ: enemy.z, x: to.x, z: to.z, duration });
}

export function slip(enemy: Enemy): void {
  if (enemy.slipTo && enemy.animTime >= enemy.animDuration / 2) {
    // Not a movement: nothing in between ever sees it.
    enemy.x = enemy.px = enemy.slipTo.x;
    enemy.z = enemy.pz = enemy.slipTo.z;
  }
  if (!animDone(enemy)) return;
  enemy.slipTo = null;
  enemy.cooldown = BREATH;
  setAnim(enemy, 'idle');
}

// --- Every step -----------------------------------------------------------------------

/** Lets the traits of the fallen take effect, and settles who stands behind whose shield. */
export function updateTraits(w: World): void {
  const { enemies } = w.state;
  for (const enemy of enemies) {
    enemy.slipRest = countDown(enemy.slipRest);
    if (enemy.settled || isAlive(enemy)) continue;
    enemy.settled = true;
    if (enemy.trait === 'aegis') breakWard(w, enemy);
    else if (enemy.trait === 'volatile') leaveCore(w, enemy);
  }
  for (const enemy of enemies) enemy.wardedBy = needsWard(enemy) ? guardianOf(w, enemy) : 0;
}
