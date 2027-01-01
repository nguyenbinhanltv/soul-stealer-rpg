/** Runs every enemy: who thinks for whom, how they keep apart, and when the fallen are cleared away. */
import { constrain } from '../arena';
import { ARENA, GIANT, HURL, ICE, PLAYER, TICK } from '../config';
import { Math } from '../exact';
import { soar } from '../forms';
import { dropWarning } from '../hazards';
import { rollOn, smash } from '../hurl';
import { isOnIce, isWading } from '../ice';
import { carryOf, paceIn } from '../wind';
import { countDown, length, removeWhere, share, turnTowards } from '../math';
import type { EliteTrait, EnemyKind } from '../types';
import { findEnemy, type Enemy, type World } from '../world';
import { updateBrute } from './brute';
import { tickKneeling } from './boss';
import { animDone, halt, isAlive, isAloft, isHeavy, isSunken, setAnim, showGait, spawnEnemy, walk } from './common';
import { crownDragon, floatDragon, tickDragon, updateDragon } from './dragon';
import { updateFangs } from './fangs';
import { crownFox, tickFox, updateFoxMind } from './fox';
import { crownGiant, standGiant, tickGiant, updateGiant } from './giant';
import { plantGate, updateGate } from './gate';
import { updateHusk } from './husk';
import { updateKasa } from './kasa';
import { updateMada } from './mada';
import { crownRival, tickRival, updateRival } from './rival';
import { updateSpider } from './spider';
import { updateToad } from './toad';
import { maySlip, slip, slipOut, updateTraits } from './traits';
import { crownWarden, tickWarden, updateWarden } from './warden';
import { hover, updateWisp } from './wisp';
import { actWorkshop } from '../workshops/minds';

/** Who flies glides on over the water; anyone else digs in. */
const PUSH_DECAY = share(9);
const GLIDE = share(HURL.drag);
/** On ice nobody can dig in. */
const SLIDE = share(9 * ICE.slides);
const FALL_SPEED = 9;
/** Seconds a water ghost stays up once it has stopped reeling. */
const GASP = 0.8;
/** Seconds into its reeling at which somebody is caught in the ice. */
const ICE_POSE = 0.16;
/** How far they go from the fallen ronin, at which share of their speed, and how fast they turn. */
const PARTING = { distance: 5.5, pace: 0.38, turn: 3.2 };
/** Extra room between two bodies, and how much of an overlap is resolved per tick. */
const ELBOW_ROOM = 0.15;
const SEPARATION = 0.25;

/** Brings an enemy up out of the water at a point, or as near to it as it fits. */
export function raise(w: World, kind: EnemyKind, x: number, z: number, trait: EliteTrait | null = null): Enemy {
  // There is only one place where he fits.
  const at = kind === 'giant' ? GIANT.home : { x, z };
  const enemy = spawnEnemy(w, kind, at.x, at.z, trait);
  if (kind === 'warden') crownWarden(w, enemy);
  else if (kind === 'rival') crownRival(w, enemy);
  else if (kind === 'dragon') crownDragon(w, enemy);
  else if (kind === 'giant') crownGiant(w, enemy);
  else if (kind === 'fox') crownFox(w, enemy);
  else if (kind === 'gate') plantGate(enemy);
  return enemy;
}

function act(w: World, enemy: Enemy): void {
  if (enemy.workshopRole && w.state.workshop?.site) {
    actWorkshop(w, enemy, w.state.workshop, enemy.workshopRole);
    return;
  }
  const lure = w.state.decoy;
  if (lure && !enemy.mind && enemy.kind !== 'gate' && (enemy.anim === 'move' || enemy.anim === 'idle')) {
    const x = lure.x - enemy.x, z = lure.z - enemy.z;
    const distance = length(x,z);
    if (distance < 6) {
      enemy.facing = turnTowards(enemy.facing, Math.atan2(x,z), 0.25, 6*TICK);
      if (distance > 1) walk(enemy,x,z,enemy.speed,5);
      else halt(enemy,8);
      showGait(enemy);
      return;
    }
  }
  if (enemy.kind === 'husk') updateHusk(w, enemy);
  else if (enemy.kind === 'wisp') updateWisp(w, enemy);
  else if (enemy.kind === 'kasa') updateKasa(w, enemy);
  else if (enemy.kind === 'toad') updateToad(w, enemy);
  else if (enemy.kind === 'spider') updateSpider(w, enemy);
  else if (enemy.kind === 'mada') updateMada(w, enemy);
  else if (enemy.kind === 'brute') updateBrute(w, enemy);
  else if (enemy.kind === 'gate') updateGate(w, enemy);
  else if (enemy.mind?.who === 'warden') updateWarden(w, enemy, enemy.mind);
  else if (enemy.mind?.who === 'dragon') updateDragon(w, enemy, enemy.mind);
  else if (enemy.mind?.who === 'giant') updateGiant(w, enemy, enemy.mind);
  else if (enemy.mind?.who === 'fox') updateFoxMind(w, enemy, enemy.mind);
  else if (enemy.mind) updateRival(w, enemy, enemy.mind);
}

