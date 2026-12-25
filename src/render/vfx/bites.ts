/**
 * What a sword that writes in ink does to whoever it strikes. The head of its dragon comes to its prey a moment before the blow
 * falls, waits there with its jaws torn open and snaps them shut with the blow. It holds on while further blows fall, then goes
 * on through the body and wears away. Lightning leaps from the point struck, and ink flies out on the far side.
 */
import { Color, Vector3, type PerspectiveCamera } from 'three';
import { isHittable } from '../../game/enemies/common';
import { isBarred } from '../../game/enemies/gate';
import type { EnemyState, GameEvent } from '../../game/types';
import type { Enemy } from '../../game/world';
import { FAMILY_COLORS } from '../palette';
import type { Clear } from './clear';
import { AGAPE, JAW, newPrint, type Inks } from './inks';
import { clamp01, easeOut, hash, lerp, smooth } from './math';
import { VIOLET } from './strokes';
import type { Trail } from './trail';

type Hit = Extract<GameEvent, { type: 'hit' }>;

/** Where the point of a sword is in the head it carries, as a share of that from the neck on, and how far ahead of it the corner of the mouth is. */
export const POINT = 0.28;
const LEAD = JAW[0] - POINT;
/** At its prey a head is larger than in flight, but never longer than so many metres. */
const GROWN = 1.18;
const LONGEST = 1.75;
/** Close to the ronin there is room for a small one only, or it would hide him: metres that he takes up, and how small it can get. */
const HIMSELF = 0.5;
const SMALL = 1.05;
/** Radii before the middle of its prey: where the corner of its mouth comes to rest, and where the lightning leaps from. */
const SKIN = 0.5;
const WOUND = 0.2;
/** Metres beside the skin of somebody from which on it flies past him, and the share of the way aside by which it turns to him. */
export const PAST = 0.2;
const TURNS = 0.4;
/** From so many metres before its prey on it stoops to him out of the way of its sword, at this rate per second, and the neck behind it bends over so many metres. */
const AHEAD = 3;
const STOOPS = 30;
const BENDS = 1.4;
/** Metres behind the jaws in which somebody who steps in their way is still bitten. */
export const LATE = 0.3;
/** The corner of its mouth stays below this share of the height of its prey, and so many metres above the ground. */
const HIGH = 0.75;
const LOW = 0.5;
/**
 * Seconds: it waits for the blow, its jaws shut, it holds on after the last blow, and it goes on and wears away. A blow comes within
 * 0.05 of the jaws, and that of a wild goose that has only just left within 0.1.
 */
const WAITS = 0.13;
const SNAPS = 0.045;
const HOLDS = 0.11;
const LEAVES = 0.1;
/** Metres it goes on in the end. A further blow throws it ahead by so many, and it comes back from that at this rate per second. */
const ON = 0.9;
const KICK = { far: 0.12, back: 28 };
/**
 * Lightning does not move: it is there, and then somewhere else, and dark in between, for the eye needs that to believe it. For
 * each of its shapes: the seconds from which to which it is there, how many bolts of how many metres, their light and their colour.
 */
const SHAPES = [
  { from: 0, to: 0.025, count: 6, size: 1.45, fill: 3, tint: FAMILY_COLORS.pierce.clone().lerp(new Color(1, 1, 1), 0.76) },
  { from: 0.042, to: 0.092, count: 5, size: 1.15, fill: 2, tint: FAMILY_COLORS.pierce },
  { from: 0.092, to: 0.16, count: 5, size: 1.3, fill: 1.3, tint: VIOLET },
] as const;
/** From when on the last of them wears away. */
const FADES = 0.11;
/** The first shape is white. It is for first blows only, and not more often than once in so many seconds, whoever strikes. */
const WHITE = 0.34;
/** The lightning of a blow without a head: how many bolts, and their size as a share. */
const ALONE = { count: 4, size: 0.65 };
/** Ink that is thrown out on the far side: metres with a head and without, the seconds in which it is thrown, and those from which to which it wears away. */
const SPRAY = { led: 1.5, alone: 1.1, thrown: 0.07, wears: [0.08, 0.34] } as const;
/** The blot where a blow without a head goes in. */
const BLOT = { size: 0.7, wears: [0.04, 0.24] } as const;
/** What is left right beside the ronin, of a head and of all the rest. Close prey is prey, too, and a head has already grown smaller for him. */
const CLOSE = { head: 0.9, rest: 0.6 };
/** More than three swords can open at five enemies each within a quarter of a second. */
const MOST = 12;
const NEVER = -100;

