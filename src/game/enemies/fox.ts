/**
 * Cửu Vĩ Hồ. She is quicker than anyone else who holds a zone: she trots round the ronin, springs at him, brings her tails down over
 * her head and sends the fires that burn on them after him. When she has had enough of it she goes into the mist, and he has to tell
 * her from her own shadows, see maze.ts.
 */
import { FOX, TICK } from '../config';
import { Math } from '../exact';
import { covers, dropWarning, erase, fireBolt, isDue, paint } from '../hazards';
import { clamp, countDown, length, turnBetween, wholeTicks } from '../math';
import { layMaze, leapAt } from '../maze';
import { emit, type Enemy, type World } from '../world';
import { crown, enterSecondPhase, pickAttack, regainPoise, type BossMind } from './boss';
import { animDone, distanceToPlayer, facePlayer, finishAttack, halt, hurtPlayer, isAloft, isVanished, release, setAnim, showGait, walk, wander, windUp } from './common';
import { beginPounce, crouch, fly, type PounceSpec } from './pounce';
import { createStride, stepAside, travel, type Stride } from './stride';

type Choice = 'pounce' | 'lash' | 'fires';
/** What she picks from by weight. The maze comes in its own time instead. */
const CHOICES: readonly Choice[] = ['pounce', 'lash', 'fires'];

const { lash: LASH, maze: MAZE } = FOX;
const POUNCE: PounceSpec = { min: 0, max: 8.5, windup: 0.74, track: 0.62, attack: 0.42, recover: 0.8, height: 1.5, radius: 2.25, turn: 9 };
/** She springs more than once, and hardly crouches after the first time. In the second half her tails are only the beginning of it. */
const AGAIN: PounceSpec = { ...POUNCE, windup: 0.5, track: 0.55 };
const SPRINGS = { more: [1, 2], lands: 0.22 };
const WHIP = { windup: 0.82, reach: 6.4, after: 0.3, harm: 0.9, recover: 0.95 };
/** The fires hang over her like the tails they come from, and fly at `height`. Every other one is meant for where he will be. */
const FIRES = { windup: 0.95, counts: [5, 8], every: 0.15, after: 0.25, height: 1, speed: 8, radius: 0.4, harm: 0.55, wide: 1.5, leads: 0.4, recover: 0.8 };
const VEIL = { windup: 0.85, first: 6, rest: [20, 16], tired: 1.3 };
const FLIT = { length: 4.2, takes: 0.3, rest: [5, 3.6], sees: 7, room: 3.6 };
const ROAR_TIME = 1.6;
const SECOND_PHASE_PACE = 1.18;
/** She trots between these distances. */
const NEAR = 3.8;
const FAR = 6;

export interface FoxMind extends BossMind, Stride {
  who: 'fox';
  /** Seconds until she may go into the mist again, and until she may leap aside again. */
  mazeRest: number;
  flitRest: number;
  /** How often she will still spring before she needs a rest. */
  springs: number;
  /** Fires she has sent off so far. */
  sent: number;
}

export function crownFox(w: World, fox: Enemy): void {
  fox.mind = { who: 'fox', phase: 1, rest: 0.6, waited: CHOICES.map(() => 1), poise: 0, mazeRest: VEIL.first, flitRest: 2, springs: 0, sent: 0, ...createStride() };
  w.state.fox = { enemyId: fox.id, tails: FOX.tails, still: 0, maze: null };
  crown(w, fox, FOX, FOX.art);
}

const pace = ({ phase }: FoxMind) => (phase === 2 ? SECOND_PHASE_PACE : 1);

/** Runs whatever she is doing, even while she reels. */
export function tickFox(mind: FoxMind): void {
  regainPoise(mind);
  mind.mazeRest = countDown(mind.mazeRest);
  mind.flitRest = countDown(mind.flitRest);
}

export function updateFoxMind(w: World, fox: Enemy, mind: FoxMind): void {
  if (mind.phase === 1 && fox.hp <= fox.maxHp / 2 && !isAloft(fox) && !isVanished(fox)) {
    dropWarning(w, fox);
    mind.springs = 0;
    mind.mazeRest = 0;
    enterSecondPhase(w, mind);
    release(w, fox, 'roar', ROAR_TIME);
    return;
  }
  switch (fox.anim) {
    case 'windup':
      prepare(w, fox, mind);
      break;
    case 'attack':
      perform(w, fox, mind);
      break;
    case 'recover':
      halt(fox, 8);
      if (mind.springs > 0 && fox.animTime >= SPRINGS.lands) {
        mind.springs--;
        beginPounce(w, fox, AGAIN);
      } else if (animDone(fox)) rest(w, fox, mind);
      break;
    default:
      prowl(w, fox, mind);
  }
}

