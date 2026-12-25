/**
 * Vạn Hồn Lục, the Record of Ten Thousand Souls. One foe or one blade at a time stands on the pond to be looked at in peace.
 * A foe can also be asked to show what it does. Then it fights as it always does, only that nothing it does can hurt the ronin,
 * who shows how to get out of the way and never strikes back.
 */
import { setBladePhase } from './blade';
import { GATE, PLAYER, RECORD, TICK } from './config';
import { raise } from './enemies';
import { animDone, defeat, isAlive, setAnim } from './enemies/common';
import { floatDragon } from './enemies/dragon';
import { standGiant, sweepsBy } from './enemies/giant';
import { updateFangs } from './enemies/fangs';
import { hover } from './enemies/wisp';
import { Math } from './exact';
import { covers } from './hazards';
import { length, turnTowards } from './math';
import { isLoose, releaseSouls } from './orbs';
import type { EnemyKind, Exhibit, PlayerInput, TelegraphState } from './types';
import { findEnemy, type Blade, type Enemy, type World } from './world';

/** Where the ronin stands while a foe holds still, as a measure of its size: on its right, as far away as it is wide. */
const BESIDE = { aside: 1.55, girth: 1.3, behind: 0.15, facing: 0.35 };
/** Where the two begin when it is to show what it can do. */
const FACED = { foe: -2.2, ronin: 3.4 };
/** A gate stays at the rim, and the giant in the pond behind it. */
const BEFORE_GATE = { still: { x: -2.6, z: -6.6 }, acting: { x: 0.4, z: -2.4 } };
const BEFORE_GIANT = { still: { x: -1.7, z: -4.6 }, acting: { x: 0, z: -1.5 } };
/** Grip of the blade that is shown, how it leans, and radians per second at which it turns. */
const HELD = { y: 0.86, lean: 0.1, turns: 0.55 };

/** He gets out of the way this many seconds before a blow falls, and tears himself free after this many. */
const REACTS = 0.2;
const ENDURES = 1.15;
/** He goes back to his place from this far away, until he is this close to it. */
const STRAYS = { from: 0.9, to: 0.25 };
/** A shockwave this far away is dashed through. */
const NEAR_RING = 1.5;
/** A boss shows its second half after this many seconds. */
const HALFWAY = 11;
/** Most of those it has called to its side. */
const COMPANY = 6;
/** What a toad came for: so many souls, this often. */
const BAIT = { souls: 3, every: 4.5 };

const input: PlayerInput = { moveX: 0, moveZ: 0, slash: false, dash: false, dashHeld: false, volley: false, volleyHeld: false, myriad: false, wheel: false, formation: false, cycleTarget: false, toggleAuto: false };

const exhibited = (w: World): Enemy | undefined => w.state.enemies.find(({ bornOf, kind }) => bornOf === 0 && kind === shownKind(w));
const shownKind = ({ state: { gallery } }: World): EnemyKind | null => (gallery.exhibit?.sort === 'foe' ? gallery.exhibit.kind : null);

/** Sends him to a place at once. */
function put(w: World, x: number, z: number, facing: number): void {
  const { player } = w.state;
  Object.assign(player, { x, z, px: x, pz: z, facing });
}

/** Puts the exhibit in its place. The field has been cleared, and he has no blades. */
export function hang(w: World, exhibit: Exhibit, acting: boolean): void {
  const { gallery } = w.state;
  gallery.exhibit = exhibit;
  gallery.acting = acting && exhibit.sort === 'foe';
  if (exhibit.sort === 'blade') {
    put(w, -BESIDE.aside, -BESIDE.behind, BESIDE.facing);
    return;
  }
  const { kind } = exhibit;
  if (kind === 'gate') {
    const { x, z } = gallery.acting ? BEFORE_GATE.acting : BEFORE_GATE.still;
    put(w, x, z, Math.PI);
    raise(w, kind, 0, -GATE.distance).facing = 0;
    return;
  }
  if (kind === 'giant') {
    const { x, z } = gallery.acting ? BEFORE_GIANT.acting : BEFORE_GIANT.still;
    put(w, x, z, Math.PI);
    raise(w, kind, 0, 0);
    return;
  }
  if (gallery.acting) {
    put(w, 0, FACED.ronin, Math.PI);
    raise(w, kind, 0, FACED.foe);
    return;
  }
  put(w, 0, 6, 0);
  const foe = raise(w, kind, 0, 0);
  foe.facing = 0;
  put(w, -(BESIDE.aside + BESIDE.girth * foe.radius), -BESIDE.behind, BESIDE.facing);
}

