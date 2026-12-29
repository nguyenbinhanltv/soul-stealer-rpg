/** The flying blades: leave their formation or break from the wheel, strike, wait, and cleave their way home. */
import { canLink, carryCombo } from './actionTimeline';
import { finishMerge } from './arsenal';
import { distanceToPath, isHome, pointAt, setBladePhase, settleRoll, springTo } from './blade';
import { damageOf, strikeAround, strikeEnemy } from './combat';
import { ARENA, BELL, BLADES, GEESE, PEACOCK, POINT, TICK, TIER_DAMAGE, TIER_SCALE, VOLLEY } from './config';
import { isAlive, isHittable } from './enemies/common';
import { dredge } from './enemies/mada';
import { Math } from './exact';
import { followFan, updateFan } from './fan';
import { comeToRest, fly, flyHome, glide, linger, startFlight, startGlide, startReturn } from './flight';
import { sendShockwave } from './hazards';
import { isFlashing } from './issen';
import { assignPrey, nearestEnemy, preyFor } from './lock';
import { clamp, countDown, length, share, TAU } from './math';
import { denAhead } from './maze';
import { flockPose, placeIn, ringAngle, wingOf, type Bearer, type SlotPose } from './places';
import { powerOf } from './progression';
import { letLoose } from './relics';
import { carry, dart, watchRide } from './ride';
import { isThrusting } from './thrust';
import type { BladeArchetype, FormationId } from './types';
import { setAction } from './vitals';
import { hangIn, isScreened } from './webs';
import { driveWheel, formWheel, mayRelease, pickPrey, ride, spinWheel } from './wheel';
import { emit, findEnemy, type Blade, type Enemy, type World } from './world';

const CAST_TIME = 0.45;
/** Without a target the blades fly this far ahead. */
const BLIND_RANGE = 8;
/** A blade whose target dies looks for another one this close to where it was going. */
const RETARGET_RANGE = 5;
/** Metres per tick its aim may glide, which keeps the path smooth. */
const AIM_GLIDE = 0.25;
/** Blades start for home one after another. */
const RECALL_STAGGER = 0.045;
/** A target further than this to the side of the straight way home decides which side a blade takes. */
const OFF_LINE = 0.8;
/** Rest in the fan before a returned blade may merge. */
const SETTLE_TIME = 0.45;
const RING_SPEED = 13;

const AIM = { height: 2.05, spacing: 0.36, forward: 0.15, frequency: 21, damping: 0.85, turn: share(17) };
/** Where a blade stands once he has pointed it at somebody. */
const SPREAD = { out: 0.95, beside: 0.42, height: 1.95 } as const;
/** The bell opens upwards before its blades burst from it; the geese draw back like a bow. */
const DRAWN = { raise: 0.75, back: 0.5 };
/** Ringing throws the blades of the bell outwards at this speed. */
const SWELL = 13;
const PUSH = { slash: 3.5, pierce: 3, crush: 6 } as const;
/** Whoever stands right under a breaker is nailed to the spot, and still there when it comes home. */
const NAILED = { within: 0.6, push: 3.5 } as const;
/** Metres between the lines or landing spots of blades of the same kind. */
const SPACING = { slash: 0, pierce: 0.5, crush: 0.9 } as const;
/** How much a landing crush blade shakes a boss: a base, more per tier, and less on the way home. */
const POISE = { base: 26, perTier: 7, recall: 0.4 };

const poiseOf = (blade: Blade) => (blade.archetype === 'crush' ? POISE.base + POISE.perTier * blade.tier : 0);

export function updateBlades(w: World): void {
  watchRide(w);
  updateFan(w);
  ringOut(w);
  advanceVolley(w);
  spinWheel(w);
  for (const blade of w.state.blades) {
    switch (blade.phase) {
      case 'orbit':
        followFan(w, blade);
        break;
      case 'wheel':
        goRound(w, blade);
        break;
      case 'aim':
        takeAim(w, blade);
        break;
      case 'flight':
        travel(w, blade);
        break;
      case 'hold':
        linger(blade);
        break;
      case 'recall':
        comeBack(w, blade);
        break;
      case 'ride':
        carry(w, blade);
        break;
      case 'dart':
        dart(w, blade);
        break;
      case 'snared':
        hangIn(w, blade);
        break;
    }
  }
}

// --- The volley as a whole ----------------------------------------------------------

