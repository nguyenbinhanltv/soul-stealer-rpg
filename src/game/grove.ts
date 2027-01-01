/**
 * Trúc Lâm, the bamboo grove. In the second wave of a zone it breaks out of the pond, and it stands until something goes
 * through it. What his steel has cut falls the way he struck, on whoever is there. What a foe breaks falls away from the blow,
 * on friend and foe, and that is painted first. Whoever leaves a stalk standing can use it as well: dashing past, he bends it
 * and is thrown on, ready to dash again.
 */
import { distanceToPath } from './blade';
import { strikeEnemy } from './combat';
import { CRESCENT, foeDamage, foeHealth, GROVE, GUARD, HURL, ISSEN, isBossWave, PEAKS, RIDE, stepOf, TICK, WHEEL, zoneOf, type FormSpec } from './config';
import { Math } from './exact';
import { within } from './forms';
import { erase, inLine, paint } from './hazards';
import { countDown, EPSILON, length, TAU, turnBetween } from './math';
import { isRiding } from './ride';
import { Rng } from './rng';
import type { BambooCause } from './types';
import { strikePlayer } from './vitals';
import { emit, nextId, type Stalk, type World } from './world';

type Arc = Pick<FormSpec, 'range' | 'halfAngle' | 'halfWidth'>;

/** The stalks of one cut open like a fan, so many radians from one to the next. A cut that goes all round throws them all outwards. */
const FAN = 0.5;
const ROUND = 2;
/** What flies through throws them aside a little, first to this side and then to that. */
const VEERS = 0.45;
/** Along his way with One Flash they fall to both sides, and so they do in front of a blade he rides. */
const PARTS = 1.05;
/** A stalk is felled this far from the line of One Flash, and this close to a flying blade beyond its own edge. */
const FLASH_WIDTH = 1.3;
const EDGE = 0.1;
/** Radians off his way from which on a stalk is behind him. */
const BEHIND = 1.9;
/** The strip of a fallen stalk starts this far from its stump. */
const FOOT = 0.2;

/** Whole, and grown. */
export const isStanding = ({ cut, age }: Pick<Stalk, 'cut' | 'age'>) => cut < 0 && age >= GROVE.grows;

// --- Growing ----------------------------------------------------------------------

/** Which clumps there are in a zone, and how they look, follows from the seed alone. It has a generator of its own, so that nothing else in the run changes with it. */
function plant(w: World, rng: Rng): void {
  const { stalks } = w.state.grove;
  const { near, far, clumps, height, apart, cut } = GROVE;
  const draw = <T>(from: readonly T[], count: number): T[] => {
    const left = [...from];
    return Array.from({ length: count }, () => left.splice(rng.int(left.length), 1)[0]);
  };
  for (const { x, z } of [...draw(near, clumps.near), ...draw(far, clumps.far)]) {
    const start = rng.range(0, TAU);
    for (let i = 0; i < GROVE.stalks; i++) {
      // One in the middle, the others around it.
      const angle = start + (i / (GROVE.stalks - 1)) * TAU + rng.range(-0.3, 0.3);
      const away = i === 0 ? 0 : rng.range(apart[0], apart[1]);
      stalks.push({
        id: nextId(w),
        x: x + Math.sin(angle) * away,
        z: z + Math.cos(angle) * away,
        height: rng.range(height[0], height[1]),
        age: 0,
        stump: 0,
        cut: -1,
        lands: 0,
        at: rng.range(cut[0], cut[1]),
        heading: 0,
        by: 'cut',
        rest: 0,
        strip: null,
      });
    }
  }
}

/** A wave begins: in some of them the grove comes up, and before a lord it goes. */
export function tendGrove(w: World): void {
  const { grove, seed, wave } = w.state;
  const { stalks } = grove;
  if (isBossWave(wave.number)) return;
  if (!GROVE.steps.some((step) => step === stepOf(wave.number))) return;
  const rng = new Rng(seed * 7919 + wave.number * 104729 + zoneOf(wave.number));
  if (grove.fades >= 0) stalks.length = 0;
  grove.fades = -1;
  if (stalks.length === 0) plant(w, rng);
  for (const stalk of stalks) {
    if (stalk.cut < 0 && stalk.age > 0) continue;
    stalk.stump = stalk.cut < 0 ? 0 : stalk.at;
    stalk.age = -GROVE.sinks - rng.range(0, GROVE.comes);
    stalk.cut = -1;
    stalk.rest = 0;
  }
}