/** The blade stands on the air, point up, and turns. */
export function presentBlade(blade: Blade): void {
  if (blade.phase !== 'hold') setBladePhase(blade, 'hold');
  blade.x = blade.z = 0;
  blade.y = HELD.y + 0.05 * Math.sin(blade.phaseTime * 1.1);
  const size = Math.sqrt(1 + HELD.lean * HELD.lean);
  blade.dx = HELD.lean / size;
  blade.dy = 1 / size;
  blade.dz = 0;
  blade.roll += HELD.turns * TICK;
}

/** It rises, and then only breathes. */
export function holdStill(w: World): void {
  const foe = exhibited(w);
  if (!foe) return;
  const { kind } = foe;
  if (kind === 'mada') {
    // Standing still she is under water. She shows herself as whoever she has by the legs sees her.
    if (foe.anim === 'spawn' ? animDone(foe) : animDone(foe) && foe.attack === 'drag') {
      foe.attack = 'drag';
      setAnim(foe, 'attack', RECORD.lingers);
    }
  } else if (foe.anim === 'spawn' && animDone(foe)) setAnim(foe, 'idle');
  if (kind === 'wisp') hover(w, foe);
  else if (kind === 'dragon') floatDragon(w, foe);
  else if (kind === 'giant') standGiant(w, foe);
  else if (kind === 'rival') updateFangs(w);
}

/** What he does about it: he stays in his place, and leaves it only when he has to. */
export function giveGround(w: World): PlayerInput {
  const { player, telegraphs, shockwaves } = w.state;
  input.moveX = input.moveZ = 0;
  input.dash = false;
  const ready = player.dashCooldownLeft === 0 && player.action !== 'dash';
  if (player.heldBy !== 0) {
    const captor = findEnemy(w, player.heldBy);
    if (captor && captor.animTime > ENDURES && ready) flee(player.x - captor.x, player.z - captor.z);
    return input;
  }
  const grasping = shownKind(w) === 'mada';
  for (const warning of telegraphs) {
    // Without somebody to hold on to, a water ghost has nothing to show.
    if (!ready || grasping || secondsLeft(w, warning) > REACTS || !covers(w, warning)) continue;
    const dx = player.x - warning.x;
    const dz = player.z - warning.z;
    if (warning.shape === 'circle') flee(dx, dz);
    else {
      // Out to the side on which he stands already.
      const side = dx * Math.cos(warning.facing) - dz * Math.sin(warning.facing) < 0 ? -1 : 1;
      flee(Math.cos(warning.facing) * side, -Math.sin(warning.facing) * side);
    }
    return input;
  }
  for (const { x, z, radius, hostile } of shockwaves) {
    const distance = length(player.x - x, player.z - z);
    if (!hostile || !ready || distance < radius || distance - radius > NEAR_RING) continue;
    flee(x - player.x, z - player.z);
    return input;
  }
  goHome(w);
  return input;
}

/** Until it is no longer safe where he stands. The arm of a giant takes its time to come round. */
function secondsLeft(w: World, { duration, ownerId, time }: TelegraphState): number {
  const owner = findEnemy(w, ownerId);
  return duration - time + (owner?.attack === 'sweep' ? sweepsBy(w, owner) : 0);
}

function flee(dirX: number, dirZ: number): void {
  const size = length(dirX, dirZ);
  input.moveX = size > 0 ? dirX / size : 1;
  input.moveZ = size > 0 ? dirZ / size : 0;
  input.dash = true;
}

function goHome(w: World): void {
  const { player } = w.state;
  const kind = shownKind(w);
  const home = kind === 'gate' ? BEFORE_GATE.acting : kind === 'giant' ? BEFORE_GIANT.acting : { x: 0, z: FACED.ronin };
  const dx = home.x - player.x;
  const dz = home.z - player.z;
  const distance = length(dx, dz);
  if (distance < (player.action === 'run' ? STRAYS.to : STRAYS.from)) return;
  input.moveX = dx / distance;
  input.moveZ = dz / distance;
}

/** After both have moved: he looks at it, and the show goes on. */
export function direct(w: World): void {
  const { boss, enemies, orbs, player, time } = w.state;
  const foe = exhibited(w);
  if (!foe || !isAlive(foe)) return;
  if (player.action === 'idle') player.facing = turnTowards(player.facing, Math.atan2(foe.x - player.x, foe.z - player.z), 0.15, 6 * TICK);
  if (boss && boss.phase === 1 && time > HALFWAY) foe.hp = Math.min(foe.hp, Math.floor(foe.maxHp * 0.48));
  const company = enemies.filter((enemy) => enemy !== foe && isAlive(enemy) && enemy.anim !== 'spawn');
  if (company.length > COMPANY) defeat(w, company[0]);
  if (foe.kind === 'toad' && time % BAIT.every < TICK && !orbs.some(isLoose)) {
    const aside = PLAYER.radius + 2.6;
    releaseSouls(w, player.x - aside, 0.9, player.z - 1.5, BAIT.souls);
  }
}