function countIn(w: World, phase: Blade['phase']): number {
  let count = 0;
  for (const blade of w.state.blades) if (blade.phase === phase) count++;
  return count;
}

function advanceVolley(w: World): void {
  const { volley, player } = w.state;
  const plan = w.volley;
  const pressed = player.volleyBuffer > 0;
  const wheelPressed = player.wheelBuffer > 0;
  if (plan.called) heed(w);
  switch (volley.phase) {
    case 'ready':
      if (w.state.school && !canLink(player)) break;
      if (player.action === 'dash' || player.action === 'myriad' || isFlashing(player) || isThrusting(player)) break;
      if (wheelPressed && w.state.wheel.ready) raiseWheel(w);
      else if (pressed) launch(w);
      break;
    case 'wheel':
      if (driveWheel(w) || ((pressed || wheelPressed) && mayRelease(w))) unleash(w);
      break;
    case 'pointing':
      point(w);
      break;
    case 'flying':
      plan.age += TICK;
      if (plan.holds && holdOn(w)) break;
      if (pressed) {
        plan.recallWanted = true;
        player.volleyBuffer = 0;
      }
      // An early recall waits until every blade has struck, so a double tap never wastes a volley.
      if ((plan.recallWanted || plan.age >= VOLLEY.autoRecall) && countIn(w, 'wheel') + countIn(w, 'aim') + countIn(w, 'flight') === 0) recall(w);
      break;
    case 'recalling':
      if (countIn(w, 'recall') === 0) finishRecall(w);
      break;
    case 'cooldown':
      volley.cooldownLeft = countDown(volley.cooldownLeft);
      if (volley.cooldownLeft === 0) volley.phase = 'ready';
      break;
  }
}

/** Seconds from one blade leaving to the next. */
const GAP = { peacock: VOLLEY.stagger, bell: BELL.gap, geese: 0 } as const;

/** Nguyệt Kiếm: a crescent calls them. They set out at no cost, or come home if they are out already. */
function heed(w: World): void {
  const { volley } = w.state;
  w.volley.called = false;
  if (volley.phase === 'flying') w.volley.age = VOLLEY.autoRecall;
  else if (volley.phase !== 'wheel' && volley.phase !== 'pointing' && volley.phase !== 'recalling') launch(w, true);
}

/** `free`: nobody has thrown them, so his hands stay on the sword, and they are ready again as soon as they are back. */
function launch(w: World, free = false): void {
  const { player, formation } = w.state;
  const { id } = formation;
  finishMerge(w);
  // One that he has leapt off is still on its way.
  const blades = w.state.blades.filter(isHome);
  if (blades.length === 0) return;
  player.volleyBuffer = 0;
  const target = findEnemy(w, w.state.lockId) ?? nearestEnemy(w, player.x, player.z, VOLLEY.lockRange);
  const side = w.rng.sign();
  if (id === 'bell') {
    assignPrey(w, blades, player.x, player.z, (blade) => ringAngle(formation.turn, blade.slot, w.state.blades.length));
    spreadHunters(w, blades, side);
  }
  for (const blade of blades) {
    setBladePhase(blade, 'aim');
    blade.delay = VOLLEY.aimTime + GAP[id] * blade.slot;
    if (id === 'bell') continue;
    blade.struck.length = 0;
    blade.targetId = target ? target.id : 0;
    if (target) aimAt(blade, target.x, target.z);
    else aimAhead(w, blade);
    if (id === 'peacock') spreadOut(blades, blade, side);
    else blade.side = wingOf(blade.slot, w.state.blades.length) < 0 ? -1 : 1;
  }
  beginVolley(w, id);
  w.volley.free = free;
  w.volley.holds = !free && player.volleyHeld;
  if (!free) {
    carryCombo(w);
    setAction(player, 'cast', CAST_TIME);
  }
  emit(w, { type: 'volleyLaunch', count: blades.length, targetId: target ? target.id : 0 });
}

/** `formation` decides how they fly and what they do on the way out. */
function beginVolley(w: World, formation: FormationId): void {
  w.state.volley.phase = 'flying';
  w.volley.formation = formation;
  w.volley.tally.clear();
  w.volley.spent.length = 0;
  w.volley.age = 0;
  w.volley.recallWanted = false;
  w.volley.free = false;
  w.volley.holds = false;
  w.volley.pointed = false;
  w.volley.marks = 0;
  w.volley.lookId = 0;
}

