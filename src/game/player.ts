/** The ronin: running, dashing, and the katana. */
import { exposure } from './schoolCombat';
import { combatPool } from './combatPool';
import { constrain } from './arena';
import { isWatched } from './army';
import { isBonded } from './bonds';
import { blowOf, callingOf, landsAt } from './callings';
import type { Arc, Passage } from './callings/calling';
import { strikeEnemy } from './combat';
import { DIPPER, GIFTS, ICE, PLAYER, TICK, WIND } from './config';
import { isAlive, isAloft, isHeavy, isHittable } from './enemies/common';
import { isBarred } from './enemies/gate';
import { captorOf, holdFast, tearFree } from './enemies/mada';
import { Math } from './exact';
import { changeFormation, swiftness } from './formation';
import { formOf, strideIn, toss, within } from './forms';
import { lampInReach } from './ferry';
import { stalkInReach } from './grove';
import { bringHome, tendSword } from './iaido';
import { coldPace, isOnIce } from './ice';
import { BUFFER, GRACE, carryCombo, dashWindow, canStartSlash } from './actionTimeline';
import { approach, clamp, countDown, EPSILON, length, lerp, share, smoothstep, turnBetween, turnTowards } from './math';
import { keepsGuard, tryGuard, watchBlades } from './parry';
import { refreshMultipliers } from './progression';
import { isRiding, ride, stepOn } from './ride';
import { isStill } from './still';
import { sweepPlace } from './sweep';
import { callDown, callLightning } from './thunder';
import { comingFire, turnBolts } from './turning';
import type { PlayerInput } from './types';
import { setAction } from './vitals';
import { denInReach } from './maze';
import { silkPace, webInReach } from './webs';
import { dashIn, paceIn, whirlInReach } from './wind';
import { emit, findEnemy, type Enemy, type Player, type World } from './world';

/** A key pressed this much too early still counts. */

/** The combo goes on if the next slash starts within this pause. */
const COMBO_PAUSE = 0.55;
/** Share of the running speed left during each action. */
const PACE = { idle: 1, run: 1, sheathe: 1, dash: 1, ride: 1, issen: 0.6, moon: 0, myriad: 0, slash: 0.5, guard: 0.3, parry: 0.3, bear: 0.15, cast: 0.5, point: 0.6, recall: 1, hurt: 0.5, dead: 0, thunder: 0, ward: 0.6, ward_out: 0, quake: 0, chain_thrust: 0, chain_push: 0, chain_whirl: 0, star: 0, inscribe: 0.65, grand: 0, unseal: 0 } as const;
const TURN = { run: share(17), slash: share(32), maxRun: 0.3, maxSlash: 0.6 };
/** Standing still, he steps into a slash until this close. */
const STEP_IN = { gap: 1, speed: 1.8 };
const PUSH_DECAY = share(10);
const SLIDE = share(10 * ICE.slides);
/** He would rather cut anybody within reach than shut doors. */
const BARRED = 5;
/** Speed left at the end of a dash, as a share of the start. */
const DASH_FADE = 0.35;

/** Runs for one tick while the run is on. */
export function updatePlayer(w: World, input: PlayerInput): void {
  const { player } = w.state;
  const { school, tick } = w.state;
  const combo = player.comboLeft;
  coolDown(player);
  if (school && combo > 0 && player.comboLeft === 0) school.graceUntil = tick + GRACE - 1;
  if (input.toggleAuto) toggleAuto(w);
  if (input.formation && callingOf(w).blades) changeFormation(w);
  if (input.dash) {
    player.dashBuffer = BUFFER;
    w.bufferedAim = input.preciseDash || school ? combatPool(w).aim : w.dashAim;
    if (w.bufferedAim) {
      const size = length(input.moveX, input.moveZ);
      w.bufferedAim.moving = wantsToMove(input);
      w.bufferedAim.x = w.bufferedAim.moving ? input.moveX / size : Math.sin(player.facing);
      w.bufferedAim.z = w.bufferedAim.moving ? input.moveZ / size : Math.cos(player.facing);
    }
  }
  if (input.slash && !player.slashHeld && !tryGuard(w)) player.slashBuffer = BUFFER;
  player.slashHeld = input.slash;
  if (input.volley) player.volleyBuffer = BUFFER;
  player.volleyHeld = input.volleyHeld;
  if (input.wheel) player.wheelBuffer = BUFFER;
  if (input.thrust) player.thrustBuffer = BUFFER;
  const { q, e, r, f } = callingOf(w).keys;
  r.heed?.(w, input);
  if (dashWindow(w) === 'execute') startDash(w, input);
  f.heed?.(w, input);
  q.heed?.(w, input);
  e.heed?.(w, input);
  progress(w, input);
  turn(w, input);
  move(w, input);
  watchBlades(w);
}

