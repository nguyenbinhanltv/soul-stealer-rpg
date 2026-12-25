/**
 * Ma Da, the Water Ghost. It swims beneath him where no blade can reach it, and only its hair shows on the water. Then two
 * hands come up. Whoever they close on stands still, and is pulled under bit by bit until he tears free, or until it lets go.
 */
import { MADA, TICK } from '../config';
import { Math } from '../exact';
import { inCircle, warn } from '../hazards';
import { countDown, length } from '../math';
import { addFervor } from '../progression';
import { drainPlayer, seizePlayer, strikePlayer } from '../vitals';
import { emit, findEnemy, type Enemy, type World } from '../world';
import { animDone, distanceToPlayer, facePlayer, finishAttack, halt, interrupt, isAlive, isSunken, release, setAnim, showGait, strikesNow, walk, wander, windUp } from './common';
import { mayWindUp } from './director';

/** It keeps this far away while it waits, and comes up as soon as it is this close. */
const SWIM = { lurks: 4.6, strikes: 1.7, turn: 6, agility: 5 };
const GRASP = { windup: 0.85, track: 0.65, burst: 0.3, recover: 1.4, rest: [1.1, 2] } as const;
/** How quickly the ronin is drawn to where the hands are. */
const DRAWS = 9;

const isReaching = ({ kind, anim, attack }: Enemy) => kind === 'mada' && attack !== null && (anim === 'windup' || anim === 'attack');

/** Whether it has him by the legs. */
const holds = ({ anim, attack }: Enemy) => anim === 'attack' && attack === 'drag';

/** Where its hands come up. */
const handsX = (ghost: Enemy) => ghost.x + Math.sin(ghost.facing) * MADA.reach;
const handsZ = (ghost: Enemy) => ghost.z + Math.cos(ghost.facing) * MADA.reach;

export function updateMada(w: World, ghost: Enemy): void {
  switch (ghost.anim) {
    case 'windup':
      reachUp(w, ghost);
      break;
    case 'attack':
      halt(ghost, 20);
      if (ghost.attack === 'drag') drag(w, ghost);
      else if (animDone(ghost)) setAnim(ghost, 'recover', GRASP.recover);
      break;
    case 'recover':
      halt(ghost, 20);
      if (animDone(ghost)) finishAttack(w, ghost, w.rng.range(...GRASP.rest));
      break;
    default:
      prowl(w, ghost);
  }
}

/** Waits some way off, swims under him, and lets the next one wait for as long as another is at it. */
function prowl(w: World, ghost: Enemy): void {
  const { player, enemies } = w.state;
  ghost.cooldown = countDown(ghost.cooldown);
  wander(w, ghost);
  const distance = distanceToPlayer(w, ghost);
  const dirX = (player.x - ghost.x) / distance;
  const dirZ = (player.z - ghost.z) / distance;
  facePlayer(w, ghost, SWIM.turn);
  const ready = ghost.cooldown === 0 && !enemies.some(isReaching);
  if (ready && distance <= SWIM.strikes && mayWindUp(w, ghost)) {
    windUp(w, ghost, 'grasp', GRASP.windup);
    aim(w, ghost);
    return;
  }
  const inwards = ready ? 1 : Math.max(-1, Math.min(1, (distance - SWIM.lurks) * 0.8));
  const around = ready ? 0 : 0.75 * ghost.circle;
  walk(ghost, dirX * inwards + dirZ * around, dirZ * inwards - dirX * around, ghost.speed * (ready ? 1 : 0.6), SWIM.agility);
  showGait(ghost);
}

/** Paints the place where the hands will come up. */
function aim(w: World, ghost: Enemy): void {
  const warning = ghost.warning ?? warn(w, ghost, 'circle', MADA.grip, GRASP.windup);
  warning.x = handsX(ghost);
  warning.z = handsZ(ghost);
}