// --- Kiếm Chỉ ----------------------------------------------------------------------------

/** The key is still down. In time, before the first blade leaves, the volley turns into marks. */
function holdOn(w: World): boolean {
  const { player, volley } = w.state;
  const plan = w.volley;
  plan.holds = player.volleyHeld && player.action === 'cast';
  if (!plan.holds || plan.age < POINT.after) return false;
  plan.holds = false;
  plan.pointed = true;
  plan.markLeft = 0;
  volley.phase = 'pointing';
  setAction(player, 'point');
  return true;
}

/** One mark after another, until he lets go, is torn out of it, or cannot hold them any longer. */
function point(w: World): void {
  const { player } = w.state;
  const plan = w.volley;
  if (!player.volleyHeld || player.action !== 'point' || player.actionTime >= POINT.most) {
    loosen(w);
    return;
  }
  plan.markLeft = countDown(plan.markLeft);
  if (plan.markLeft > 0) return;
  const blade = aiming(w).find(({ markId }) => markId === 0);
  const prey = blade && pick(w, blade);
  if (!prey) return;
  blade.markId = blade.targetId = plan.lookId = prey.id;
  plan.markLeft = POINT.gap;
  emit(w, { type: 'mark', bladeId: blade.id, enemyId: prey.id, order: plan.marks++ });
}

const aiming = (w: World) => w.state.blades.filter(({ phase }) => phase === 'aim');

/** Whom a blade would like, from where he stands and looks. */
function pick(w: World, blade: Blade): Enemy | null {
  const { player } = w.state;
  const taken = new Map<number, number>();
  for (const { markId } of aiming(w)) if (markId !== 0) taken.set(markId, (taken.get(markId) ?? 0) + 1);
  return preyFor(w, blade, player.x, player.z, player.facing, taken);
}

/** They leave in the order of their marks, and those without one follow. */
function loosen(w: World): void {
  const { player, volley } = w.state;
  const plan = w.volley;
  const blades = aiming(w);
  const marked = blades.filter(({ markId }) => markId !== 0);
  volley.phase = 'flying';
  plan.age = 0;
  [...marked, ...blades.filter(({ markId }) => markId === 0)].forEach((blade, i) => {
    if (blade.markId === 0) blade.targetId = pick(w, blade)?.id ?? 0;
    blade.delay = blade.phaseTime + POINT.stagger * i;
  });
  spreadHunters(w, blades, w.rng.sign());
  if (player.action === 'point') setAction(player, 'cast', CAST_TIME);
  emit(w, { type: 'loosed', count: marked.length });
}

/** What the mark of a blade is worth on this enemy. It is spent with the blow. */
function spendMark(w: World, blade: Blade, enemy: Enemy): boolean {
  if (blade.markId !== enemy.id) return false;
  blade.markId = 0;
  emit(w, { type: 'markStruck', bladeId: blade.id, enemyId: enemy.id, x: enemy.x, y: blade.y, z: enemy.z });
  return true;
}

// --- Leaving and coming home -------------------------------------------------------------

/** Fervor burns, and the fan opens into the wheel. */
function raiseWheel(w: World): void {
  const { player, volley } = w.state;
  finishMerge(w);
  player.wheelBuffer = 0;
  volley.phase = 'wheel';
  setAction(player, 'cast', CAST_TIME);
  formWheel(w);
}

/** The wheel breaks up, and what was one blow becomes a hunt. */
function unleash(w: World): void {
  const { player, blades } = w.state;
  const side = w.rng.sign();
  player.volleyBuffer = 0;
  player.wheelBuffer = 0;
  beginVolley(w, 'bell');
  pickPrey(w);
  spreadHunters(
    w,
    blades.filter((blade) => blade.phase === 'wheel'),
    side,
  );
  if (player.action === 'idle' || player.action === 'run') setAction(player, 'cast', CAST_TIME);
}

/** Gives blades of the same kind different lanes and landing spots. */
function spreadOut(blades: readonly Blade[], blade: Blade, firstSide: 1 | -1): void {
  let place = 0;
  let count = 0;
  for (const other of blades) {
    if (other.archetype !== blade.archetype) continue;
    if (other === blade) place = count;
    count++;
  }
  blade.side = place % 2 === 0 ? firstSide : firstSide === 1 ? -1 : 1;
  blade.lane = Math.floor(place / 2);
  blade.aside = SPACING[blade.archetype] * ((count - 1) / 2 - place);
}