/** What goes on in a boss whatever it is doing. */
function tickMind(w: World, enemy: Enemy): void {
  if (enemy.mind?.who === 'warden') tickWarden(w, enemy, enemy.mind);
  else if (enemy.mind?.who === 'dragon') tickDragon(enemy.mind);
  else if (enemy.mind?.who === 'giant') tickGiant(enemy.mind);
  else if (enemy.mind?.who === 'fox') tickFox(enemy.mind);
  else if (enemy.mind) tickRival(enemy.mind);
}

const fall = (enemy: Enemy) => {
  enemy.y = Math.max(0, enemy.y - FALL_SPEED * TICK);
};

/** Sealed in ice it does not move a finger, whatever a blow would have it do, until it breaks out by itself. */
function standFrozen(enemy: Enemy): void {
  enemy.iced = countDown(enemy.iced);
  if (enemy.anim !== 'stagger') setAnim(enemy, 'stagger', ICE_POSE);
  enemy.animTime = enemy.iced > 0 ? Math.min(enemy.animTime, ICE_POSE) : enemy.animDuration;
}

function updateEnemy(w: World, enemy: Enemy): void {
  if (enemy.iced > 0 && enemy.anim !== 'death') {
    standFrozen(enemy);
    return;
  }
  // Struck in the middle of a leap it comes down where it is.
  if ((enemy.kind === 'toad' || enemy.kind === 'spider' || enemy.kind === 'fox') && enemy.anim !== 'attack' && enemy.thrown === 0) fall(enemy);
  switch (enemy.anim) {
    case 'death':
      halt(enemy);
      if (enemy.kind === 'warden') fall(enemy);
      break;
    case 'spawn':
    case 'hurt':
    case 'stagger':
      halt(enemy);
      // Struck down in the middle of a leap, he comes down where he is.
      if (enemy.kneels > 0 && enemy.kind === 'warden') fall(enemy);
      if (enemy.kneels > 0 || !animDone(enemy)) break;
      // A ghost needs a moment before it can go under again.
      if (enemy.kind === 'mada' && enemy.anim === 'stagger') setAnim(enemy, 'recover', GASP);
      else setAnim(enemy, 'idle');
      break;
    case 'slip':
      slip(enemy);
      break;
    default:
      if (maySlip(w, enemy)) slipOut(w, enemy);
      else act(w, enemy);
  }
}

/** With the ronin fallen they finish rising, landing or dying; then they turn away and drift off. A lord on his knees stays there. */
function loseInterest(w: World, enemy: Enemy): void {
  if (enemy.anim === 'spawn' || enemy.anim === 'death' || enemy.kneels > 0 || enemy.thrown > 0 || (isAloft(enemy) && enemy.attack !== 'art')) {
    updateEnemy(w, enemy);
    return;
  }
  if (enemy.anim !== 'idle' && enemy.anim !== 'move') {
    dropWarning(w, enemy);
    enemy.attack = null;
    enemy.tongue = null;
    setAnim(enemy, 'idle');
  }
  // A gate stays where it is, and shuts. The giant only lets his hands sink.
  if (enemy.kind === 'gate' || enemy.kind === 'giant') return;
  const { player } = w.state;
  const awayX = enemy.x - player.x;
  const awayZ = enemy.z - player.z;
  const atRim = length(enemy.x, enemy.z) > ARENA.radius - enemy.radius - 0.5;
  if (atRim || length(awayX, awayZ) > PARTING.distance) {
    halt(enemy, 3);
  } else {
    const wanted = Math.atan2(awayX, awayZ);
    enemy.facing = turnTowards(enemy.facing, wanted, 0.2, PARTING.turn * TICK);
    // Sets off only once it has turned its back.
    walk(enemy, awayX, awayZ, enemy.speed * PARTING.pace * Math.max(0, Math.cos(enemy.facing - wanted)), 5);
  }
  showGait(enemy);
}

/** Whoever is in the air, or deep in the water, gets in nobody's way, and the drowned walk through a gate and between the bones of a giant. */
const passesBy = (enemy: Enemy) => enemy.kind === 'gate' || enemy.kind === 'giant' || enemy.thrown > 0 || isAloft(enemy) || isSunken(enemy) || (enemy.kind === 'mada' && enemy.anim === 'attack');