/** At first it still follows him, an arm's length away. Then the place is settled. */
function reachUp(w: World, ghost: Enemy): void {
  if (ghost.animTime < GRASP.windup * GRASP.track) {
    const { player } = w.state;
    const distance = distanceToPlayer(w, ghost);
    const off = distance - MADA.reach;
    facePlayer(w, ghost, SWIM.turn * 2);
    walk(ghost, ((player.x - ghost.x) / distance) * Math.sign(off), ((player.z - ghost.z) / distance) * Math.sign(off), Math.min(ghost.speed, Math.abs(off) * 6), 12);
    aim(w, ghost);
  } else halt(ghost, 30);
  if (!animDone(ghost)) return;
  const { warning } = ghost;
  release(w, ghost, 'grasp', GRASP.burst);
  if (!warning || !strikesNow(w, ghost)) return;
  const { x, z } = warning;
  emit(w, { type: 'grasp', enemyId: ghost.id, x, z });
  if (!inCircle(w, x, z, MADA.grip) || !seizePlayer(w, ghost.id, x - ghost.x, z - ghost.z)) return;
  release(w, ghost, 'drag', MADA.holds);
}

/** Pulls at him again and again, and the last time with all it has. */
function drag(w: World, ghost: Enemy): void {
  const { player } = w.state;
  if (player.heldBy !== ghost.id) {
    setAnim(ghost, 'recover', GRASP.recover);
    return;
  }
  const { every, damage, last } = MADA.pull;
  if (animDone(ghost)) {
    player.heldBy = 0;
    // Whoever it lets go was not quick enough, and nothing spares him this.
    player.dodgeLeft = player.invulnLeft = 0;
    strikePlayer(w, ghost.kind, ghost.damage * last, player.x - ghost.x, player.z - ghost.z);
    finishAttack(w, ghost, w.rng.range(...GRASP.rest));
    return;
  }
  const before = Math.floor((ghost.animTime - TICK) / every);
  if (ghost.animTime >= every && Math.floor(ghost.animTime / every) > before) drainPlayer(w, ghost.kind, ghost.damage * damage);
}

// --- Its hold on him ------------------------------------------------------------------------

/** The ghost that has him, if there is one. He is free as soon as it is struck down or thrown off balance. */
export function captorOf(w: World): Enemy | null {
  const { player } = w.state;
  if (player.heldBy === 0) return null;
  const ghost = findEnemy(w, player.heldBy);
  if (ghost && holds(ghost)) return ghost;
  player.heldBy = 0;
  emit(w, { type: 'freed', enemyId: ghost ? ghost.id : 0, x: player.x, z: player.z, torn: false });
  return null;
}

/** Keeps him where the hands are. */
export function holdFast(w: World, ghost: Enemy): void {
  const { player } = w.state;
  player.vx = (handsX(ghost) - player.x) * DRAWS;
  player.vz = (handsZ(ghost) - player.z) * DRAWS;
  player.pushX = player.pushZ = 0;
}

/** A dash tears him free and drags the ghost out of the water behind him, wide open. */
export function tearFree(w: World): void {
  const ghost = captorOf(w);
  if (!ghost) return;
  const { player } = w.state;
  player.heldBy = 0;
  interrupt(w, ghost, 'stagger', MADA.reels);
  addFervor(w, MADA.fervor);
  emit(w, { type: 'freed', enemyId: ghost.id, x: player.x, z: player.z, torn: true });
}

/** A mountain breaker has come down on the water: whatever swims beneath is thrown out of it. */
export function dredge(w: World, x: number, z: number, radius: number): void {
  for (const ghost of w.state.enemies) {
    if (ghost.kind !== 'mada' || !isAlive(ghost) || !isSunken(ghost) || length(ghost.x - x, ghost.z - z) - ghost.radius > radius) continue;
    interrupt(w, ghost, 'stagger', MADA.reels);
    emit(w, { type: 'dredge', enemyId: ghost.id, x: ghost.x, z: ghost.z });
  }
}

/** Cut off at the wrists it has to let go of him, or of what it was reaching for. */
export function severHands(w: World, ghost: Enemy): boolean {
  if (!isReaching(ghost)) return false;
  interrupt(w, ghost, 'stagger', MADA.reels);
  return true;
}