function rest(w: World, fox: Enemy, mind: FoxMind): void {
  mind.rest = w.rng.range(0.25, 0.65) / (mind.phase === 2 ? 1.5 : 1);
  finishAttack(w, fox, 0);
}

const recover = (fox: Enemy, mind: FoxMind, seconds: number) => setAnim(fox, 'recover', seconds / pace(mind));

// --- Waiting ------------------------------------------------------------------------

const weights = CHOICES.map(() => 0);

function choose(w: World, mind: FoxMind, distance: number): Choice | null {
  weights[0] = distance < POUNCE.max ? (distance > 2.5 ? 1.3 : 0.6) : 0;
  weights[1] = distance < WHIP.reach ? 1.4 : 0;
  weights[2] = distance > 3 ? 1.5 : 0.7;
  const index = pickAttack(w, weights, mind.waited);
  return index < 0 ? null : CHOICES[index];
}

/** Whether one of the ronin's blades is on its way to her and close. */
function isThrownAt(w: World, { id, x, z }: Enemy): boolean {
  return w.state.blades.some((blade) => blade.phase === 'flight' && blade.targetId === id && length(blade.x - x, blade.z - z) < FLIT.sees);
}

function prowl(w: World, fox: Enemy, mind: FoxMind): void {
  const { gallery, player } = w.state;
  const distance = distanceToPlayer(w, fox);
  const dx = (player.x - fox.x) / distance;
  const dz = (player.z - fox.z) / distance;
  mind.rest -= TICK;
  mind.springs = 0;
  wander(w, fox);
  facePlayer(w, fox, 8);
  if (mind.flitRest === 0 && isThrownAt(w, fox)) {
    flit(w, fox, mind, dz * fox.circle - dx * 0.4, -dx * fox.circle - dz * 0.4);
    return;
  }
  if (mind.rest <= 0) {
    // In the book of souls she is watched from so close that nobody would see the others.
    if (mind.mazeRest === 0 && !gallery.acting) {
      windUp(w, fox, 'veil', VEIL.windup);
      return;
    }
    const choice = choose(w, mind, distance);
    // She wants some room for her fires.
    if (choice === 'fires' && distance < FLIT.room && mind.flitRest === 0) {
      flit(w, fox, mind, -dx + dz * fox.circle * 0.4, -dz - dx * fox.circle * 0.4);
      return;
    }
    if (choice) {
      begin(w, fox, mind, choice);
      return;
    }
  }
  const inwards = distance < NEAR ? -1 : distance > FAR ? 1.7 : 0;
  walk(fox, dx * inwards + dz * fox.circle, dz * inwards - dx * fox.circle, fox.speed * (inwards > 0 ? 1.2 : 0.75), 6);
  showGait(fox);
}

function flit(w: World, fox: Enemy, mind: FoxMind, dirX: number, dirZ: number): void {
  stepAside(fox, mind, dirX, dirZ, FLIT.length);
  mind.flitRest = FLIT.rest[mind.phase - 1];
  release(w, fox, 'flit', FLIT.takes);
}

// --- Winding up -----------------------------------------------------------------------

function begin(w: World, fox: Enemy, mind: FoxMind, choice: Choice): void {
  if (choice === 'pounce') {
    mind.springs = SPRINGS.more[mind.phase - 1];
    beginPounce(w, fox, POUNCE);
    return;
  }
  if (choice === 'fires') {
    mind.sent = 0;
    windUp(w, fox, 'fires', wholeTicks(FIRES.windup / pace(mind)));
    return;
  }
  const { player } = w.state;
  const windup = wholeTicks(WHIP.windup / pace(mind));
  const count = LASH.counts[mind.phase - 1];
  fox.facing += turnBetween(fox.facing, Math.atan2(player.x - fox.x, player.z - fox.z));
  windUp(w, fox, 'lash', windup);
  // From one side to the other. He can walk after them.
  const way = w.rng.sign();
  for (let i = 0; i < count; i++) {
    const heading = fox.facing + way * (i - (count - 1) / 2) * LASH.spread;
    paint(w, fox, 'line', fox.x, fox.z, heading, LASH.length, windup + wholeTicks(LASH.falls + i * LASH.every), Math.PI, LASH.width);
  }
}