/** Blades that hunt for themselves. Alone at its prey, one needs no room beside it. */
function spreadHunters(w: World, hunters: readonly Blade[], side: 1 | -1): void {
  for (const blade of hunters) {
    spreadOut(w.state.blades, blade, side);
    if (!hunters.some((other) => other !== blade && other.targetId === blade.targetId)) blade.aside = 0;
  }
}

/** Blades swing home on the side their target is on, so that they cut it again; the others take turns. */
function pickWayHome(w: World, blade: Blade, taken: { left: number; right: number }): void {
  const target = findEnemy(w, w.state.lockId);
  const aside = target ? (target.x - blade.x) * blade.headZ - (target.z - blade.z) * blade.headX : 0;
  const left = Math.abs(aside) > OFF_LINE ? aside > 0 : taken.left <= taken.right;
  blade.side = left ? 1 : -1;
  blade.lane = Math.min(2, left ? taken.left++ : taken.right++);
}

function recall(w: World): void {
  const { player, volley, blades } = w.state;
  const plan = w.volley;
  const taken = { left: 0, right: 0 };
  let order = 0;
  plan.power = 0;
  for (const blade of blades) {
    if (blade.phase !== 'hold') continue;
    startReturn(blade, player.x, player.z);
    setBladePhase(blade, 'recall');
    pickWayHome(w, blade, taken);
    blade.delay = RECALL_STAGGER * order++;
    blade.struck.length = 0;
    blade.markId = 0;
    plan.power += TIER_DAMAGE[blade.tier];
  }
  plan.returning = order;
  volley.phase = 'recalling';
  // Blades that come back on their own must not break the ronin's stride.
  const free = player.action === 'idle' || player.action === 'run';
  if (free || (plan.recallWanted && player.action !== 'dash' && player.action !== 'ride' && player.action !== 'myriad' && player.action !== 'thrust' && !isFlashing(player))) setAction(player, 'recall', CAST_TIME);
  emit(w, { type: 'recallStart', count: order });
}

function finishRecall(w: World): void {
  const { volley, player } = w.state;
  const { returning, power, free } = w.volley;
  volley.phase = 'cooldown';
  volley.cooldownLeft = free ? 0 : volley.cooldown;
  if (returning < VOLLEY.cleaveMinBlades) return;
  emit(w, { type: 'recallCleave', x: player.x, z: player.z, radius: VOLLEY.cleaveRadius });
  // Grows with the blades that took part, but slower than they do.
  const damage = VOLLEY.cleaveDamage * Math.sqrt(power / returning) * powerOf(w);
  strikeAround(w, player.x, player.z, VOLLEY.cleaveRadius, { damage, push: 6, stagger: 0.25, poise: 0, crit: false, source: 'cleave' });
}

/** Kim Chung has taken a blow: the blade closest to it answers, the whole ring swells, and whoever stands near is thrown back. */
function ringOut(w: World): void {
  const { bell } = w;
  if (!bell) return;
  w.bell = null;
  const { player, blades } = w.state;
  const { dirX, dirZ } = bell;
  let bladeId = 0;
  let closest = -Infinity;
  for (const blade of blades) {
    if (blade.phase !== 'orbit') continue;
    const outX = blade.x - player.x;
    const outZ = blade.z - player.z;
    const size = Math.max(length(outX, outZ), 0.1);
    blade.vx += (outX / size) * SWELL;
    blade.vz += (outZ / size) * SWELL;
    // The blow travels towards him, so it comes from the other side.
    const facing = -(outX * dirX + outZ * dirZ) / size;
    if (facing <= closest) continue;
    closest = facing;
    bladeId = blade.id;
  }
  const { x, z } = player;
  const { reach, damage, push, stagger, poise } = BELL;
  emit(w, { type: 'bellRing', x, z, dirX, dirZ, radius: reach, bladeId });
  strikeAround(w, x, z, reach, { damage: damage * powerOf(w), push, stagger, poise, crit: false, source: 'bell' });
}

// --- One blade ------------------------------------------------------------------------

function aimAt(blade: Blade, x: number, z: number): void {
  blade.aimX = x;
  blade.aimZ = z;
}