/** A lord has risen there: every stalk that still stands goes down before him, away from him, and hurts nobody. */
export function bowBefore(w: World, x: number, z: number): void {
  const { grove } = w.state;
  if (grove.stalks.length === 0) return;
  grove.fades = 0;
  for (const stalk of grove.stalks) if (stalk.cut < 0) fell(w, stalk, 'lord', Math.atan2(stalk.x - x, stalk.z - z));
}

// --- Cutting ----------------------------------------------------------------------

function fell(w: World, stalk: Stalk, by: BambooCause, heading: number): void {
  const { id: stalkId, x, z, at } = stalk;
  stalk.cut = 0;
  stalk.by = by;
  stalk.heading = heading;
  stalk.lands = by === 'foe' || by === 'lord' ? GROVE.falls.foe : GROVE.falls.cut;
  const reach = stalk.height - at;
  if (by === 'foe') stalk.strip = paint(w, stalk, 'line', x, z, heading, reach, stalk.lands, Math.PI, GROVE.width);
  emit(w, { type: 'bambooCut', stalkId, by, x, z, at, heading, length: reach, lands: stalk.lands });
}

/** His katana goes through every stalk in its arc. */
export function cutStalks(w: World, facing: number, arc: Arc, from: Readonly<{ x: number; z: number }> = w.state.player): void {
  const { grove } = w.state;
  const caught: { stalk: Stalk; aside: number }[] = [];
  for (const stalk of grove.stalks) {
    if (!isStanding(stalk)) continue;
    const dx = stalk.x - from.x;
    const dz = stalk.z - from.z;
    const aside = turnBetween(facing, Math.atan2(dx, dz));
    if (within(arc, length(dx, dz), aside, GROVE.radius)) caught.push({ stalk, aside });
  }
  caught.sort((a, b) => a.aside - b.aside);
  const middle = (caught.length - 1) / 2;
  caught.forEach(({ stalk, aside }, i) => fell(w, stalk, 'cut', facing + (arc.halfAngle > ROUND ? aside : (i - middle) * FAN)));
}

/** His sword is home after One Flash, and only now everything along his way comes down, to both sides of it. */
export function partStalks(w: World): void {
  const { player, grove } = w.state;
  const { fromX, fromZ, toX, toZ } = player.issen;
  const span = Math.max(EPSILON, length(toX - fromX, toZ - fromZ));
  const dirX = (toX - fromX) / span;
  const dirZ = (toZ - fromZ) / span;
  for (const stalk of grove.stalks) {
    if (!isStanding(stalk)) continue;
    const dx = stalk.x - fromX;
    const dz = stalk.z - fromZ;
    const ahead = dx * dirX + dz * dirZ;
    const aside = dx * dirZ - dz * dirX;
    if (ahead < -ISSEN.width || ahead > span + ISSEN.width || Math.abs(aside) > FLASH_WIDTH) continue;
    fell(w, stalk, 'cut', Math.atan2(dirX, dirZ) + (aside < 0 ? -PARTS : PARTS));
  }
}

/** The closest stalk he could cut from where he stands, unless it is behind him: what a slash is for that is meant for nobody. */
export function stalkInReach(w: World, reach: number, heading: number): Stalk | null {
  const { player, grove } = w.state;
  let best: Stalk | null = null;
  let nearest = reach;
  for (const stalk of grove.stalks) {
    const distance = length(stalk.x - player.x, stalk.z - player.z);
    if (!isStanding(stalk) || distance > nearest || Math.abs(turnBetween(heading, Math.atan2(stalk.x - player.x, stalk.z - player.z))) > BEHIND) continue;
    best = stalk;
    nearest = distance;
  }
  return best;
}

/** Heading in which a crescent has just gone through this point, or null. */
function crescentAt(w: World, x: number, z: number): number | null {
  for (const { x: cx, z: cz, px, pz, dirX, dirZ } of w.state.crescents) {
    const dx = x - cx;
    const dz = z - cz;
    const ahead = dx * dirX + dz * dirZ;
    const aside = dx * dirZ - dz * dirX;
    if (ahead <= EDGE && ahead >= -length(cx - px, cz - pz) - EDGE && Math.abs(aside) <= CRESCENT.halfSpan) return Math.atan2(dirX, dirZ) + aside * VEERS;
  }
  return null;
}

