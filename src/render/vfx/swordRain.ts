/**
 * What Vạn Kiếm Quy Tông is made of, in a run and in the open world: swords of light that rise in rings, rain down and stream
 * together, the way the great one falls that they become, and the ink of its fall.
 *
 * Where each of them is follows from the time since he raised his hand, so they keep step with the blows, which fall when
 * MYRIAD says.
 */
import { Vector3 } from 'three';
import { MYRIAD } from '../../game/config';
import type { Bearing } from '../actors/greatSword';
import { clamp01, easeOut, hash, lerp, rand, smooth, type Range } from './math';
import type { Phantoms } from './phantoms';
import { COLORS } from './shading';
import type { SparkRecipe, Sparks } from './sparks';
import { mirror, type Stamps } from './stamps';
import type { Walls } from './walls';

const TAU = Math.PI * 2;
export const { beats, every, from: STARTS } = MYRIAD.rain;
/** Where the point of a sword of light is, before its size. */
const TIP = 1.46;
/** All of them have the one shape in the model of the great sword, and it counts as the first family. */
export const ONLY = 'slash';

/** They come up one after the other, from as deep as they are long, and take this many seconds to their place. */
const RISE = { from: 0.1, spread: 0.55, takes: 0.62, depth: 1.9 };
/** Rings that turn against each other: how wide, how high, how fast. */
const RINGS = [
  { radius: 2.6, height: 5.1, spin: 0.95 },
  { radius: 4.3, height: 4.2, spin: -0.7 },
  { radius: 6, height: 3.2, spin: 0.5 },
] as const;
/** Seconds before it leaves in which a sword turns to its prey and draws back, and those of its flight. */
const AIM = 0.26;
const FLIGHT = 0.22;
/** They fly in an arc and come down steeply: this share of the way to the spot is behind them where it bends. */
const BEND = { ahead: 0.72, lift: 0.9 };
/** The last of a beat strikes this much later than the first. */
const RAGGED = 0.12;
/** How far round its prey it may come down, and how deep it sinks. */
const STRIKE = { around: 1.1, buried: 0.3 };
/** One in so many falls where there is nobody. */
const ASTRAY = 4;
/** They leave one after the other for the great one, and wind round it on their way. */
const STREAM = { spread: 0.17, takes: 0.42, winds: 2.6, height: 5.4 };

/** The great sword: how large, how high its point hangs, how long it takes to form, draw back and fall, how deep it sinks and how long it stands. */
export const GREAT = { size: 4.5, hangs: 2.7, forms: 0.42, draws: 0.9, drop: 0.15, sinks: 1.05, stands: 1.15, goes: 0.6 };
/** Seconds after which there is nothing left to see. */
export const OVER = MYRIAD.falls + GREAT.stands + GREAT.goes + 0.1;

/** The ink of its fall. For the radius of the blow: how wide the crowns of water are, how wide the ink runs and how long the cracks are. */
const INKED = { crowns: [1.5, 1.05], swirl: 2.5, veins: 11, reach: [0.8, 1.35] } as const;

const SPRAY: SparkRecipe = { kind: 'drop', life: [0.35, 0.8], size: [0.03, 0.075], speed: [0.6, 2.6], spread: 0.6, lift: [2.4, 5.4], scatter: 0.3, drag: 0.4, gravity: 13, glow: 0.9, cover: 0.45 };
const CHIPS: SparkRecipe = { kind: 'spark', life: [0.14, 0.34], size: [0.045, 0.09], speed: [2, 7], spread: 0.8, lift: [1.5, 5], drag: 3.5, gravity: 9, glow: 2.2, cover: 0.45 };

/** Somebody a sword may come down on. */
export interface Prey {
  x: number;
  z: number;
  radius: number;
}
/** Where those come down that have no prey: around him or around the place. */
export interface Lone {
  at: 'heart' | 'place';
  far: Range;
}

/** What a sword does not lose from frame to frame. */
interface Sword {
  beat: number;
  ring: (typeof RINGS)[number];
  angle: number;
  size: number;
  /** Seconds since he raised his hand at which it leaves the water, its ring, and the ground. */
  born: number;
  leaves: number;
  returns: number;
  /** Where it strikes, and from where it comes. Known once it aims. */
  aimed: boolean;
  struck: boolean;
  readonly spot: Vector3;
  readonly start: Vector3;
  /** Where its way bends down. */
  readonly bend: Vector3;
}

