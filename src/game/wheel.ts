/**
 * Kiếm Luân, the blade wheel. Enough fervor turns the whole fan into a wheel
 * around the ronin that cuts and draws in what is near and shatters bolts. It
 * burns the fervor away, and every soul devoured meanwhile keeps it turning.
 */
import { moveTo, pointAt, setBladePhase, settleRoll } from './blade';
import { damageOf, strikeEnemy } from './combat';
import { ARENA, TICK, VOLLEY, WHEEL } from './config';
import { isHeavy } from './enemies';
import { isAlive, isAloft, isHittable } from './enemies/common';
import { shatterBolts } from './hazards';
import { approach, clamp, countDown, length, lerp, share, smoothstep, TAU, turnBetween } from './math';
import { addFervor } from './progression';
import { emit, type Blade, type Enemy, type World } from './world';

/** Seconds in which the blades take their places, and in which the wheel comes up to speed. */
const FORM = 0.38;
const WIND_UP = 0.6;
const START_SPIN = 3;
/** The hub follows the ronin like something heavy, so a dash pulls the wheel along behind him. */
const FOLLOW = share(15);
const HEIGHT = 1.05;
/** The far side rides higher than the near one, which shows the camera more of the wheel. */
const TILT = 0.1;
/** The blades lean back from the way they turn, edges outwards. */
const SWEEP = 0.85;
/** How fast blades close up when one joins, and the most they move per tick, in radians. */
const CLOSE_UP = share(6);
const MAX_SLIDE = 0.07;
/** The wheel is gone once this little fervor is left. */
const EMBERS = 0.02;
const RISE = TICK / 0.3;
/** A cut drives sideways along the wheel and a little inwards. */
const INWARDS = 0.55;
const PUSH = 2.6;
const PUSH_DECAY = share(9);
/** What it costs a blade to pick prey that lies further round, further off, or is already taken. */
const PREFER = { turn: 1, distance: 0.08, taken: 1.4, warden: -1.2 };
/** Without prey a blade flies this far straight out. */
const BLIND_RANGE = 7;

/** A chance once taken up lapses only well below the point where it arose, so it does not flicker. */
export function weighFervor(w: World): void {
  const { soul, volley, wheel } = w.state;
  const before = wheel.ready;
  wheel.ready = volley.phase !== 'wheel' && soul.fervor >= (before ? WHEEL.lapses : WHEEL.ready);
  if (wheel.ready && !before) emit(w, { type: 'wheelReady' });
}

export function formWheel(w: World): void {
  const { player, blades, wheel } = w.state;
  w.wheel.age = 0;
  wheel.x = wheel.px = player.x;
  wheel.z = wheel.pz = player.z;
  // Starting on his left and going round behind him, the fan opens into the wheel without a blade crossing another.
  wheel.angle = wheel.pangle = w.fan.yaw + Math.PI / 2;
  w.wheel.heard = halfTurnsOf(wheel.angle);
  wheel.ready = false;
  for (const enemy of w.state.enemies) enemy.spared = 0;
  for (const blade of blades) mount(w, blade);
  emit(w, { type: 'wheelForm', x: player.x, z: player.z, count: blades.length });
}

const halfTurnsOf = (angle: number) => Math.floor(angle / Math.PI);

const placeOf = (w: World, blade: Blade) => (blade.slot * TAU) / w.state.blades.length;

/** Takes a blade from wherever it is into the wheel. */
function mount(w: World, blade: Blade): void {
  const { wheel } = w.state;
  setBladePhase(blade, 'wheel');
  blade.fromX = blade.x - wheel.x;
  blade.fromY = blade.y;
  blade.fromZ = blade.z - wheel.z;
  blade.bearing = placeOf(w, blade);
}

/** Turns the wheel on, whether or not it still cuts. Runs as long as any blade rides on it. */
export function spinWheel(w: World): void {
  const { player, volley, wheel } = w.state;
  const turning = volley.phase === 'wheel';
  wheel.presence = approach(wheel.presence, turning ? 1 : 0, RISE);
  if (wheel.presence === 0) return;
  w.wheel.age += TICK;
  wheel.x += (player.x - wheel.x) * FOLLOW;
  wheel.z += (player.z - wheel.z) * FOLLOW;
  wheel.angle += lerp(START_SPIN, WHEEL.spin, smoothstep(w.wheel.age / WIND_UP)) * TICK;
}

/** One tick of a wheel that cuts. Returns true once the fervor that drives it has burnt out. */
export function driveWheel(w: World): boolean {
  const { blades, soul, wheel } = w.state;
  addFervor(w, -WHEEL.burn * TICK);
  // Whatever the souls bring in meanwhile joins in.
  for (const blade of blades) if (blade.phase === 'orbit' && blade.settleLeft === 0) mount(w, blade);
  cutAround(w);
  shatterBolts(w, wheel.x, wheel.z, WHEEL.reach);
  const halfTurns = halfTurnsOf(wheel.angle);
  if (halfTurns !== w.wheel.heard) {
    w.wheel.heard = halfTurns;
    emit(w, { type: 'wheelTurn', x: wheel.x, z: wheel.z });
  }
  return soul.fervor <= EMBERS || w.wheel.age >= WHEEL.longest;
}

