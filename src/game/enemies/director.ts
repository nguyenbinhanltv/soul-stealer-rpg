/** Who may strike next: a crowd takes turns, so that every blow can be seen coming and every shot answered. */
import { Math } from '../exact';
import { EPSILON, turnBetween } from '../math';
import type { AttackId } from '../types';
import type { Enemy, World } from '../world';
import { distanceToPlayer, isAlive, walk } from './common';

const MELEE: ReadonlySet<AttackId | null> = new Set(['claw', 'slam', 'cleave', 'leap', 'cut', 'pounce', 'grasp']);
/** What comes from afar: a bolt, or an umbrella that throws itself. */
const RANGED: ReadonlySet<AttackId | null> = new Set(['bolt', 'rush']);
/** Most melee attackers winding up at once, and most shots in the making. A boss always has a place of its own. */
const MAX_WINDUPS = 3;
const MAX_SHOTS = 2;
/** Seconds between two shots that set out: long enough to answer one after the other. */
const APART = 0.35;

/** Keeps crowds readable: only a few melee attackers may wind up at the same time. */
export function mayWindUp(w: World, enemy: Enemy): boolean {
  let busy = 0;
  let wardenPresent = false;
  for (const other of w.state.enemies) {
    if (other.anim === 'windup' && MELEE.has(other.attack)) busy++;
    if (other.kind === 'warden' && isAlive(other)) wardenPresent = true;
  }
  // Give the player a readable beat between front and rear windups.
  if (w.state.school && busy && !enemy.mind && Math.abs(offBack(w,enemy)) < BEHIND) return false;
  return busy < (wardenPresent && enemy.kind !== 'warden' ? MAX_WINDUPS - 1 : MAX_WINDUPS);
}

/** Whether a shot that takes `windup` seconds to make may be begun now, or would set out together with another one. */
export function mayShoot(w: World, windup: number): boolean {
  let making = 0;
  for (const { anim, animDuration, animTime, attack } of w.state.enemies) {
    if (anim !== 'windup' || !RANGED.has(attack)) continue;
    making++;
    if (Math.abs(windup - (animDuration - animTime)) < APART - EPSILON) return false;
  }
  return making < MAX_SHOTS;
}

// --- Round to his back ------------------------------------------------------------

/** Most of them who go round him at once. */
const MOST_BEHIND = 2;
/** They set about it from this close, and pass him at this distance. */
const NOTICE = 7.5;
const RING = 3;
/** Whoever stands within this angle of the line behind him is there. */
const BEHIND = 0.75;
/** Somebody has to stand before him, within this angle of where he looks and this close, or there is nobody to go round. */
const BEFORE = 1.1;
const HELD = 5;
/** Seconds after its rest for which it would rather go round than strike. */
const PATIENT = 1.4;

/** How far it is round him from his back, and to which side: -PI..PI. */
const offBack = ({ state: { player } }: World, { x, z }: Enemy) => turnBetween(player.facing + Math.PI, Math.atan2(x - player.x, z - player.z));

const isAfoot = ({ anim, thrown }: Enemy) => thrown === 0 && anim !== 'spawn' && anim !== 'death' && anim !== 'slip';

/**
 * While somebody keeps the ronin busy from the front, those of its kind who are closest to his back go round him. Moves it
 * and returns true, or returns false if it had better come straight at him.
 */
export function goesRound(w: World, enemy: Enemy): boolean {
  const distance = distanceToPlayer(w, enemy);
  if (enemy.cooldown < -PATIENT || distance > NOTICE) return false;
  const off = offBack(w, enemy);
  const far = Math.abs(off);
  if (far < BEHIND) return false;
  let ahead = 0;
  let held = false;
  for (const other of w.state.enemies) {
    if (other === enemy || !isAfoot(other) || (other.kind !== enemy.kind && other.kind !== 'brute')) continue;
    const theirs = Math.abs(offBack(w, other));
    if (theirs > Math.PI - BEFORE && distanceToPlayer(w, other) < HELD) held = true;
    if (other.kind === enemy.kind && theirs < far && ++ahead === MOST_BEHIND) return false;
  }
  if (!held) return false;
  const { player } = w.state;
  const nx = (player.x - enemy.x) / distance;
  const nz = (player.z - enemy.z) / distance;
  const inwards = Math.max(-1, Math.min(1, (distance - RING) * 0.9));
  const around = off > 0 ? 1 : -1;
  walk(enemy, nx * inwards + nz * around, nz * inwards - nx * around, enemy.speed, 7);
  return true;
}