function aimAhead(w: World, blade: Blade): void {
  const { player } = w.state;
  const den = denAhead(w);
  if (den) {
    aimAt(blade, den.x, den.z);
    return;
  }
  const x = player.x + Math.sin(player.facing) * BLIND_RANGE;
  const z = player.z + Math.cos(player.facing) * BLIND_RANGE;
  const distance = length(x, z);
  const fit = Math.min(1, (ARENA.radius - 1) / distance);
  aimAt(blade, x * fit, z * fit);
}

/** The living target of a blade; if it has died, the closest one to where the blade was going. */
function targetOf(w: World, blade: Blade): Enemy | null {
  if (blade.targetId === 0) return null;
  const target = findEnemy(w, blade.targetId);
  if (target && isAlive(target)) return target;
  const next = nearestEnemy(w, blade.aimX, blade.aimZ, RETARGET_RANGE);
  blade.targetId = next ? next.id : 0;
  // The mark goes with it. With nobody near, he has to find that blade another.
  if (blade.markId !== 0) blade.markId = blade.targetId;
  return next;
}

const bearer: Bearer = { x: 0, z: 0, yaw: 0, fold: 0, turn: 0 };
const place: SlotPose = { x: 0, y: 0, z: 0, dx: 0, dy: 1, dz: 0 };

/** Where a blade takes aim. (nx, nz) is the direction of the target they share or, once he points, that in which he looks. The bell needs neither. */
function aimingPlace(w: World, { slot }: Blade, nx: number, nz: number): SlotPose {
  const { player, blades, formation, time } = w.state;
  const { x, z } = player;
  const { length: count } = blades;
  switch (w.volley.formation) {
    case 'peacock': {
      // Above the ronin's shoulders. The first blade hangs on the left, like its slot in the fan.
      const aside = wingOf(slot, count) * AIM.spacing;
      place.x = x + nz * aside + nx * AIM.forward;
      place.y = AIM.height + 0.2 - 0.12 * aside * aside;
      place.z = z - nx * aside + nz * AIM.forward;
      return place;
    }
    case 'bell':
      bearer.x = x;
      bearer.z = z;
      bearer.turn = formation.turn;
      return placeIn('bell', bearer, slot, count, time, place, DRAWN.raise);
    case 'geese':
      return flockPose(x, z, nx, nz, slot, count, DRAWN.back, place);
  }
}

/** With its mark, it stands out from him on the side of its foe, next to any others that have the same. */
function pointedPlace(w: World, blade: Blade): SlotPose {
  const { player, blades } = w.state;
  if (blade.markId === 0) return aimingPlace(w, blade, Math.sin(player.facing), Math.cos(player.facing));
  const toX = blade.aimX - player.x;
  const toZ = blade.aimZ - player.z;
  const distance = Math.max(0.5, length(toX, toZ));
  let before = 0;
  let count = 0;
  for (const other of blades) {
    if (other.markId !== blade.markId) continue;
    if (other === blade) before = count;
    count++;
  }
  const aside = (before - (count - 1) / 2) * SPREAD.beside;
  place.x = player.x + (toX * SPREAD.out + toZ * aside) / distance;
  place.y = SPREAD.height;
  place.z = player.z + (toZ * SPREAD.out - toX * aside) / distance;
  return place;
}

/** Turns towards the target until its turn comes. */
function takeAim(w: World, blade: Blade): void {
  const { player } = w.state;
  const { formation, pointed } = w.volley;
  const target = targetOf(w, blade);
  if (target) aimAt(blade, target.x, target.z);
  const from = formation === 'bell' || pointed ? blade : player;
  const toX = blade.aimX - from.x;
  const toZ = blade.aimZ - from.z;
  const distance = Math.max(0.5, length(toX, toZ));
  const nx = toX / distance;
  const nz = toZ / distance;
  const { x, y, z } = pointed ? pointedPlace(w, blade) : aimingPlace(w, blade, nx, nz);
  springTo(blade, x, y, z, AIM.frequency, AIM.damping, player.vx, player.vz);
  // Alone, a crush blade rears up for its lob.
  const lift = isAbreast(w) ? 0 : blade.archetype === 'crush' ? 1.3 : clamp((1.1 - blade.y) / distance, -0.5, 0);
  pointAt(blade, nx, lift, nz, AIM.turn);
  settleRoll(blade);
  if (w.state.volley.phase !== 'pointing' && blade.phaseTime >= blade.delay) letFly(w, blade, nx, nz);
}