const grip = new Vector3();
const next = new Vector3();
const along = new Vector3();
const to = new Vector3();
const side = new Vector3();
const view = new Vector3();

export class SwordRain {
  /** Where he stands, and where the great sword comes down. */
  readonly heart = new Vector3();
  readonly place = new Vector3();
  private readonly swords: Sword[];

  constructor(
    private readonly host: Pick<Phantoms, 'show'>,
    private readonly sparks: Pick<Sparks, 'burst'>,
    private readonly count: number,
  ) {
    this.swords = Array.from({ length: count }, (_, i) => {
      const beat = i % beats;
      const k = Math.floor(i / beats);
      return {
        beat,
        ring: RINGS[k % RINGS.length],
        angle: 0,
        size: 1,
        born: 0,
        leaves: STARTS + beat * every - FLIGHT + (RAGGED * k * beats) / count,
        returns: MYRIAD.gathers + STREAM.spread * hash(i * 1.7),
        aimed: false,
        struck: false,
        spot: new Vector3(),
        start: new Vector3(),
        bend: new Vector3(),
      };
    });
  }

  begin(x: number, z: number): void {
    this.heart.set(x, 0, z);
    this.place.copy(this.heart);
    this.swords.forEach((s, i) => {
      const nth = Math.floor(i / beats / RINGS.length) + (s.beat * RINGS.length) / this.count;
      s.angle = nth * TAU * 0.618034 * 3 + rand(0, 0.12);
      s.size = rand(0.85, 1.15);
      s.born = RISE.from + RISE.spread * Math.random();
      s.aimed = s.struck = false;
    });
  }

  /** Lets the swords of every beat aim whose time has come. `preyOf` says whom they may choose from. */
  aim(since: number, preyOf: (beat: number) => readonly Prey[], lone: Lone): void {
    if (since >= MYRIAD.gathers) return;
    for (let beat = 0; beat < beats; beat++)
      if (since >= STARTS + beat * every - FLIGHT - AIM && !this.swords[beat].aimed) this.share(beat, preyOf(beat), lone);
  }

  /** Shares the swords of a beat out among those whom it strikes. */
  private share(beat: number, prey: readonly Prey[], { at, far: [least, most] }: Lone): void {
    let nth = Math.floor(rand(0, prey.length));
    let k = 0;
    for (const s of this.swords) {
      if (s.beat !== beat) continue;
      const angle = rand(0, TAU);
      const goal = prey.length > 0 && k++ % ASTRAY !== 0 ? prey[nth++ % prey.length] : null;
      const far = goal ? goal.radius * 0.6 + STRIKE.around * Math.sqrt(Math.random()) : rand(least, most);
      s.spot.set((goal ?? this[at]).x + Math.sin(angle) * far, 0, (goal ?? this[at]).z + Math.cos(angle) * far);
      s.aimed = true;
      this.hang(s, s.leaves, s.start);
      // From here on this is where its point is.
      s.start.y += 0.3;
      s.bend.lerpVectors(s.start, s.spot, BEND.ahead).setY(s.start.y + BEND.lift);
    }
  }

  /** Draws all of them as they are so many seconds after he raised his hand. `rests`: how much light those have that wait in their ring
   * or stick in the ground, so that the ones on their way can be told from them. */
  draw(since: number, eye: Vector3, light = 1, rests = 1): void {
    for (const s of this.swords) this.show(s, since, eye, light, rests);
  }

  /** Where a sword hangs in its ring at a time. */
  private hang(s: Sword, t: number, out: Vector3): Vector3 {
    const angle = s.angle + s.ring.spin * t;
    return out.set(this.heart.x + Math.sin(angle) * s.ring.radius, s.ring.height + 0.12 * Math.sin(t * 2.6 + s.angle * 3), this.heart.z + Math.cos(angle) * s.ring.radius);
  }