/** The same for the wheel, moons, ridges and the blade under his feet. */
function whirlAt(w: World, x: number, z: number): number | null {
  const { moons, player, ride, ridges, wheel } = w.state;
  // Whatever turns throws them outwards, and a little along.
  const outwards = (fromX: number, fromZ: number) => Math.atan2(x - fromX, z - fromZ) + 0.6;
  if (wheel.presence > 0.6 && length(x - wheel.x, z - wheel.z) <= WHEEL.reach * wheel.presence) return outwards(wheel.x, wheel.z);
  for (const moon of moons) if (length(x - moon.x, z - moon.z) <= moon.radius) return outwards(moon.x, moon.z);
  for (const { x: fromX, z: fromZ, dirX, dirZ, run } of ridges) {
    const dx = x - fromX;
    const dz = z - fromZ;
    const ahead = dx * dirX + dz * dirZ;
    if (ahead >= 0 && ahead <= run && Math.abs(dx * dirZ - dz * dirX) <= PEAKS.halfWidth) return Math.atan2(dirX, dirZ);
  }
  if (isRiding(player) && length(x - player.x, z - player.z) <= RIDE.ram.reach) {
    const aside = (x - player.x) * ride.headZ - (z - player.z) * ride.headX;
    return Math.atan2(ride.headX, ride.headZ) + (aside < 0 ? -PARTS : PARTS);
  }
  return null;
}

/** Heading in which his steel has just swept over this point, or null. Blades in flight are left to whoever asks. */
export const sweptBySteel = (w: World, { x, z }: { x: number; z: number }): number | null => crescentAt(w, x, z) ?? whirlAt(w, x, z);

/** Heading in which something has just cut what stands or hangs here, number so many of its kind and this wide, or null. */
export function cutBySteel(w: World, { x, z }: { x: number; z: number }, number: number, girth: number = GROVE.radius): number | null {
  const crescent = crescentAt(w, x, z);
  if (crescent !== null) return crescent;
  for (const blade of w.state.blades) {
    if (blade.phase !== 'flight' && blade.phase !== 'recall' && blade.phase !== 'dart') continue;
    if (distanceToPath(blade, x, z) <= girth + EDGE) return Math.atan2(blade.x - blade.px, blade.z - blade.pz) + ((number % 3) - 1) * VEERS;
  }
  return whirlAt(w, x, z);
}

/** The same for a body that comes flying, or an umbrella in its rush. */
function brokenByBody(w: World, { x, z }: Stalk): { by: BambooCause; heading: number } | null {
  for (const enemy of w.state.enemies) {
    if (length(x - enemy.x, z - enemy.z) > enemy.radius + GROVE.radius) continue;
    if (enemy.surge && length(enemy.pushX, enemy.pushZ) > HURL.until) return { by: 'body', heading: Math.atan2(enemy.pushX, enemy.pushZ) };
    if (enemy.kind === 'kasa' && enemy.attack === 'rush' && enemy.anim === 'attack') return { by: 'foe', heading: Math.atan2(enemy.x - enemy.px, enemy.z - enemy.pz) };
  }
  return null;
}

/** Heavy blows of this tick, whoever dealt them. */
function feelBlows(w: World, from: number): void {
  const { stalks } = w.state.grove;
  const topple = (x: number, z: number, radius: number, by: BambooCause) => {
    for (const stalk of stalks) if (isStanding(stalk) && length(stalk.x - x, stalk.z - z) <= radius) fell(w, stalk, by, Math.atan2(stalk.x - x, stalk.z - z));
  };
  // What falls here is heard of below, so the end of the list is fixed first.
  for (let i = from, end = w.events.length; i < end; i++) {
    const event = w.events[i];
    if (event.type === 'groundImpact') topple(event.x, event.z, event.radius, event.hostile ? 'foe' : 'cut');
    else if (event.type === 'skyfall') topple(event.x, event.z, event.radius, 'foe');
    else if (event.type === 'recallCleave' || event.type === 'myriadFall') topple(event.x, event.z, event.radius, 'cut');
    else if (event.type === 'guardStrike' && event.kind === 'warden') {
      const arc = { range: GUARD.warden.reach, halfAngle: GUARD.warden.halfAngle, halfWidth: 0 };
      for (const stalk of stalks) {
        const dx = stalk.x - event.x;
        const dz = stalk.z - event.z;
        const aside = turnBetween(event.facing, Math.atan2(dx, dz));
        if (isStanding(stalk) && within(arc, length(dx, dz), aside, GROVE.radius)) fell(w, stalk, 'cut', event.facing + aside);
      }
    }
  }
}