export interface Bite {
  live: boolean;
  target: number;
  /** The middle of its prey at the height of the mouth, and the way of its head, which may dip a little. */
  readonly at: Vector3;
  readonly way: Vector3;
  radius: number;
  /** Metres of the mouth above the feet of its prey, and beside its middle. */
  lift: number;
  aside: number;
  /** Size of its head, or 0 if nobody brought one, which side of that is up, how far it was from its prey as it came, square to its way, and the body that ends there. */
  head: number;
  hand: number;
  readonly strays: Vector3;
  body: Trail | undefined;
  /** When it began, when its first and its last blow were first seen, and when its head lets go. */
  opened: number;
  first: number;
  struck: number;
  goes: number;
  /** How many blows there were, and whether the last one has yet to be seen. */
  blows: number;
  due: boolean;
  /** Lightning is all there is, and its head lets go at once: for a shield, and for whoever winds up all the same. */
  bare: boolean;
  /** Whether its lightning begins in white, when it began, and how it is turned. */
  white: boolean;
  lit: number;
  turned: number;
  seed: number;
}

/** The doors of a gate stand so many metres before its middle, well within its radius. */
const DOORS = 0.8;
/** Nobody bites through a shield, or through the shut doors of a gate: metres before the middle of somebody where a snout has to stop, or 0. */
const shieldOf = (prey: EnemyState): number => (prey.wardedBy !== 0 ? prey.radius : isBarred(prey) ? DOORS : 0);

/**
 * Metres that a head of this size, its point at `point`, still has to go to somebody: until the corner of its mouth is in his
 * skin, or its snout at his shield. Infinity if it passes beside him.
 */
export function jawsTo(point: Vector3, way: Vector3, size: number, prey: EnemyState, alpha: number): number {
  const { px, pz, radius, x, z } = prey;
  const dx = lerp(px, x, alpha) - point.x;
  const dz = lerp(pz, z, alpha) - point.z;
  if (Math.abs(dx * way.z - dz * way.x) > radius + PAST) return Infinity;
  const shield = shieldOf(prey);
  return dx * way.x + dz * way.z - (shield > 0 ? shield + (1 - POINT) * size : SKIN * radius + LEAD * size);
}

/** A head on its way to somebody. */
export interface Flying {
  /** Where it is heading, which side of it is up, its size, and when it was first seen. */
  readonly way: Vector3;
  hand: number;
  head: number;
  born: number;
  /** How far it has stooped, out of the way of its sword. */
  readonly stoop: Vector3;
  /** Its body. */
  readonly out: Trail;
}

/** The first of those whom the jaws have reached within the last `flown` metres or have right before them, but for those whom the sword has struck already. */
export function next(point: Vector3, way: Vector3, size: number, flown: number, enemies: readonly EnemyState[], alpha: number, struck: readonly number[]): EnemyState | undefined {
  let nearest = AHEAD;
  let first: EnemyState | undefined;
  for (const enemy of enemies) {
    const left = jawsTo(point, way, size, enemy, alpha);
    if (left < -flown - LATE || left >= nearest || !isHittable(enemy as Enemy) || struck.includes(enemy.id)) continue;
    nearest = left;
    first = enemy;
  }
  return first;
}

/** How far its head has let go, 0 to 1. */
export const looseness = ({ goes }: Bite, now: number): number => clamp01((now - goes) / LEAVES);

/** What is left after so many seconds of the way that a head has to stoop. */
export const stooping = (seconds: number): number => Math.exp(-STOOPS * seconds);

/** Metres from the middle of its prey to the corner of its mouth, but for what a further blow adds. */
const ahead = (bite: Bite, now: number): number => ON * easeOut(looseness(bite, now), 2) - SKIN * bite.radius;