  private show(s: Sword, t: number, eye: Vector3, light: number, rests: number): void {
    if (t < s.born) return;
    let power = 0.8 * rests;
    let gone = 0;
    if (t < s.leaves) {
      this.hang(s, t, grip);
      along.set(0, 1, 0);
      const up = (t - s.born) / RISE.takes;
      if (up < 1) {
        // Out of the water beneath its place, point first.
        grip.y = lerp(-RISE.depth, grip.y, easeOut(up, 2.4));
        power = lerp(1.7, 0.8, clamp01(up)) * rests;
        gone = 0.55 * (1 - smooth(0, 0.6, up));
      }
      if (s.aimed) {
        const turned = smooth(s.leaves - AIM, s.leaves, t);
        to.subVectors(s.bend, s.start).normalize();
        along.lerp(to, turned);
        // Straight down is the opposite of up: past the middle there would be no direction left.
        if (along.lengthSq() < 0.05) along.set(to.x || 1, 0, to.z);
        along.normalize();
        // It turns about its middle and ends with its point where the flight begins.
        grip.addScaledVector(along, -TIP * 0.5 * s.size * turned).addScaledVector(to, -0.5 * Math.sin(Math.PI * turned));
        grip.y += TIP * 0.5 * s.size * turned * (1 - turned);
        power = lerp(power, 1.4, turned);
      }
    } else if (t < s.returns) {
      const flown = (t - s.leaves) / FLIGHT;
      if (flown < 1) {
        const run = flown * (0.55 + 0.45 * flown);
        const rest = 1 - run;
        // A parabola, and the way it looks.
        next.copy(s.start).multiplyScalar(rest * rest).addScaledVector(s.bend, 2 * run * rest).addScaledVector(s.spot, run * run);
        along.subVectors(s.bend, s.start).multiplyScalar(rest).addScaledVector(to.subVectors(s.spot, s.bend), run).normalize();
        grip.copy(next).addScaledVector(along, -TIP * s.size * lerp(0.5, 1, run));
        power = 1.7;
      } else {
        along.subVectors(s.spot, s.bend).normalize();
        to.copy(s.spot).addScaledVector(along, STRIKE.buried - TIP * s.size);
        if (!s.struck) this.land(s);
        // It quivers in the ground, and its light sinks.
        const age = t - s.leaves - FLIGHT;
        grip.copy(to);
        along.x += 0.09 * Math.exp(-age * 9) * Math.sin(age * 70);
        along.normalize();
        power = 0.62 * rests + 1.1 * Math.exp(-age * 8);
      }
    } else {
      const way = (t - s.returns) / STREAM.takes;
      if (way >= 1) return;
      this.stream(s, way, grip);
      this.stream(s, Math.min(1, way + 0.03), next);
      along.subVectors(next, grip).normalize();
      // So many of them in one place are bright enough by themselves.
      power = lerp(0.9, 1.1, way) * Math.sqrt(rests);
      gone = smooth(0.72, 1, way);
    }
    side.crossVectors(along, view.subVectors(eye, grip)).normalize();
    this.host.show(ONLY, grip, along, side, s.size, COLORS.soul, power * light, 0.3 * Math.min(1, power) * light, gone);
  }

  /** On the way from where it stuck into the body of the great one, winding round it. */
  private stream(s: Sword, way: number, out: Vector3): Vector3 {
    const { place } = this;
    const dx = s.spot.x - place.x;
    const dz = s.spot.z - place.z;
    const run = way * way * (3 - 2 * way);
    const radius = Math.hypot(dx, dz) * (1 - run) ** 1.3;
    const angle = Math.atan2(dx, dz) + STREAM.winds * run * (s.beat % 2 ? 1 : -1);
    return out.set(place.x + Math.sin(angle) * radius, lerp(0.4, STREAM.height + s.size * 2, run ** 0.8), place.z + Math.cos(angle) * radius);
  }

  private land(s: Sword): void {
    s.struck = true;
    const { x, z } = s.spot;
    this.sparks.burst(SPRAY, 3, x, 0.02, z, 0, 0.8, 0, COLORS.slash);
    this.sparks.burst(CHIPS, 2, x, 0.15, z, 0, 0.7, 0, COLORS.soul);
  }
}