/** The fallen ronin only slides to a stop. */
export function restInPeace(w: World): void {
  const { player } = w.state;
  player.vx = approach(player.vx, 0, PLAYER.accel * TICK);
  player.vz = approach(player.vz, 0, PLAYER.accel * TICK);
  shift(w);
}

function coolDown(player: Player): void {
  player.dashCooldownLeft = countDown(player.dashCooldownLeft);
  player.invulnLeft = countDown(player.invulnLeft);
  player.dodgeLeft = countDown(player.dodgeLeft);
  player.slashBuffer = countDown(player.slashBuffer);
  player.restless = countDown(player.restless);
  player.dashBuffer = countDown(player.dashBuffer);
  player.volleyBuffer = countDown(player.volleyBuffer);
  player.wheelBuffer = countDown(player.wheelBuffer);
  player.thrustBuffer = countDown(player.thrustBuffer);
  player.moonLeft = countDown(player.moonLeft);
  player.comboLeft = countDown(player.comboLeft);
}

function toggleAuto(w: World): void {
  const { player } = w.state;
  player.autoSlash = !player.autoSlash;
  refreshMultipliers(w);
  emit(w, { type: 'autoSlash', enabled: player.autoSlash });
}

const wantsToMove = (input: PlayerInput) => length(input.moveX, input.moveZ) > 0.1;

// --- Actions --------------------------------------------------------------------------

function startDash(w: World, input: PlayerInput): void {
  const { player } = w.state;
  const size = length(input.moveX, input.moveZ);
  const moving = w.bufferedAim?.moving ?? wantsToMove(input);
  player.dashX = w.bufferedAim?.x ?? (moving ? input.moveX / size : Math.sin(player.facing));
  player.dashZ = w.bufferedAim?.z ?? (moving ? input.moveZ / size : Math.cos(player.facing));
  carryCombo(w);
  player.dashBuffer = 0;
  player.dashCooldownLeft = player.dashCooldown;
  player.dashStruck.length = 0;
  player.dodgeLeft = PLAYER.dashInvuln;
  player.invulnLeft = Math.max(player.invulnLeft, PLAYER.dashInvuln);
  player.pushX = 0;
  player.pushZ = 0;
  // On a page of the record he does not strike.
  const cuts = w.state.phase === 'playing' && !!callingOf(w).keys.f.dash?.(w, player.dashX, player.dashZ, moving);
  tearFree(w);
  if (cuts) return;
  setAction(player, 'dash', PLAYER.dashDuration);
  const { x, z, dashX, dashZ } = player;
  emit(w, { type: 'dash', x, z, dirX: dashX, dirZ: dashZ, duration: PLAYER.dashDuration });
}

function progress(w: World, input: PlayerInput): void {
  const { player } = w.state;
  if (player.action === 'slash' && !player.slashLanded && player.actionTime >= landsAt(w) - EPSILON) landSlash(w);
  if (player.action === 'slash' && player.slashLanded && player.actionTime < landsAt(w) + DIPPER.sweep) deflect(w);
  strike(w);
  if (player.actionDuration > 0 && player.actionTime >= player.actionDuration - EPSILON) finishAction(w, input);
  if (!canStartSlash(player.action)) return;
  if (w.state.phase === 'playing' && (trySlash(w, input) || (callingOf(w).drawn && tendSword(w, wantsToMove(input))))) return;
  const stance = wantsToMove(input) && player.heldBy === 0 ? 'run' : 'idle';
  if (player.action !== stance) setAction(player, stance);
}