// --- Falling ----------------------------------------------------------------------

/** It is down. */
function land(w: World, stalk: Stalk): void {
  const { x, z, at, by, heading, height, id: stalkId, strip } = stalk;
  const { damage, harm, poise, push, stagger, width } = GROVE;
  const { number } = w.state.wave;
  const dirX = Math.sin(heading);
  const dirZ = Math.cos(heading);
  const reach = height - at;
  let count = 0;
  if (by !== 'lord' && w.state.phase === 'playing') {
    for (const enemy of w.state.enemies) {
      const dx = enemy.x - x;
      const dz = enemy.z - z;
      const ahead = dx * dirX + dz * dirZ;
      if (ahead < FOOT - enemy.radius || ahead > reach + enemy.radius || Math.abs(dx * dirZ - dz * dirX) > width / 2 + enemy.radius) continue;
      if (strikeEnemy(w, enemy, { damage: damage * foeHealth(number), dirX, dirZ, push, stagger, poise, crit: false, source: 'bamboo' })) count++;
    }
  }
  if (strip) {
    if (inLine(w, x, z, heading, reach, width)) strikePlayer(w, 'bamboo', harm * foeDamage(number), dirX, dirZ);
    erase(w, strip);
    stalk.strip = null;
  }
  emit(w, { type: 'bambooFall', stalkId, by, x, z, heading, length: reach, count });
}

/** Lets time pass for the grove. What a foe has broken falls in his time, which is slower in still water. */
export function growOn(w: World, foesMove: boolean): void {
  const { grove } = w.state;
  for (const stalk of grove.stalks) {
    const before = stalk.age;
    stalk.age += TICK;
    if (before < 0 && stalk.age >= 0) emit(w, { type: 'bambooRise', stalkId: stalk.id, x: stalk.x, z: stalk.z });
    stalk.rest = countDown(stalk.rest);
    if (stalk.cut < 0 || (stalk.by === 'foe' && !foesMove)) continue;
    const falling = stalk.cut < stalk.lands - EPSILON;
    stalk.cut += TICK;
    if (falling && stalk.cut >= stalk.lands - EPSILON) land(w, stalk);
  }
  if (grove.fades < 0) return;
  grove.fades += TICK;
  if (grove.fades < GROVE.fades) return;
  grove.stalks.length = 0;
  grove.fades = -1;
}

/** He dashes past one that stands, and it throws him on. */
function springOn(w: World): void {
  const { player, grove } = w.state;
  if (player.action !== 'dash' || player.dashCooldownLeft === 0) return;
  for (const stalk of grove.stalks) {
    if (stalk.rest > 0 || !isStanding(stalk) || length(stalk.x - player.x, stalk.z - player.z) > GROVE.spring.reach) continue;
    stalk.rest = GROVE.spring.rest;
    player.dashCooldownLeft = 0;
    emit(w, { type: 'bambooSpring', stalkId: stalk.id, x: stalk.x, z: stalk.z, dirX: player.dashX, dirZ: player.dashZ });
    return;
  }
}

/** One tick: it grows and falls, and feels all that has happened since event number `from`. */
export function updateGrove(w: World, from: number, foesMove: boolean): void {
  const { stalks } = w.state.grove;
  if (stalks.length === 0) return;
  growOn(w, foesMove);
  springOn(w);
  feelBlows(w, from);
  stalks.forEach((stalk, i) => {
    if (!isStanding(stalk)) return;
    const heading = cutBySteel(w, stalk, i);
    const body = heading === null ? brokenByBody(w, stalk) : null;
    if (heading !== null) fell(w, stalk, 'cut', heading);
    else if (body) fell(w, stalk, body.by, body.heading);
  });
}
