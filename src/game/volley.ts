/** The flying blades: lift out of the fan or break from the wheel, strike, wait, and cleave their way home. */
import { finishMerge } from './arsenal';
import { pointAt, setBladePhase, settleRoll, springTo } from './blade';
import { damageOf, strikeEnemy } from './combat';
import { ARENA, BLADES, TICK, TIER_DAMAGE, TIER_SCALE, VOLLEY } from './config';
import { isAlive, isHittable } from './enemies/common';
import { followFan, updateFan } from './fan';
import { comeToRest, fly, flyHome, linger, startFlight, startReturn } from './flight';
import { sendShockwave } from './hazards';
import { nearestEnemy } from './lock';
import { clamp, countDown, length, share, TAU } from './math';
import { powerOf } from './progression';
import { setAction } from './vitals';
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
const PUSH = { slash: 3.5, pierce: 3, crush: 6 } as const;
/** Metres between the lines or landing spots of blades of the same kind. */
const SPACING = { slash: 0, pierce: 0.5, crush: 0.9 } as const;
/** How much a landing crush blade shakes the warden: a base, more per tier, and less on the way home. */
const POISE = { base: 26, perTier: 7, recall: 0.4 };

const poiseOf = (blade: Blade) => (blade.archetype === 'crush' ? POISE.base + POISE.perTier * blade.tier : 0);

export function updateBlades(w: World): void {
  updateFan(w);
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
  switch (volley.phase) {
    case 'ready':
      if (player.action === 'dash') break;
      if (wheelPressed && w.state.wheel.ready) raiseWheel(w);
      else if (pressed) launch(w);
      break;
    case 'wheel':
      if (driveWheel(w) || ((pressed || wheelPressed) && mayRelease(w))) unleash(w);
      break;
    case 'flying':
      plan.age += TICK;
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

function launch(w: World): void {
  const { player, volley, blades } = w.state;
  finishMerge(w);
  player.volleyBuffer = 0;
  const target = findEnemy(w, w.state.lockId) ?? nearestEnemy(w, player.x, player.z, VOLLEY.lockRange);
  const side = w.rng.sign();
  for (const blade of blades) {
    setBladePhase(blade, 'aim');
    blade.delay = VOLLEY.aimTime + VOLLEY.stagger * blade.slot;
    blade.struck.length = 0;
    blade.targetId = target ? target.id : 0;
    if (target) aimAt(blade, target.x, target.z);
    else aimAhead(w, blade);
    spreadOut(blades, blade, side);
  }
  volley.phase = 'flying';
  w.volley.age = 0;
  w.volley.recallWanted = false;
  setAction(player, 'cast', CAST_TIME);
  emit(w, { type: 'volleyLaunch', count: blades.length, targetId: target ? target.id : 0 });
}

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
  const { player, volley, blades } = w.state;
  const side = w.rng.sign();
  player.volleyBuffer = 0;
  player.wheelBuffer = 0;
  volley.phase = 'flying';
  w.volley.age = 0;
  w.volley.recallWanted = false;
  pickPrey(w);
  for (const blade of blades) {
    if (blade.phase !== 'wheel') continue;
    spreadOut(blades, blade, side);
    // Alone at its prey it needs no room beside it.
    if (!blades.some((other) => other !== blade && other.phase === 'wheel' && other.targetId === blade.targetId)) blade.aside = 0;
  }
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
    plan.power += TIER_DAMAGE[blade.tier];
  }
  plan.returning = order;
  volley.phase = 'recalling';
  // Blades that come back on their own must not break the ronin's stride.
  const free = player.action === 'idle' || player.action === 'run';
  if (free || (plan.recallWanted && player.action !== 'dash')) setAction(player, 'recall', CAST_TIME);
  emit(w, { type: 'recallStart', count: order });
}

function finishRecall(w: World): void {
  const { volley, player, enemies } = w.state;
  const { returning, power } = w.volley;
  volley.phase = 'cooldown';
  volley.cooldownLeft = VOLLEY.cooldown;
  if (returning < VOLLEY.cleaveMinBlades) return;
  emit(w, { type: 'recallCleave', x: player.x, z: player.z, radius: VOLLEY.cleaveRadius });
  // Grows with the blades that took part, but slower than they do.
  const damage = VOLLEY.cleaveDamage * Math.sqrt(power / returning) * powerOf(w);
  for (const enemy of enemies) {
    const dirX = enemy.x - player.x;
    const dirZ = enemy.z - player.z;
    if (length(dirX, dirZ) - enemy.radius > VOLLEY.cleaveRadius) continue;
    strikeEnemy(w, enemy, { damage, dirX, dirZ, push: 6, stagger: 0.25, poise: 0, crit: false, source: 'cleave' });
  }
}