/** The blows of his skills. */
function strike(w: World): void {
  const { q, e, r, f } = callingOf(w).keys;
  f.strike?.(w);
  q.strike?.(w);
  e.strike?.(w);
  r.strike?.(w);
}

function finishAction(w: World, input: PlayerInput): void {
  const { player } = w.state;
  // Riding ends by itself, see ride().
  if (isRiding(player) || (player.action === 'guard' && keepsGuard(w)) || (player.action === 'dash' && input.dashHeld && stepOn(w))) return;
  if (player.action === 'slash') player.comboLeft = COMBO_PAUSE;
  if (player.action === 'sheathe') bringHome(w);
  if (player.action === 'dash') {
    const { school, tick } = w.state;
    if (school) school.followUntil = tick + (school.skills.includes('pursuit') ? 12 : 6);
    // Leaves the dash at running speed instead of sliding on.
    const { speed } = callingOf(w);
    player.vx = player.dashX * speed;
    player.vz = player.dashZ * speed;
    // Except on ice.
    if (isOnIce(w.state, player.x, player.z)) {
      player.pushX += player.dashX * ICE.glides;
      player.pushZ += player.dashZ * ICE.glides;
    }
  }
  setAction(player, 'idle');
}

// --- Katana ------------------------------------------------------------------------------

/** The enemy whose edge is closest, with a slight preference for the ones he already faces. */
function closestFoe(w: World, reach: number): Enemy | null {
  const { player, enemies } = w.state;
  let best: Enemy | null = null;
  let bestScore = Infinity;
  for (const enemy of enemies) {
    if (!isHittable(enemy)) continue;
    const dx = enemy.x - player.x;
    const dz = enemy.z - player.z;
    const gap = length(dx, dz) - enemy.radius;
    if (gap > reach) continue;
    const bias = w.state.school && enemy.id === w.state.lockId ? (w.volley.manualLock ? 1.25 : .45) : 0;
    const score = gap - bias + 0.3 * Math.abs(turnBetween(player.facing, Math.atan2(dx, dz))) + (isBarred(enemy) ? BARRED : 0);
    if (score >= bestScore) continue;
    best = enemy;
    bestScore = score;
  }
  return best;
}

function trySlash(w: World, input: PlayerInput): boolean {
  const { player } = w.state;
  const { blows, drawn } = callingOf(w);
  const { reach } = blows[0];
  const burst = !player.autoSlash;
  const asked = player.slashBuffer > 0;
  if (burst && !input.slash && !asked) return false;
  // Under the eyes of the dead his hand does not go off by itself.
  if (!burst && !asked && isWatched(w)) return false;
  // Whoever strikes at the right moment means the fire. With the sword at home he does so by himself.
  const fire = asked || (!burst && player.home) ? comingFire(w) : null;
  const foe = fire ? null : closestFoe(w, player.home && drawn ? drawn.reach : reach);
  if (!foe && !fire && !burst && !asked) return false;

  const { school, tick } = w.state;
  const late = school && asked && tick <= school.graceUntil;
  player.combo = (player.comboLeft > 0 || late) && !player.home ? player.nextCombo : 0;
  if (school) {
    school.branch = asked && !fire && !player.home && !player.heldBy && tick <= school.followUntil;
    if (school.branch) player.combo = 2;
    school.graceUntil = school.followUntil = -1;
  }
  player.nextCombo = ((player.combo + 1) % 3) as 0 | 1 | 2;
  player.slashLanded = false;
  player.slashBuffer = 0;
  player.slashTarget = foe ? foe.id : 0;
  // A slash that is meant for nobody may be meant for one of the foxes, a lantern of the ferry, a web, a whirl of leaves, or the bamboo beside him.
  const way = wantsToMove(input) ? Math.atan2(input.moveX, input.moveZ) : player.facing;
  const mark = foe ?? fire ?? denInReach(w) ?? lampInReach(w, reach) ?? webInReach(w, reach, way) ?? whirlInReach(w, reach, way) ?? stalkInReach(w, reach, way);
  if (mark) player.slashFacing = Math.atan2(mark.x - player.x, mark.z - player.z);
  else player.slashFacing = way;
  // Fire has to come to him, and with somebody holding his legs he cannot step.
  player.form = player.combo === 2 && !fire && player.heldBy === 0 ? formOf(input, player.slashFacing) : 'fall';
  if (school?.branch && school.augment !== 'plain') {
    player.form = school.augment === 'cyclone' ? 'whirl' : 'thrust';
  }
  player.drawn = player.home;
  const { range, halfAngle, lasts } = blowOf(w);
  const duration = lasts / player.attackSpeed;
  if (w.state.school) w.state.school.snapshot = player.damageMul;
  setAction(player, 'slash', duration);
  emit(w, {
    type: 'slash',
    x: player.x,
    z: player.z,
    facing: player.slashFacing,
    combo: player.combo,
    form: player.form,
    range,
    halfAngle,
    duration,
    burst,
    drawn: player.drawn,
  });
  return true;
}

