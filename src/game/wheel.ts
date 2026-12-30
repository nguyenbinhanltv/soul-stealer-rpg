/**
 * Kiếm Luân, the blade wheel. Enough fervor turns the whole fan into a wheel
 * around the ronin that cuts and draws in what is near and shatters bolts. It
 * burns the fervor away, and every soul devoured meanwhile keeps it turning.
 */
import { isHome, moveTo, pointAt, setBladePhase, settleRoll } from './blade';
import { callingOf } from './callings';
import { damageOf, strikeEnemy } from './combat';
import { TICK, WHEEL } from './config';
import { isAlive, isAloft, isHeavy } from './enemies/common';
import { Math } from './exact';
import { shatterBolts } from './hazards';
import { assignPrey } from './lock';
import { approach, clamp, countDown, length, lerp, share, smoothstep, TAU, turnBetween } from './math';
import { addFervor } from './progression';
import { emit, type Blade, type Enemy, type World } from './world';

/** Seconds in which the blades take their places, and in which the wheel comes up to speed. */
const FORM = 0.38;
const WIND_UP = 0.6;
const START_SPIN = 3;
/** The hub follows the ronin like something heavy, so a dash pulls the wheel along behind him. */
const FOLLOW = share(15);
/** The most metres it may fall behind: One Flash would leave it standing. */
const LEASH = 2.4;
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

/** A chance once taken up lapses only well below the point where it arose, so it does not flicker. */
export function weighFervor(w: World): void {
  if (!callingOf(w).blades) return;
  const { soul, volley, wheel } = w.state;
  const before = wheel.ready;
  wheel.ready = volley.phase !== 'wheel' && soul.fervor >= (before ? WHEEL.lapses : WHEEL.ready);
  if (wheel.ready && !before) emit(w, { type: 'wheelReady' });
}

export function formWheel(w: World): void {
  const { player, blades, formation, wheel } = w.state;
  w.wheel.age = 0;
  wheel.x = wheel.px = player.x;
  wheel.z = wheel.pz = player.z;
  // Starting on his left and going round behind him, the fan opens into the wheel without a blade crossing another. The bell is a ring already.
  wheel.angle = wheel.pangle = formation.id === 'bell' ? formation.turn : w.fan.yaw + Math.PI / 2;
  w.wheel.heard = halfTurnsOf(wheel.angle);
  wheel.ready = false;
  for (const enemy of w.state.enemies) enemy.spared = 0;
  // One that he has leapt off is still on its way, and joins them later.
  const ready = blades.filter(isHome);
  for (const blade of ready) mount(w, blade);
  emit(w, { type: 'wheelForm', x: player.x, z: player.z, count: ready.length });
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
  const gapX = player.x - wheel.x;
  const gapZ = player.z - wheel.z;
  const pull = Math.max(FOLLOW, 1 - LEASH / Math.max(LEASH, length(gapX, gapZ)));
  wheel.x += gapX * pull;
  wheel.z += gapZ * pull;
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
    drawIn(enemy, dx, dz, distance, WHEEL.reach * 0.7, WHEEL.draw, WHEEL.pull);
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

/** Pulls a light enemy that is between `near` and `far` metres away along (dx, dz), which leads from it to whatever draws it in. */
export function drawIn(enemy: Enemy, dx: number, dz: number, distance: number, near: number, far: number, speed: number): void {
  if (isHeavy(enemy) || !isAlive(enemy) || isAloft(enemy) || enemy.anim === 'spawn') return;
  if (distance > far || distance < near) return;
  // As much as the push loses in a tick, so that it settles at the speed wanted.
  const pull = (speed * PUSH_DECAY) / distance;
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

/** Gives every blade on the wheel prey of its own, and a moment to leave. */
export function pickPrey(w: World): void {
  const { blades, wheel } = w.state;
  const riding = blades.filter((blade) => blade.phase === 'wheel');
  assignPrey(w, riding, wheel.x, wheel.z, (blade) => wheel.angle + blade.bearing);
  riding.forEach((blade, order) => {
    blade.delay = blade.phaseTime + WHEEL.stagger * order;
  });
  emit(w, { type: 'wheelRelease', x: wheel.x, z: wheel.z, count: riding.length });
}