/** Whether it has been turning long enough to be let go. */
export const mayRelease = (w: World) => w.wheel.age >= WHEEL.shortest;

function cutAround(w: World): void {
  const { wheel, enemies } = w.state;
  let power = 0;
  for (const blade of w.state.blades) if (blade.phase === 'wheel') power += damageOf(w, blade);
  for (const enemy of enemies) {
    enemy.spared = countDown(enemy.spared);
    const dx = wheel.x - enemy.x;
    const dz = wheel.z - enemy.z;
    const distance = length(dx, dz);
    drawIn(enemy, dx, dz, distance);
    if (enemy.spared > 0 || distance - enemy.radius > WHEEL.reach) continue;
    const size = Math.max(distance, 0.1);
    const struck = strikeEnemy(w, enemy, {
      damage: power * WHEEL.damage,
      dirX: (-dz + dx * INWARDS) / size,
      dirZ: (dx + dz * INWARDS) / size,
      push: PUSH,
      stagger: 0,
      poise: WHEEL.poise,
      crit: false,
      source: 'wheel',
    });
    if (struck) enemy.spared = WHEEL.beat;
  }
}

/** Light enemies further out are pulled towards the edge of the wheel. */
function drawIn(enemy: Enemy, dx: number, dz: number, distance: number): void {
  if (isHeavy(enemy) || !isAlive(enemy) || isAloft(enemy) || enemy.anim === 'spawn') return;
  if (distance > WHEEL.draw || distance < WHEEL.reach * 0.7) return;
  // As much as the push loses in a tick, so that it settles at the speed wanted.
  const pull = (WHEEL.pull * PUSH_DECAY) / distance;
  enemy.pushX += dx * pull;
  enemy.pushZ += dz * pull;
}

/** Carries a blade round on the wheel. */
export function ride(w: World, blade: Blade): void {
  const { wheel } = w.state;
  blade.bearing += clamp(turnBetween(blade.bearing, placeOf(w, blade)) * CLOSE_UP, -MAX_SLIDE, MAX_SLIDE);
  const angle = wheel.angle + blade.bearing;
  const outX = Math.sin(angle);
  const outZ = Math.cos(angle);
  const t = smoothstep(blade.phaseTime / FORM);
  const x = lerp(blade.fromX, outX * WHEEL.radius, t);
  const z = lerp(blade.fromZ, outZ * WHEEL.radius, t);
  moveTo(blade, wheel.x + x, lerp(blade.fromY, HEIGHT - z * TILT, t), wheel.z + z);
  const out = Math.cos(SWEEP);
  const back = Math.sin(SWEEP);
  const dirX = outX * out - outZ * back;
  const dirZ = outZ * out + outX * back;
  pointAt(blade, dirX, -dirZ * TILT, dirZ, lerp(0.25, 1, t));
  settleRoll(blade);
}

/**
 * Gives every blade on the wheel prey of its own, the one that costs it the least
 * turning unless others have already picked it, and a moment to leave.
 */
export function pickPrey(w: World): void {
  const { blades, boss, enemies, wheel } = w.state;
  const taken = new Map<number, number>();
  let order = 0;
  for (const blade of blades) {
    if (blade.phase !== 'wheel') continue;
    const heading = wheel.angle + blade.bearing;
    let best: Enemy | null = null;
    let bestCost = Infinity;
    for (const enemy of enemies) {
      const dx = enemy.x - wheel.x;
      const dz = enemy.z - wheel.z;
      const distance = length(dx, dz);
      if (!isHittable(enemy) || distance > VOLLEY.lockRange) continue;
      const cost =
        Math.abs(turnBetween(heading, Math.atan2(dx, dz))) * PREFER.turn +
        distance * PREFER.distance +
        (taken.get(enemy.id) ?? 0) * PREFER.taken +
        (enemy.id === boss?.enemyId ? PREFER.warden : 0);
      if (cost >= bestCost) continue;
      best = enemy;
      bestCost = cost;
    }
    if (best) taken.set(best.id, (taken.get(best.id) ?? 0) + 1);
    const farX = wheel.x + Math.sin(heading) * BLIND_RANGE;
    const farZ = wheel.z + Math.cos(heading) * BLIND_RANGE;
    const fit = Math.min(1, (ARENA.radius - 1) / length(farX, farZ));
    blade.targetId = best ? best.id : 0;
    blade.aimX = best ? best.x : farX * fit;
    blade.aimZ = best ? best.z : farZ * fit;
    blade.struck.length = 0;
    blade.delay = blade.phaseTime + WHEEL.stagger * order++;
  }
  emit(w, { type: 'wheelRelease', x: wheel.x, z: wheel.z, count: order });
}