/** The first one in the way of such a blow, and everybody so many metres round him. Those who stand behind him do not feel it. */
function firstOf(w: World, arc: Arc, bursts: number): Enemy[] {
  const { player, enemies } = w.state;
  let first: Enemy | null = null;
  let closest = Infinity;
  for (const enemy of enemies) {
    if (!isHittable(enemy)) continue;
    const dx = enemy.x - player.x;
    const dz = enemy.z - player.z;
    const gap = length(dx, dz) - enemy.radius;
    if (gap >= closest || !within(arc, gap + enemy.radius, turnBetween(player.slashFacing, Math.atan2(dx, dz)), enemy.radius)) continue;
    first = enemy;
    closest = gap;
  }
  if (!first) return [];
  const { x, z } = first;
  const others = bursts > 0 ? enemies.filter((enemy) => enemy !== first && isHittable(enemy) && length(enemy.x - x, enemy.z - z) - enemy.radius <= bursts) : [];
  return [first, ...others];
}

function landSlash(w: World): void {
  const { player, enemies, blessings } = w.state;
  const { strength, crit: openings, ends, meets } = callingOf(w);
  const own = blowOf(w);
  const { push, stagger, poise } = own;
  const { contact } = w.state;
  contact.tick = w.state.tick;
  contact.x = player.x;
  contact.z = player.z;
  contact.facing = player.slashFacing;
  contact.range = own.range;
  contact.halfWidth = own.halfWidth;
  contact.halfAngle = own.halfAngle;
  const opening = openings.chance + GIFTS.thunder.crit * blessings.thunder;
  const { opened, blow } = combatPool(w);
  let accented = false;
  let struck = 0;
  player.slashLanded = true;
  if (w.state.school?.branch) w.state.school.finishers++;
  const met = own.bursts === undefined ? null : firstOf(w, own, own.bursts);
  const at = met?.[0] && { x: met[0].x, z: met[0].z };
  for (const enemy of enemies) {
    if (!isHittable(enemy)) continue;
    const dirX = enemy.x - player.x;
    const dirZ = enemy.z - player.z;
    const distance = length(dirX, dirZ);
    const aside = turnBetween(player.slashFacing, Math.atan2(dirX, dirZ));
    if (met ? !met.includes(enemy) : !within(own, distance, aside, enemy.radius)) continue;
    // In still water he sees every opening.
    const crit = w.rng.chance(opening) || own.sure || isStill(w);
    const stance = w.state.stance === 'Edge' ? 1.25 : w.state.stance === 'Guard' ? .85 : 1;
    const damage = strength * stance * own.damage * (w.state.school?.snapshot ?? player.damageMul) * (crit ? openings.harm : 1);
    const school = w.state.school;
    const side = school && enemy.kind !== 'gate' ? exposure(enemy.facing,dirX,dirZ,distance) : 0;
    if (school && side) school.flanks++;
    blow.technique = !accented && school ?
      (side===2 ? 'backstab' : side===1 ? 'flank' : school.branch ? 'finisher' : undefined) : undefined;
    if (blow.technique) accented = true;
    blow.damage = damage * (side===2 ? 1.35 : side===1 ? 1.15 : 1);
    blow.dirX = dirX;
    blow.dirZ = dirZ;
    blow.push = side===2 ? push*1.45 : push;
    blow.stagger = side===2 ? Math.max(stagger,.42) : stagger;
    blow.poise = poise + side*5;
    blow.crit = crit;
    if (strikeEnemy(w, enemy, blow)) {
      struck++;
      if (own.lifts) toss(w, enemy);
    }
    if (crit) opened.push(enemy);
  }
  const sheet = w.state.school;
  if (struck && sheet?.branch && sheet.skills.includes('flow')) {
    player.dashCooldownLeft = Math.max(0, player.dashCooldownLeft - .4);
  }
  callLightning(w, opened);
  opened.length = 0;
  meets?.(w, struck, at);
  if (player.combo === 2) ends?.(w, player.slashFacing);
  sweepPlace(w, player.slashFacing, own);
}