const side = new Vector3();
/** Square to its way, level. */
const beside = ({ way }: { readonly way: Vector3 }): Vector3 => side.set(way.z, 0, -way.x).normalize();
/** Metres above the feet of somebody where he is bitten by what flies at this height. */
const liftOf = ({ height: tall, py, y }: EnemyState, alpha: number, height: number): number => Math.max(LOW, Math.min(height - lerp(py, y, alpha), tall * HIGH));
const neck = new Vector3();
const spot = new Vector3();
/** The axes of the picture. */
const right = new Vector3();
const up = new Vector3();
/** A way across the picture, at this angle. */
const turn = (way: Vector3, angle: number): void => void way.copy(right).multiplyScalar(Math.cos(angle)).addScaledVector(up, Math.sin(angle));
/** To where its prey stands. */
const place = ({ at, lift }: Bite, { px, py, pz, x, y, z }: EnemyState, alpha: number): void => void at.set(lerp(px, x, alpha), lerp(py, y, alpha) + lift, lerp(pz, z, alpha));

export class Bites {
  /** For eyes that bear no flicker: lightning keeps one shape and is never white, and nothing jerks. */
  still = false;
  private flashed = NEVER;
  private readonly list: readonly Bite[] = Array.from({ length: MOST }, () => ({
    live: false, target: 0, at: new Vector3(), way: new Vector3(0, 0, 1), radius: 0.5, lift: 1, aside: 0, head: 0, hand: 1, strays: new Vector3(), body: undefined,
    opened: NEVER, first: NEVER, struck: NEVER, goes: NEVER, blows: 0, due: false, bare: false, white: false, lit: NEVER, turned: 0, seed: 0,
  }));
  private readonly head = newPrint('head');
  private readonly bolt = newPrint('vein');
  private readonly spray = newPrint('spray');
  private readonly blot = newPrint('blot');

  /** `root` is where the ronin stands. */
  constructor(private readonly root: Vector3) {
    const { blot, bolt, head, spray } = this;
    for (const print of [head, bolt, spray, blot]) print.tint.copy(FAMILY_COLORS.pierce);
    head.root = JAW[0];
    bolt.root = 0.03;
    spray.root = 0.04;
    head.sweeps = spray.sweeps = true;
  }

  /** Whether a head holds somebody. */
  holds(id: number, now: number): boolean {
    return this.list.some(({ goes, head, live, target }) => live && head > 0 && target === id && now < goes);
  }

  /** Whether somebody can be bitten. No shield is, and one head is enough for everybody. */
  private takes(prey: EnemyState, now: number): boolean {
    return shieldOf(prey) === 0 && !this.holds(prey.id, now);
  }

  /**
   * How far a head has to stoop to somebody, square to its way, if the point of its sword is there and its jaws still have to go
   * `rest` metres: all the way in the end, and less before that.
   */
  stoop(out: Vector3, prey: EnemyState, alpha: number, now: number, point: Vector3, flying: Flying, rest: number): Vector3 {
    if (rest >= AHEAD || flying.head === 0 || !this.takes(prey, now)) return out.set(0, 0, 0);
    const { way } = flying;
    const height = point.y + (rest * way.y) / Math.hypot(way.x, way.z);
    out.set(lerp(prey.px, prey.x, alpha), lerp(prey.py, prey.y, alpha) + liftOf(prey, alpha, height), lerp(prey.pz, prey.z, alpha)).sub(point);
    out.addScaledVector(beside(flying), out.dot(beside(flying)) * (TURNS - 1));
    return out.addScaledVector(way, -out.dot(way)).multiplyScalar(1 - smooth(0, AHEAD, rest));
  }