// --- One blade ------------------------------------------------------------------------

function aimAt(blade: Blade, x: number, z: number): void {
  blade.aimX = x;
  blade.aimZ = z;
}

function aimAhead(w: World, blade: Blade): void {
  const { player } = w.state;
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
  return next;
}

/** Hovers above the ronin's shoulders and turns towards the target until its turn comes. */
function takeAim(w: World, blade: Blade): void {
  const { player, blades } = w.state;
  const target = targetOf(w, blade);
  if (target) aimAt(blade, target.x, target.z);
  const toX = blade.aimX - player.x;
  const toZ = blade.aimZ - player.z;
  const distance = Math.max(0.5, length(toX, toZ));
  const nx = toX / distance;
  const nz = toZ / distance;
  // The first blade hangs on the left, like its slot in the fan.
  const aside = ((blades.length - 1) / 2 - blade.slot) * AIM.spacing;
  springTo(
    blade,
    player.x + nz * aside + nx * AIM.forward,
    AIM.height + 0.2 - 0.12 * aside * aside,
    player.z - nx * aside + nz * AIM.forward,
    AIM.frequency,
    AIM.damping,
    player.vx,
    player.vz,
  );
  // A crush blade rears up for its lob.
  const lift = blade.archetype === 'crush' ? 1.3 : clamp((1.1 - blade.y) / distance, -0.5, 0);
  pointAt(blade, nx, lift, nz, AIM.turn);
  settleRoll(blade);
  if (blade.phaseTime >= blade.delay) letFly(w, blade, nx, nz);
}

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

/** Sets off towards its aim, which lies in the direction (nx, nz). */
function letFly(w: World, blade: Blade, nx: number, nz: number): void {
  aimAt(blade, blade.aimX + nz * blade.aside, blade.aimZ - nx * blade.aside);
  startFlight(blade);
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
  if (blade.beyond < 0) track(w, blade);
  const strikes = fly(blade);
  if (blade.archetype !== 'crush') cutAlong(w, blade, 1, blade.archetype);
  if (strikes) impact(w, blade);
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

/** Distance on the ground from a point to the stretch a blade covered this tick. */
function distanceToPath(blade: Blade, x: number, z: number): number {
  const sx = blade.x - blade.px;
  const sz = blade.z - blade.pz;
  const size = sx * sx + sz * sz;
  const t = size > 0 ? clamp(((x - blade.px) * sx + (z - blade.pz) * sz) / size, 0, 1) : 0;
  return length(x - blade.px - sx * t, z - blade.pz - sz * t);
}

/** Cuts everything close to the path, each enemy once per leg. */
function cutAlong(w: World, blade: Blade, multiplier: number, source: 'slash' | 'pierce' | 'recall'): void {
  const { reach, stagger } = BLADES[blade.archetype];
  const width = reach * TIER_SCALE[blade.tier];
  for (const enemy of w.state.enemies) {
    if (!isHittable(enemy) || blade.struck.includes(enemy.id)) continue;
    if (distanceToPath(blade, enemy.x, enemy.z) > width + enemy.radius) continue;
    blade.struck.push(enemy.id);
    strikeEnemy(w, enemy, {
      damage: damageOf(w, blade) * multiplier,
      dirX: blade.vx,
      dirZ: blade.vz,
      push: PUSH[blade.archetype] * 0.8,
      stagger: Math.min(stagger, 0.3),
      poise: poiseOf(blade) * POISE.recall,
      crit: false,
      source,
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
  for (const enemy of w.state.enemies) {
    const dirX = enemy.x - x;
    const dirZ = enemy.z - z;
    if (length(dirX, dirZ) - enemy.radius > radius) continue;
    strikeEnemy(w, enemy, {
      damage: damageOf(w, blade),
      dirX: dirX || blade.headX,
      dirZ: dirZ || blade.headZ,
      push: PUSH.crush,
      stagger: BLADES.crush.stagger,
      poise: poiseOf(blade),
      crit: false,
      source: 'crush',
    });
  }
}

// --- After the fall -----------------------------------------------------------------------

const VIGIL = { radius: 1.6, height: 2.3, wait: 0.9, stagger: 0.14, hover: 0.9 };

/** The ronin has fallen: wherever they are, his blades come and stand guard around him. */
export function beginVigil(w: World): void {
  const { blades, volley, wheel } = w.state;
  wheel.presence = 0;
  wheel.ready = false;
  for (const blade of blades) {
    blade.partnerId = 0;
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