/** Geese fly side by side, unless he has given each of them a mark. */
const isAbreast = ({ volley }: World) => volley.formation === 'geese' && !volley.pointed;

/** Rides on the wheel until its turn comes to leave it. */
function goRound(w: World, blade: Blade): void {
  ride(w, blade);
  if (w.state.volley.phase === 'wheel' || blade.phaseTime < blade.delay) return;
  const target = targetOf(w, blade);
  if (target) aimAt(blade, target.x, target.z);
  const toX = blade.aimX - blade.x;
  const toZ = blade.aimZ - blade.z;
  const distance = Math.max(0.5, length(toX, toZ));
  letFly(w, blade, toX / distance, toZ / distance);
}

/** Metres between two geese on their way in the direction (nx, nz): wide enough for everyone in front of them, and no wider. */
function closeRanks(w: World, nx: number, nz: number): number {
  const { player, blades, enemies } = w.state;
  const lanes = Math.max(1, (blades.length - 1) / 2);
  const widest = lanes * GEESE.lane + BLADES.slash.reach;
  let needed = 0;
  for (const enemy of enemies) {
    const dx = enemy.x - player.x;
    const dz = enemy.z - player.z;
    const ahead = dx * nx + dz * nz;
    const aside = Math.abs(dx * nz - dz * nx);
    if (isHittable(enemy) && ahead > 0 && ahead < GEESE.range && aside < widest) needed = Math.max(needed, aside);
  }
  return clamp(needed / lanes, GEESE.close, GEESE.lane);
}

/** Sets off towards its aim, which lies in the direction (nx, nz). */
function letFly(w: World, blade: Blade, nx: number, nz: number): void {
  if (isAbreast(w)) {
    const { player, blades } = w.state;
    const lane = wingOf(blade.slot, blades.length) * closeRanks(w, nx, nz);
    startGlide(blade, nx, nz, lane - (blade.x - player.x) * nz + (blade.z - player.z) * nx);
  } else {
    aimAt(blade, blade.aimX + nz * blade.aside, blade.aimZ - nx * blade.aside);
    startFlight(blade);
  }
  setBladePhase(blade, 'flight');
  emit(w, { type: 'bladeLaunch', bladeId: blade.id, archetype: blade.archetype });
}

function track(w: World, blade: Blade): void {
  const target = targetOf(w, blade);
  if (!target) return;
  // Big targets are struck on the near side, where the blade can be seen.
  const near = blade.archetype === 'crush' ? target.radius * 0.6 : 0;
  const { headX, headZ, aside } = blade;
  const dx = target.x - headX * near + headZ * aside - blade.aimX;
  const dz = target.z - headZ * near - headX * aside - blade.aimZ;
  const distance = length(dx, dz);
  const part = distance > AIM_GLIDE ? AIM_GLIDE / distance : 1;
  aimAt(blade, blade.aimX + dx * part, blade.aimZ + dz * part);
}

function travel(w: World, blade: Blade): void {
  const abreast = isAbreast(w);
  if (!abreast && blade.beyond < 0) track(w, blade);
  const strikes = abreast ? glide(blade) : fly(blade);
  // A heavy blade goes over their heads, unless it mows its lane with the others.
  if (abreast) cutAlong(w, blade, blade.archetype === 'crush' ? GEESE.heavy : GEESE.edge, blade.archetype, GEESE.push);
  else if (blade.archetype !== 'crush') cutAlong(w, blade, 1, blade.archetype);
  if (strikes) impact(w, blade);
  // Side by side with the others a sabre never strikes, but it comes to rest.
  if (strikes || blade.landed) letLoose(w, blade);
  if (!blade.landed) return;
  comeToRest(blade);
  setBladePhase(blade, 'hold');
}

function comeBack(w: World, blade: Blade): void {
  const arrived = flyHome(w, blade);
  if (blade.phaseTime > blade.delay) cutAlong(w, blade, VOLLEY.recallMul, 'recall');
  if (!arrived) return;
  setBladePhase(blade, 'orbit');
  blade.settleLeft = SETTLE_TIME;
  emit(w, { type: 'bladeReturn', bladeId: blade.id });
}

/** Khổng Tước: on the way out every blade does more to an enemy than the one that struck it before. */
function gathered(w: World, enemy: Enemy): number {
  const { formation, tally } = w.volley;
  if (formation !== 'peacock') return 1;
  const before = tally.get(enemy.id) ?? 0;
  tally.set(enemy.id, before + 1);
  return 1 + PEACOCK.gather * before;
}