  /** A head comes to somebody and waits for the blow. `point` is where the point of its sword is. */
  open(prey: EnemyState, alpha: number, now: number, point: Vector3, flying: Flying): Bite | undefined {
    if (!this.takes(prey, now)) return undefined;
    const { born, hand, head, out, stoop, way } = flying;
    this.stoop(spot, prey, alpha, now, point, flying, 0);
    const bite = this.take(prey, alpha, now, point.y);
    // One that is born at its prey has nowhere to come from.
    if (born < now) bite.strays.copy(stoop).sub(spot);
    bite.way.copy(way);
    const wide = prey.radius + PAST;
    bite.aside = Math.max(-wide, Math.min(wide, spot.copy(point).sub(bite.at).dot(beside(bite)))) * (1 - TURNS);
    const room = Math.hypot(bite.at.x - this.root.x, bite.at.z - this.root.z) - SKIN * prey.radius - HIMSELF;
    bite.head = Math.min(LONGEST, head * GROWN, Math.max(SMALL, room / JAW[0]));
    bite.hand = hand;
    bite.body = out;
    return bite;
  }

  /** A blow falls, from a sword that flies at this height. Where no head waits for it, it is a bite of lightning and ink alone. Returns whether it is a white one. */
  strike({ dirX, dirZ, warded }: Hit, now: number, height: number, prey: EnemyState): boolean {
    // A head that has let go does not come back.
    const own = this.list.filter(({ due, goes, head, live, struck, target }) => live && target === prey.id && (due || now < goes || (head === 0 && now < struck + HOLDS)));
    // The one with a head waits for it.
    let bite = own.find(({ head }) => head > 0) ?? own[0];
    if (!bite) {
      bite = this.take(prey, 1, now, height);
      bite.way.set(dirX, 0, dirZ);
    }
    const first = bite.blows++ === 0;
    bite.bare ||= warded || prey.anim === 'windup';
    if (!bite.due) bite.white = first && !bite.bare && !this.still && now - this.flashed > WHITE;
    bite.due = true;
    if (!first || !bite.white) return false;
    this.flashed = now;
    return true;
  }

  /** Once a frame, before any stroke is drawn: keeps every head at its prey, and its body behind it. */
  follow(enemies: readonly EnemyState[], alpha: number, now: number): void {
    for (const bite of this.list) {
      if (!bite.live) continue;
      const prey = enemies.find(({ id }) => id === bite.target);
      // The dead go their own way.
      if (prey && prey.anim !== 'death') place(bite, prey, alpha);
      if (bite.due) {
        // Blows fall between two pictures. They count from the one in which they are first seen, for their first instant matters most.
        bite.due = false;
        if (bite.first === NEVER) bite.first = now;
        if (!this.still || bite.first === now) bite.turned = Math.random() * Math.PI * 2;
        bite.struck = now;
        bite.goes = bite.bare ? now : now + HOLDS;
        // Any other lightning begins with its second shape, a hair after that has come.
        bite.lit = bite.white ? now : now - SHAPES[1].from - 0.001;
      }
      if (bite.body && now < bite.goes + LEAVES) {
        // The body ends where it ended in flight, at the point of the sword, under the mane, and goes on with the head.
        neck.copy(bite.at).addScaledVector(bite.way, ahead(bite, now) - (LEAD * bite.head) / GROWN).addScaledVector(beside(bite), bite.aside).addScaledVector(bite.strays, stooping(now - bite.opened));
        bite.body.cut(neck, bite.way);
        bite.body.bend(neck, bite.way, BENDS);
        bite.body.record(now, neck, neck);
      }
      bite.live = now < Math.max(bite.goes + LEAVES, bite.first + SPRAY.wears[1], bite.struck + SHAPES[2].to);
    }
  }

  draw(inks: Inks, clear: Clear, camera: PerspectiveCamera, now: number): void {
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    up.setFromMatrixColumn(camera.matrixWorld, 1);
    for (const bite of this.list) {
      if (!bite.live) continue;
      if (bite.blows > 0) {
        if (!bite.bare) this.drawInk(bite, inks, clear, now);
        this.drawBolts(bite, inks, clear, now);
      }
      if (bite.head > 0) this.drawHead(bite, inks, clear, now);
    }
  }