function separate(enemies: readonly Enemy[]): void {
  for (let i = 0; i < enemies.length; i++) {
    const a = enemies[i];
    if (!isAlive(a) || passesBy(a)) continue;
    for (let j = i + 1; j < enemies.length; j++) {
      const b = enemies[j];
      if (!isAlive(b) || passesBy(b)) continue;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const room = a.radius + b.radius + ELBOW_ROOM;
      const near = dx * dx + dz * dz;
      if (near >= room * room) continue;
      const distance = Math.sqrt(near);
      const nx = distance > 0 ? dx / distance : 1;
      const nz = distance > 0 ? dz / distance : 0;
      const gap = (room - distance) * SEPARATION;
      // The heavier of the two gives way less.
      const massA = a.radius * a.radius;
      const shareA = (b.radius * b.radius) / (massA + b.radius * b.radius);
      a.x -= nx * gap * shareA;
      a.z -= nz * gap * shareA;
      b.x += nx * gap * (1 - shareA);
      b.z += nz * gap * (1 - shareA);
    }
  }
}

/** Light enemies are shouldered aside by the ronin; heavy ones push him instead (see player.ts). */
function makeWay(w: World, enemy: Enemy): void {
  const { player } = w.state;
  const dx = enemy.x - player.x;
  const dz = enemy.z - player.z;
  const distance = length(dx, dz);
  const overlap = enemy.radius * 0.8 + PLAYER.radius - distance;
  if (overlap <= 0) return;
  enemy.x += (distance > 0 ? dx / distance : 0) * overlap * 0.3;
  enemy.z += (distance > 0 ? dz / distance : 1) * overlap * 0.3;
}

function move(w: World, enemy: Enemy): void {
  const { wind } = w.state;
  if (isAloft(enemy) || enemy.kind === 'gate' || enemy.kind === 'giant') return;
  if (enemy.iced > 0) {
    enemy.x = enemy.px;
    enemy.z = enemy.pz;
    return;
  }
  const pace = isWading(w.state, enemy) ? ICE.hole.wades : paceIn(w.state, enemy.vx, enemy.vz);
  const carried = carryOf(w.state, enemy);
  enemy.x += (enemy.vx * pace + enemy.pushX + Math.sin(wind.heading) * carried) * TICK;
  enemy.z += (enemy.vz * pace + enemy.pushZ + Math.cos(wind.heading) * carried) * TICK;
  const slows = enemy.surge ? GLIDE : isOnIce(w.state, enemy.x, enemy.z) ? SLIDE : PUSH_DECAY;
  enemy.pushX -= enemy.pushX * slows;
  enemy.pushZ -= enemy.pushZ * slows;
  if (isAlive(enemy) && !isHeavy(enemy) && !passesBy(enemy)) makeWay(w, enemy);
  const stone = constrain(enemy, enemy.radius);
  if (stone) smash(w, enemy, stone.x, stone.z);
}

const isGone = (enemy: Enemy) => enemy.anim === 'death' && animDone(enemy);

export function updateEnemies(w: World): void {
  const { enemies, gallery, phase } = w.state;
  const calm = phase !== 'playing' && !gallery.acting;
  // Minions called up during the loop wait for the next tick.
  const count = enemies.length;
  for (let i = 0; i < count; i++) {
    const enemy = enemies[i];
    enemy.steadyLeft = countDown(enemy.steadyLeft);
    enemy.groundedLeft = countDown(enemy.groundedLeft);
    if (enemy.kneels > 0) {
      if (!calm) tickKneeling(w, enemy);
    } else if (isAlive(enemy) && !calm) tickMind(w, enemy);
    if (calm) loseInterest(w, enemy);
    else updateEnemy(w, enemy);
    soar(w, enemy);
    if (enemy.kind === 'wisp') hover(w, enemy);
    else if (enemy.kind === 'dragon') floatDragon(w, enemy);
    else if (enemy.kind === 'giant') standGiant(w, enemy);
  }
  updateTraits(w);
  rollOn(w);
  separate(enemies);
  for (const enemy of enemies) move(w, enemy);
  removeWhere(enemies, isGone);
  updateFangs(w);
  updateBossState(w);
}

/** Mirrors the boss's health for the HUD; the bar goes once its death has played out. */
function updateBossState(w: World): void {
  const { boss, dragon, giant } = w.state;
  if (dragon && !findEnemy(w, dragon.enemyId)) w.state.dragon = null;
  if (giant && !findEnemy(w, giant.enemyId)) w.state.giant = null;
  if (!boss) return;
  const enemy = findEnemy(w, boss.enemyId);
  if (enemy) boss.hp = enemy.hp;
  else w.state.boss = null;
}