/** Cuts everything close to the path, each enemy once per leg. */
function cutAlong(w: World, blade: Blade, multiplier: number, source: BladeArchetype | 'recall', shove = 1): void {
  const { reach, stagger } = BLADES[blade.archetype];
  const width = reach * TIER_SCALE[blade.tier];
  for (const enemy of w.state.enemies) {
    if (!isHittable(enemy) || blade.struck.includes(enemy.id)) continue;
    if (distanceToPath(blade, enemy.x, enemy.z) > width + enemy.radius || isScreened(w, blade, enemy)) continue;
    blade.struck.push(enemy.id);
    const marked = spendMark(w, blade, enemy);
    strikeEnemy(w, enemy, {
      damage: damageOf(w, blade) * multiplier * (source === 'recall' ? 1 : gathered(w, enemy)) * (marked ? POINT.force : 1),
      dirX: blade.vx,
      dirZ: blade.vz,
      push: PUSH[blade.archetype] * 0.8 * shove,
      stagger: Math.min(stagger, 0.3),
      poise: poiseOf(blade) * POISE.recall,
      crit: marked,
      source,
      family: blade.archetype,
    });
  }
}

/** The moment a blade strikes: a flash for the swift ones, a shattering blow for the heavy one. */
function impact(w: World, blade: Blade): void {
  const { archetype, aimX: x, aimZ: z } = blade;
  const radius = BLADES[archetype].impactRadius * TIER_SCALE[blade.tier];
  emit(w, { type: 'bladeImpact', bladeId: blade.id, archetype, x, y: archetype === 'slash' ? blade.y : 0, z, radius });
  if (archetype !== 'crush') return;
  emit(w, { type: 'groundImpact', x, z, radius, hostile: false });
  sendShockwave(w, x, z, radius * 1.25, RING_SPEED);
  dredge(w, x, z, radius);
  for (const enemy of w.state.enemies) {
    const dirX = enemy.x - x;
    const dirZ = enemy.z - z;
    if (!isHittable(enemy) || length(dirX, dirZ) - enemy.radius > radius) continue;
    const marked = spendMark(w, blade, enemy);
    strikeEnemy(w, enemy, {
      damage: damageOf(w, blade) * gathered(w, enemy) * (marked ? POINT.force : 1),
      dirX: dirX || blade.headX,
      dirZ: dirZ || blade.headZ,
      push: length(dirX, dirZ) < NAILED.within ? NAILED.push : PUSH.crush,
      stagger: BLADES.crush.stagger,
      poise: poiseOf(blade),
      crit: marked,
      source: 'crush',
      family: 'crush',
    });
  }
}

// --- After the fall -----------------------------------------------------------------------

const VIGIL = { radius: 1.6, height: 2.3, wait: 0.9, stagger: 0.14, hover: 0.9 };

/** The ronin has fallen: wherever they are, his blades come and stand guard around him. */
export function beginVigil(w: World): void {
  const { blades, ride, volley, wheel } = w.state;
  ride.bladeId = ride.lean = 0;
  wheel.presence = 0;
  wheel.ready = false;
  for (const blade of blades) {
    blade.partnerId = blade.markId = 0;
    setBladePhase(blade, 'hold');
  }
  volley.phase = 'ready';
  volley.cooldownLeft = 0;
  w.state.lockId = 0;
}

export function keepVigil(w: World): void {
  const { player, blades } = w.state;
  updateFan(w);
  for (const blade of blades) {
    const angle = w.fan.yaw + ((blade.slot + 0.5) / blades.length) * TAU;
    const nx = Math.sin(angle);
    const nz = Math.cos(angle);
    const since = blade.phaseTime - VIGIL.wait - VIGIL.stagger * blade.slot;
    const falling = since > VIGIL.hover;
    const planted = BLADES[blade.archetype].length * TIER_SCALE[blade.tier] * 0.74;
    if (since < 0) {
      springTo(blade, blade.x, blade.y, blade.z, 5, 1);
      settleRoll(blade);
      continue;
    }
    springTo(blade, player.x + nx * VIGIL.radius, falling ? planted : VIGIL.height, player.z + nz * VIGIL.radius, falling ? 20 : 6, 1);
    pointAt(blade, nx * -0.12, -1, nz * -0.12, 0.08, 0.09);
    settleRoll(blade);
  }
}