function deflect(w: World): void {
  const { player } = w.state;
  const { range, halfAngle } = blowOf(w).turns;
  turnBolts(w, player.slashFacing, range, halfAngle);
}

// --- Turning and moving ----------------------------------------------------------------------

function turn(w: World, input: PlayerInput): void {
  const { player } = w.state;
  switch (player.action) {
    case 'slash': {
      const foe = findEnemy(w, player.slashTarget);
      if (foe && isAlive(foe) && !player.slashLanded) player.slashFacing = Math.atan2(foe.x - player.x, foe.z - player.z);
      player.facing = turnTowards(player.facing, player.slashFacing, TURN.slash, TURN.maxSlash);
      return;
    }
    case 'guard':
    case 'parry':
    case 'thunder':
    case 'ward_out':
    case 'quake':
    case 'chain_thrust':
    case 'chain_push':
    case 'chain_whirl':
    case 'star':
    case 'inscribe':
    case 'grand':
    case 'unseal':
      player.facing = turnTowards(player.facing, player.slashFacing, TURN.slash, TURN.maxSlash);
      return;
    case 'dash':
    case 'issen':
      face(player, player.dashX, player.dashZ);
      return;
    case 'moon':
      if (player.hung) player.facing = turnTowards(player.facing, player.hung.facing, TURN.slash, TURN.maxSlash);
      return;
    case 'cast': {
      const target = findEnemy(w, w.state.lockId);
      if (target) face(player, target.x - player.x, target.z - player.z);
      return;
    }
    case 'point': {
      const marked = findEnemy(w, w.volley.lookId);
      if (marked) face(player, marked.x - player.x, marked.z - player.z);
      else if (wantsToMove(input)) face(player, input.moveX, input.moveZ);
      return;
    }
    case 'ride':
      face(player, player.vx, player.vz);
      return;
    case 'hurt':
    case 'myriad':
      return;
    default:
      if (wantsToMove(input)) face(player, input.moveX, input.moveZ);
  }
}

function face(player: Player, dirX: number, dirZ: number): void {
  player.facing = turnTowards(player.facing, Math.atan2(dirX, dirZ), TURN.run, TURN.maxRun);
}

function move(w: World, input: PlayerInput): void {
  const { player } = w.state;
  if (player.action === 'dash') {
    const t = clamp(player.actionTime / player.actionDuration, 0, 1);
    const speed = PLAYER.dashSpeed * lerp(1, DASH_FADE, smoothstep((t - 0.6) / 0.4)) * dashIn(w.state, player.dashX, player.dashZ);
    player.vx = player.dashX * speed;
    player.vz = player.dashZ * speed;
    if (w.state.blessings.gale > 0) cutThrough(w);
  } else if (isRiding(player)) {
    ride(w, input);
    giveWay(w);
  } else {
    const passage = carry(w);
    const captor = passage === null ? captorOf(w) : null;
    if (captor) holdFast(w, captor);
    else {
      if (passage === null) steer(w, player, input);
      if (passage === null || passage === 'round') giveWay(w);
      if (passage === 'cuts' && w.state.blessings.gale > 0) cutThrough(w);
    }
  }
  shift(w);
  arrive(w);
}

/** The skill that takes him along on this tick, if one does. */
function carry(w: World): Passage | null {
  const { q, e, r, f } = callingOf(w).keys;
  return f.carry?.(w) ?? q.carry?.(w) ?? e.carry?.(w) ?? r.carry?.(w) ?? null;
}