  private drawInk({ at, first, head, radius, seed, way }: Bite, inks: Inks, clear: Clear, now: number): void {
    const { blot, spray } = this;
    const age = now - first;
    spray.at.copy(at).addScaledVector(way, 0.8 * radius);
    spray.way.copy(way);
    spray.size = (head > 0 ? SPRAY.led : SPRAY.alone) * lerp(0.3, 1, easeOut(age / SPRAY.thrown));
    spray.cover = 0.85;
    spray.seams = 1.4 * Math.exp(-9 * age);
    spray.worn = smooth(SPRAY.wears[0], SPRAY.wears[1], age);
    spray.seed = seed;
    clear.dim(spray, CLOSE.rest);
    inks.draw(spray);
    if (head > 0) return;
    blot.at.copy(at).addScaledVector(way, -SKIN * radius);
    turn(blot.way, seed * Math.PI * 2);
    blot.size = BLOT.size;
    blot.cover = 0.8;
    blot.pull = 1.5 * radius + 0.2;
    blot.worn = smooth(BLOT.wears[0], BLOT.wears[1], age);
    blot.seed = seed;
    clear.dim(blot, CLOSE.rest);
    inks.draw(blot);
  }

  private drawBolts({ at, bare, head, lit, radius, turned, way }: Bite, inks: Inks, clear: Clear, now: number): void {
    const { bolt } = this;
    const age = now - lit;
    const shape = this.still ? SHAPES[1] : SHAPES.find(({ from, to }) => age >= from && age < to);
    if (!shape || age >= SHAPES[2].to) return;
    const led = head > 0 && !bare;
    const count = led ? shape.count : ALONE.count;
    const size = shape.size * (led ? 1 : ALONE.size) * lerp(0.85, 1.15, clamp01(radius));
    bolt.at.copy(at).addScaledVector(way, -WOUND * radius);
    bolt.tint.copy(shape.tint);
    bolt.pull = 1.5 * radius + 0.3;
    bolt.worn = 0.9 * smooth(FADES, SHAPES[2].to, age);
    for (let i = 0; i < count; i++) {
      const chance = hash(turned * 9 + shape.from * 370 + i);
      turn(bolt.way, ((i + 0.8 * chance) / count) * Math.PI * 2 + turned + shape.from * 45);
      bolt.size = size * (0.6 + 0.6 * hash(chance * 91));
      bolt.cover = 0.5;
      bolt.fill = shape.fill;
      bolt.seed = chance;
      clear.dim(bolt, CLOSE.rest);
      inks.draw(bolt);
    }
  }

  private drawHead(bite: Bite, inks: Inks, clear: Clear, now: number): void {
    const { head } = this;
    const { aside, at, blows, first, hand, opened, radius, seed, strays, struck, way } = bite;
    const bitten = blows > 0;
    const loose = looseness(bite, now);
    const kick = blows > 1 && !this.still ? KICK.far * Math.exp(-KICK.back * (now - struck)) : 0;
    head.at.copy(at).addScaledVector(way, ahead(bite, now) + kick).addScaledVector(beside(bite), aside).addScaledVector(strays, stooping(now - opened));
    head.way.copy(way);
    head.hand = hand;
    head.size = bite.head * lerp(1 / GROWN, 1, smooth(0, 0.03, now - opened)) * (bitten ? 1 + 0.06 * Math.exp(-18 * (now - struck)) : 1);
    head.shut = lerp(AGAPE, 1, bitten ? clamp01((now - first) / SNAPS) ** 2 : loose);
    head.cover = 0.94;
    head.seams = bitten ? 1 + 1.4 * Math.exp(-12 * (now - struck)) : 1.7;
    head.pull = 1.5 * radius + 0.4;
    head.worn = loose;
    head.seed = seed;
    clear.dim(head, CLOSE.head);
    inks.draw(head);
  }

  /** A free one, or the oldest. */
  private take(prey: EnemyState, alpha: number, now: number, height: number): Bite {
    let bite = this.list[0];
    for (const other of this.list) {
      if (!other.live) {
        bite = other;
        break;
      }
      if (other.opened < bite.opened) bite = other;
    }
    bite.strays.set(0, 0, 0);
    Object.assign(bite, { live: true, target: prey.id, radius: prey.radius, lift: liftOf(prey, alpha, height), aside: 0, head: 0, hand: 1, body: undefined, opened: now, first: NEVER, struck: NEVER, goes: now + WAITS, blows: 0, due: false, bare: false, white: false, lit: NEVER, seed: Math.random() });
    place(bite, prey, alpha);
    return bite;
  }
}