export const newBearing = (): Bearing => ({ x: 0, y: 0, z: 0, size: GREAT.size, here: 0, glow: 1, flame: 0, heat: 0, whirl: 0 });
/** How the great sword stands above its place or in it. False while there is none. */
export function greatAt(t: number, place: Vector3, out: Bearing): boolean {
  const { falls } = MYRIAD;
  const forms = falls - GREAT.drop - GREAT.forms - 0.06;
  if (t < forms || t > falls + GREAT.stands + GREAT.goes) return false;
  const born = clamp01((t - forms) / GREAT.forms);
  const drop = dropped(t);
  const left = clamp01((t - falls - GREAT.stands) / GREAT.goes);
  const after = Math.max(0, t - falls);
  out.x = place.x;
  out.z = place.z;
  // It draws back before it falls, and shudders where it stands.
  out.y = t < falls ? lerp(GREAT.hangs + GREAT.draws * smooth(0.4, 1, born), -GREAT.sinks, drop * drop) : -GREAT.sinks + 0.05 * Math.exp(-after * 7) * Math.sin(after * 60);
  out.size = GREAT.size * (0.72 + 0.28 * easeOut(born, 2));
  out.here = Math.min(born ** 0.7, 1 - left);
  out.glow = 1.8 + 1.6 * Math.exp(-after * 3.4) * (t < falls ? 0.5 : 1);
  out.flame = t < falls ? 0.25 + 0.4 * drop : 0.5 * Math.exp(-after * 3);
  // It comes out of the light white-hot, and is black steel from then on.
  out.heat = 1.6 * (1 - smooth(0.3, 0.75, born)) + 0.3 * (t < falls ? 0 : Math.exp(-after * 9));
  out.whirl = 1 - smooth(0, 0.7, after);
  return true;
}
/** How much of its fall is behind it, 0 to 1. */
export const dropped = (t: number) => clamp01((t - MYRIAD.falls + GREAT.drop) / GREAT.drop);

/** Water, or dust, that stands up around a place in a crown. */
export function crown(walls: Pick<Walls, 'add'>, now: number, x: number, z: number, radius: number, height: number, life: number, delay: number, power = 1): void {
  const wall = walls.add('crown', now, life, x, 0, z);
  wall.born += delay;
  wall.from = radius * 0.5;
  wall.to = radius * 1.25;
  wall.height = height;
  wall.lean = 0.45;
  wall.tint.copy(COLORS.slash);
  wall.power = 0.85 * power;
  wall.cover = 0.5 * power;
}

/** Ink runs round the place, light breaks out of the cracks, and the ground stands up in crowns. Without `rings` nothing runs round it. */
export function inkFall(stamps: Pick<Stamps, 'add'>, now: number, x: number, z: number, radius: number, share = 1, rings = true): void {
  const turn = rand(0, TAU);
  if (rings) {
    const swirl = stamps.add('swirl', now, 1.5, x, 0.05, z, radius * INKED.swirl);
    swirl.faces = false;
    swirl.print.flat = true;
    swirl.print.way.set(Math.cos(turn), 0, Math.sin(turn));
    swirl.starts = 0.4;
    swirl.grows = 0.22;
    swirl.wears = 0.4;
    swirl.cover *= share;
    swirl.seams = share;
    swirl.near = 0.5;
    swirl.print.tint.copy(COLORS.soul);
  }
  for (let i = 0; i < INKED.veins; i++) {
    const angle = turn + ((i + rand(-0.3, 0.3)) / INKED.veins) * TAU;
    const vein = stamps.add('vein', now, 1.3, x, 0.055, z, radius * rand(INKED.reach[0], INKED.reach[1]));
    vein.faces = false;
    vein.print.flat = true;
    vein.print.root = 0.03;
    vein.print.hand = i % 2 ? 1 : -1;
    vein.print.way.set(Math.cos(angle), 0, Math.sin(angle));
    vein.starts = 0.3;
    vein.grows = 0.14;
    vein.wears = 0.5;
    vein.cover = 0.6 * share;
    vein.fill = 2.4 * share;
    vein.cools = 2;
    vein.near = 0.6;
    vein.print.tint.copy(COLORS.soul);
  }
  INKED.crowns.forEach((wide, i) => {
    const wave = stamps.add('crown', now + i * 0.06, 0.95, x, 0.02, z, radius * wide);
    wave.stands = 0.605;
    wave.print.hand = -1;
    wave.starts = 0.25;
    wave.grows = 0.2;
    wave.wears = 0.3;
    wave.cover *= share;
    wave.seams = 1.5 * share;
    wave.fill = 0.2 * share;
    wave.near = 0.4;
    wave.print.tint.copy(COLORS.soul);
    if (i) mirror(wave);
  });
}