function prepare(w: World, fox: Enemy, mind: FoxMind): void {
  halt(fox, 9);
  switch (fox.attack) {
    case 'pounce':
      crouch(w, fox, fox.animDuration === AGAIN.windup ? AGAIN : POUNCE);
      return;
    case 'fires':
      facePlayer(w, fox, 6);
      if (animDone(fox)) release(w, fox, 'fires', (FIRES.counts[mind.phase - 1] - 1) * FIRES.every + FIRES.after);
      return;
    case 'lash':
      if (animDone(fox)) release(w, fox, 'lash', LASH.falls + (LASH.counts[mind.phase - 1] - 1) * LASH.every + WHIP.after);
      return;
    default:
      if (animDone(fox)) hide(w, fox, mind);
  }
}

/** She is gone, and sits down somewhere else. */
function hide(w: World, fox: Enemy, mind: FoxMind): void {
  const den = layMaze(w, fox, MAZE.counts[mind.phase - 1]);
  if (!den) return;
  mind.mazeRest = VEIL.rest[mind.phase - 1];
  Object.assign(fox, { x: den.x, z: den.z, px: den.x, pz: den.z, vx: 0, vz: 0, pushX: 0, pushZ: 0, facing: den.facing });
  release(w, fox, 'maze', MAZE.settles + MAZE.seeks + den.rank * MAZE.every + MAZE.notice + MAZE.leap);
}

// --- Attacking ------------------------------------------------------------------------

function perform(w: World, fox: Enemy, mind: FoxMind): void {
  const { attack, animDuration, animTime } = fox;
  switch (attack) {
    case 'pounce':
      fly(w, fox, POUNCE);
      break;
    case 'lash':
      halt(fox);
      whip(w, fox);
      if (!animDone(fox)) break;
      if (mind.phase === 2) mind.springs = 1;
      recover(fox, mind, WHIP.recover);
      break;
    case 'fires':
      halt(fox);
      facePlayer(w, fox, 4);
      sendFires(w, fox, mind);
      if (animDone(fox)) recover(fox, mind, FIRES.recover);
      break;
    case 'maze':
      stalk(w, fox, mind);
      break;
    case 'flit':
      travel(fox, mind, clamp(animTime / animDuration, 0, 1));
      if (animDone(fox)) {
        mind.rest = Math.min(mind.rest, 0.1);
        finishAttack(w, fox, 0);
      }
      break;
    default:
      halt(fox);
      if (animDone(fox)) rest(w, fox, mind);
  }
}

/** Each of her tails comes down when its strip is due. */
function whip(w: World, fox: Enemy): void {
  for (const warning of w.state.telegraphs.filter(({ ownerId }) => ownerId === fox.id)) {
    if (!isDue(warning)) continue;
    const { x, z, facing, radius, width } = warning;
    if (covers(w, warning)) hurtPlayer(w, fox, WHIP.harm);
    erase(w, warning);
    emit(w, { type: 'lash', x, z, facing, length: radius, width });
  }
}

function sendFires(w: World, fox: Enemy, mind: FoxMind): void {
  const count = FIRES.counts[mind.phase - 1];
  if (mind.sent >= count || fox.animTime < mind.sent * FIRES.every - TICK / 2) return;
  const { player } = w.state;
  const aside = ((mind.sent % 2 === 0 ? 1 : -1) * Math.ceil(mind.sent / 2) * FIRES.wide) / count;
  const x = fox.x + Math.cos(fox.facing) * aside;
  const z = fox.z - Math.sin(fox.facing) * aside;
  const lead = mind.sent % 2 === 0 ? 0 : FIRES.leads;
  const heading = Math.atan2(player.x + player.vx * lead - x, player.z + player.vz * lead - z);
  fireBolt(w, fox, 'foxfire', x, FIRES.height, z, heading, FIRES.speed, FIRES.radius, fox.damage * FIRES.harm);
  mind.sent++;
}

/** She sits among the others until it is her turn, and then she is out in the open. */
function stalk(w: World, fox: Enemy, mind: FoxMind): void {
  fox.vx = fox.vz = fox.pushX = fox.pushZ = 0;
  const den = w.state.fox?.maze?.dens.find(({ real }) => real);
  if (den) {
    fox.facing += turnBetween(fox.facing, den.facing);
    if (den.leaps >= 0) Object.assign(fox, leapAt(den, den.leaps));
  }
  if (den ? den.gone < 0 : !animDone(fox)) return;
  if (den && den.leaps >= 0) Object.assign(fox, { x: den.toX, z: den.toZ });
  recover(fox, mind, VEIL.tired);
}