function arrive(w: World): void {
  const { q, e, r, f } = callingOf(w).keys;
  q.arrive?.(w);
  e.arrive?.(w);
  r.arrive?.(w);
  f.arrive?.(w);
}

/** With the gift of the wind, a dash is a cut as well. Each enemy in its way feels it once. */
function cutThrough(w: World): void {
  const { player, enemies, blessings } = w.state;
  const { dashStruck, dashX, dashZ } = player;
  const { damage, reach, push, stagger, poise } = GIFTS.gale;
  const untouched = dashStruck.length === 0;
  let first: Enemy | null = null;
  for (const enemy of enemies) {
    const dx = enemy.x - player.x;
    const dz = enemy.z - player.z;
    if (length(dx, dz) - enemy.radius > reach || dashStruck.includes(enemy.id)) continue;
    // Thrown aside rather than along, so they do not end up in front of him again.
    const aside = dx * dashZ - dz * dashX < 0 ? -1 : 1;
    const dirX = dashX * 0.4 + dashZ * aside;
    const dirZ = dashZ * 0.4 - dashX * aside;
    const struck = strikeEnemy(w, enemy, { damage: damage * blessings.gale * player.damageMul, dirX, dirZ, push, stagger, poise, crit: false, source: 'gale' });
    if (!struck) continue;
    dashStruck.push(enemy.id);
    first ??= enemy;
  }
  if (first && untouched && isBonded(blessings, 'storm')) callDown(w, first);
}

/** Accelerates towards the wanted velocity by the shortest way, so changes of direction feel immediate. */
function steer(w: World, player: Player, input: PlayerInput): void {
  const stride = strideIn(w);
  if (stride !== 0) {
    player.vx = Math.sin(player.slashFacing) * stride;
    player.vz = Math.cos(player.slashFacing) * stride;
    return;
  }
  let goalX = 0;
  let goalZ = 0;
  if (wantsToMove(input)) {
    const speed = callingOf(w).speed * PACE[player.action] * swiftness(w) * silkPace(w) * coldPace(w) * paceIn(w.state, input.moveX, input.moveZ);
    goalX = input.moveX * speed;
    goalZ = input.moveZ * speed;
  } else if (player.action === 'slash' && !player.slashLanded && !callingOf(w).far) {
    const foe = findEnemy(w, player.slashTarget);
    if (foe && length(foe.x - player.x, foe.z - player.z) - foe.radius > STEP_IN.gap) {
      goalX = Math.sin(player.slashFacing) * STEP_IN.speed;
      goalZ = Math.cos(player.slashFacing) * STEP_IN.speed;
    }
  }
  const dx = goalX - player.vx;
  const dz = goalZ - player.vz;
  const change = length(dx, dz);
  const step = PLAYER.accel * TICK;
  const part = change > step ? step / change : 1;
  player.vx += dx * part;
  player.vz += dz * part;
}

/** Brutes and bosses do not budge: he slides round them. */
function giveWay(w: World): void {
  const { player, enemies } = w.state;
  for (const enemy of enemies) {
    if (!isHeavy(enemy) || !isAlive(enemy) || isAloft(enemy)) continue;
    const dx = player.x - enemy.x;
    const dz = player.z - enemy.z;
    const distance = length(dx, dz);
    const overlap = enemy.radius * 0.9 + PLAYER.radius - distance;
    if (overlap <= 0) continue;
    const nx = distance > 0 ? dx / distance : 0;
    const nz = distance > 0 ? dz / distance : 1;
    player.x += nx * overlap * 0.3;
    player.z += nz * overlap * 0.3;
  }
}

function shift(w: World): void {
  const { player, wind } = w.state;
  const slows = isOnIce(w.state, player.x, player.z) ? SLIDE : PUSH_DECAY;
  const carried = WIND.carries * wind.force;
  player.x += (player.vx + player.pushX + Math.sin(wind.heading) * carried) * TICK;
  player.z += (player.vz + player.pushZ + Math.cos(wind.heading) * carried) * TICK;
  player.pushX -= player.pushX * slows;
  player.pushZ -= player.pushZ * slows;
  constrain(player, PLAYER.radius);
}
