/**
 * With the flag `seal_real`: what the circles of the player's own are made of. She does not draw on the ground, she cuts into it. The brush
 * goes round, ink runs into the grooves behind it, light wells up in them, and low stones rise along the rim one after the other. They tell
 * how long it still burns: whenever a part of its time is over, some of them go back into the ground. With every beat the bands of the plate
 * turn on by one figure, like a lock, and a wave of light runs out of the star in the middle.
 *
 * Where a circle lies, how far it reaches and when it beats is told by worldSeals.ts and worldSealSkills.ts, whose circles these are.
 */
import { Color } from 'three';
import { grand, skills } from '../../../world/crafts/seal';
import { offset, type Point } from '../../../world/shore';
import type { Carved } from '.';
import { hash, lerp, rand, smooth } from '../math';
import { newPlate } from '../plates';
import type { Throw } from '../rocks';
import type { Stone } from '../stones';

const TAU = Math.PI * 2;
/** Metres from the middle: where the plate of a small array ends and where that of a great one does, and where the stones stand. */
const PLATE = { small: 3.03, great: 5.04 } as const;
const RIM = { small: { at: 3.1, many: 24, long: 0.52, high: 0.17, deep: 0.2 }, great: { at: 5.14, many: 24, long: 0.94, high: 0.26, deep: 0.27 } } as const;
/** The tall ones of a great array, which come up with the drum, three with every stroke of it, and are driven back by the blow. */
const TALL = { many: 12, at: 4.72, long: 0.62, high: 1.24, deep: 0.24, drums: [12, 17, 21, 24], rises: 6, falls: 3 } as const;
/** How far the bands turn with a beat, in twelfths of the way round: half a bird's flight, two teeth, and so on for those of a great array. */
const STEPS = [0.5, -1 / 3, 1 / 3, -0.5] as const;
/** Seconds in which they do, and in which the wave has reached the rim. */
const TURNS = 0.24;
const RUNS = 0.42;
/** Seconds in which a stone comes up or goes down. */
const RISES = 0.14;
/** No light stops anywhere on the plate. */
const ALL = 9;

/** Goes a little too far and comes back, as something heavy does that falls into its place. */
const settles = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2);
const DUST = new Color('#c2beb2');
const INSIDE = new Color('#a59b8a');
const HAZE = new Color('#b9c6c4');
const grit: Throw = { size: [0.012, 0.04], out: [0.5, 2.2], up: [1.2, 3], life: [0.7, 1.3], turns: [2, 6] };

/** What has to be known of a circle, see worldSeals.ts. */
export interface Ring extends Point {
  radius: number;
  born: number;
  beat: number;
  beats: number;
  left: number;
  share: number;
  size?: number;
  lit?: number;
  outer?: number;
  struck?: number;
  /** Its light goes back to the middle, and what is cut stays. */
  keeps?: boolean;
  /** Which way the brush set down. */
  face?: number;
}
/** A stone inside of it that jumps, and when. */
type Jump = { stone: Stone; born: number; life: number; high: number; leans: number; turns: number; yaw: number };
/** A plate that nobody holds any more: what is left of a circle, or a stamp. */
export type Rest = Point & {
  face: number;
  size: number;
  to: number;
  tint: Color;
  born: number;
  life: number;
  power: number;
  /** How quickly the light in it dies, and seconds in which it opens from the middle. */
  cools: number;
  opens: number;
  strong: number;
};

export class Rings {
  /** How much of a flash whoever looks at it can bear, 0 to 1. */
  flash = 1;
  private readonly plate = newPlate(new Color());
  private readonly tint = new Color();
  private readonly pool: Stone[] = [];
  private used = 0;
  private jumps: Jump[] = [];
  private rests: Rest[] = [];

  constructor(
    private readonly carved: Carved,
    /** On a weak machine there is half of everything. */
    readonly plain: boolean,
  ) {}
  get ready() {
    return this.carved.ready;
  }
  clear() {
    this.jumps = [];
    this.rests = [];
  }
  /** A wave of light is as strong as it may be. */
  private get wave() {
    return 0.35 + 0.65 * this.flash;
  }

  /** For this frame only. */
  stand(p: Point, way: number, far: number, seed: number, out: number, { long, high, deep }: { long: number; high: number; deep: number }, tint: Color, below: number, lit = 0, tall = false, leans = 0) {
    if (out <= 0.004) return;
    const stone = (this.pool[this.used++] ??= { x: 0, z: 0, yaw: 0, long: 1, high: 1, deep: 1, out: 0, kind: 'low', seed: 0, leans: 0, tint: new Color(), below: 0, lit: 0 });
    Object.assign(stone, offset(p, way, far), { yaw: way, long, high, deep, out, kind: tall ? 'tall' : 'low', seed, leans, below, lit });
    stone.tint.copy(tint);
    this.carved.stones.draw(stone);
  }

  /** A circle, for this frame. `drawn`: seconds that the brush needs, and `lead` how many of them ink is ahead of light. */
  circle(c: Ring, colour: Color, now: number, still: boolean, drawn: number, lead: number) {
    const { size = 1, lit = 1, face = 0, keeps } = c,
      outer = c.outer ?? (c.radius >= grand.radius ? 1 : 0);
    if (size < 0.05 && !keeps) return;
    const age = now - c.born,
      ink = Math.min(1, age / (drawn - lead)),
      light = Math.min(1, Math.max(0, age - lead) / (drawn - lead)),
      struck = c.struck ?? -Infinity,
      since = now - Math.max(c.beat, struck),
      closed = light >= 1,
      told = Math.max(1, c.beats),
      gone = c.left < told ? Math.min(1, now - c.beat) : 0,
      left = closed ? Math.max(0.02, (c.left + 1 - gone) / told) : 1,
      beaten = closed ? told - c.left : 0,
      strong = struck >= c.beat ? 2.4 : beaten <= 1 ? 1.6 : 0.75,
      reach = lerp(PLATE.small, PLATE.great, outer),
      whole = size >= 0.999,
      { plate } = this;
    const turned = still ? 0 : Math.max(0, beaten - 1 + settles(since / TURNS));
    plate.turns.set(STEPS[0] * turned, STEPS[1] * turned, STEPS[2] * turned, STEPS[3] * turned);
    plate.tint.copy(colour);
    Object.assign(plate, {
      ...{ x: c.x, z: c.z, size: 1, yaw: face, core: whole ? ALL : Math.max(0.05, size * reach), to: whole || keeps ? reach : size * reach, share: 1, deep: keeps ? 1 : smooth(0.05, 0.5, size) },
      ...{ ink, lit: light, left, wakes: closed ? 0.3 + 0.7 * Math.exp(-since * 3.4) : 0.8, power: (closed ? 0.8 + 0.35 * Math.exp(-since * 3.2) : 1) * lit * this.wave * c.share },
      ...{ wave: 0.2 + (since / RUNS) * reach, strong: closed && whole ? strong * Math.exp(-since * 2.6) * this.flash : 0, rim: RIM.small.high * smooth(0.7, 1, size) * ink },
    });
    this.carved.plates.draw(plate);
    // The stones come up behind the light and go down with the time that is left.
    const up = (at: number) => settles((age - lead - at * (drawn - lead)) / RISES),
      under = smooth(0.72, 1, size),
      jolt = closed ? 0.18 * Math.exp(-since * 9) : 0;
    const row = ({ at, many, long, high, deep }: (typeof RIM)[keyof typeof RIM], share: number, first: number) => {
      for (let i = 0; i < many; i += this.plain ? 2 : 1) {
        const part = (i + 0.5) / many,
          stays = closed ? 1 - smooth(left - 0.004, left + 0.03, part) : 1,
          out = high * (0.7 + 0.6 * hash(i * 7.3 + first)) * up(part) * under * share * stays;
        this.stand(c, face + part * TAU, at, i + first, out + (stays > 0.5 ? jolt * high * under * share : 0), { long: long * (0.8 + 0.3 * hash(i + first)), high: high * 1.7, deep }, colour, 1.1 * plate.power * stays * (whole ? 1 : 0.3));
      }
    };
    if (outer < 0.98) row(RIM.small, 1 - outer, 0);
    if (outer > 0.02) row(RIM.great, smooth(0.6, 1, outer), 40);
  }

  /** Đại Trận: how far the tall stones have come up in this frame. They come with the drum, stand still, and the blow drives them in. */
  tall(at: Point, face: number, frame: number, here: number, colour: Color) {
    const strikes = skills.grand.marks.hits[0];
    if (here <= 0 || frame > strikes + 12) return;
    const each = TALL.many / TALL.drums.length;
    for (let i = 0; i < TALL.many; i++) {
      const nth = Math.floor(i / each),
        h = hash(i * 3.1 + 2),
        rises = settles((frame - TALL.drums[nth]) / TALL.rises),
        falls = smooth(strikes - 1, strikes - 1 + TALL.falls, frame),
        high = TALL.high * (0.86 + 0.24 * h);
      this.stand(at, this.foot(face, nth, i % each), TALL.at, i, high * rises * (1 - falls) * here, { long: TALL.long, high: high * 1.02, deep: TALL.deep }, colour, 1.5 * this.wave, 0.9 + 0.6 * smooth(24, strikes, frame), true, 0.05 + 0.05 * h);
    }
  }
  /** Three that stand apart from one another come with one stroke of the drum. */
  private foot(face: number, drum: number, i: number) {
    return face + ((i * TALL.drums.length) / TALL.many + drum / TALL.many) * TAU + 0.13;
  }
  *feet(at: Point, face: number, drum: number): Generator<Point & { way: number }> {
    for (let i = 0; i < TALL.many / TALL.drums.length; i++) {
      const way = this.foot(face, drum, i);
      yield { ...offset(at, way, TALL.at), way };
    }
  }

  private of(tint: Color) {
    return this.tint.copy(tint).multiplyScalar(this.carved.pale);
  }
  /** Dust that a stone pushes away as it comes up or goes down, and what crumbles off it. */
  puff({ x, z }: Point, size: number, delay = 0, many = 3) {
    const { carved } = this;
    if (carved.wet(x, z)) return;
    carved.smoke.add('slam', x, 0, z, { size, life: 0.9, delay, tint: this.of(DUST), cover: 0.6, from: 0.05, pace: 0.55, flip: Math.random() < 0.5 });
    if (many) carved.rocks.add(grit, this.plain ? many >> 1 : many, x, z, 0, Math.PI, this.of(INSIDE), { scale: 1, delay, around: 0.25, clumps: 3 });
  }
  /** Mist that comes out of a groove, with the light of the groove in it. */
  mist({ x, z }: Point, size: number, glow: Color, power: number, delay = 0, life = 1.5, cover = 0.42) {
    this.carved.smoke.add('mist', x, 0.03, z, { size, life, delay, tint: this.of(HAZE), cover, from: 0.14, pace: 0.7, flip: Math.random() < 0.5, glow: { tint: glow, power: power * this.wave } });
  }
  /** So many of them round a circle, not evenly. `over`: seconds that lie between the first and the last. */
  veil(c: Point, radius: number, face: number, many: number, size: number, glow: Color, power: number, over = 0, delay = 0) {
    if (this.plain) many = Math.ceil(many / 2);
    for (let i = 0; i < many; i++) {
      const part = (i + rand(0.2, 0.8)) / many;
      this.mist(offset(c, face + part * TAU, radius), size * rand(0.75, 1.15), glow, power, delay + part * over, rand(1.2, 1.8));
    }
  }

  /** Ink that stands up out of a ring in the ground, here higher and there lower, and `lit` from below. It is lower on the side of whoever
   * looks at it, and falls apart from there. */
  curtain(c: Point, radius: number, face: number, many: number, high: number, glow: Color, lit: number, delay = 0, leans = 0.3) {
    if (this.plain) many = Math.ceil(many / 2);
    const eye = this.carved.eye(c);
    for (let i = 0; i < many; i++) {
      const a = face + ((i + rand(0.15, 0.85)) / many) * TAU,
        up = high * rand(0.55, 1.15) * (0.8 - 0.35 * Math.cos(a - eye)),
        t = Math.PI / 2 - leans * rand(0.4, 1.3),
        { x, z } = offset(c, a, radius);
      if (this.carved.wet(x, z)) continue;
      this.carved.smoke.add('lash', x, -0.1, z, { way: { x: Math.sin(a) * Math.cos(t), y: Math.sin(t), z: Math.cos(a) * Math.cos(t) }, size: up / 3.6, life: rand(0.55, 0.8), delay: delay + rand(0, 0.03), tint: this.of(HAZE), wet: 1, cover: 0.95, from: 0.32, to: 0.8, pace: 0.6, flip: Math.random() < 0.5, glow: { tint: glow, power: lit * this.wave } });
    }
  }
  /** What the array has held goes up in steps, highest in the middle: `share` of it was left. */
  crown(c: Point, radius: number, share: number, glow: Color) {
    const high = 2.2 + 2.6 * share;
    this.curtain(c, 0.6, 0, 6, high, glow, 1.6, 0, 0.1);
    this.curtain(c, radius * 0.45, 0.5, 6, high * 0.62, glow, 1.3, 1 / 60, 0.3);
    if (share > 0.3) this.curtain(c, radius * 0.75, 0, 3 + Math.round(5 * share), high * 0.38, glow, 1.1, 2 / 60, 0.45);
  }

  /** A block of the ground that jumps where it is and falls back, `after` seconds from now. */
  jump({ x, z }: Point, way: number, high: number, after: number, now: number, colour: Color, long = 0.5) {
    if (this.carved.wet(x, z)) return;
    const stone: Stone = { x, z, yaw: way, long, high: rand(0.13, 0.22), deep: long * rand(0.55, 1.1), out: 0, kind: 'broken', seed: Math.floor(Math.random() * 50), leans: 0, tint: colour.clone(), below: 0, lit: 0 };
    this.jumps.push({ stone, born: now + after, life: 0.24 + 0.5 * Math.sqrt(high), high: high + 0.06, leans: rand(0.25, 0.7) * (Math.random() < 0.5 ? 1 : -1), turns: rand(-0.8, 0.8), yaw: way });
    if (this.jumps.length > 60) this.jumps.shift();
  }

  /** What stays of a circle: `spent` all at once, or run dry. */
  leaves(c: Ring, colour: Color, now: number, spent: boolean) {
    this.rest({ x: c.x, z: c.z, face: c.face ?? 0, size: 1, to: c.radius >= grand.radius ? PLATE.great : PLATE.small, tint: colour.clone(), born: now, life: spent ? 1.9 : 1, power: spent ? 1.2 : 0.35, cools: spent ? 2.4 : 3, opens: 0, strong: spent ? 2.6 : 0 });
  }
  rest(rest: Rest) {
    this.rests.push(rest);
    if (this.rests.length > 8) this.rests.shift();
  }

  /** Once a frame. */
  draw(now: number) {
    this.used = 0;
    this.rests = this.rests.filter(({ born, life }) => now < born + life);
    const { plate } = this;
    for (const { x, z, face, size, to, tint, born, life, power, cools, opens, strong } of this.rests) {
      const t = now - born;
      if (t < 0) continue;
      plate.turns.set(0, 0, 0, 0);
      plate.tint.copy(tint);
      const open = opens ? Math.min(1, t / opens) : 1;
      Object.assign(plate, { x, z, size, yaw: face, core: ALL, to: to * (0.25 + 0.75 * open), share: 1 - smooth(life * 0.5, life, t), deep: 1, ink: 1, lit: 1, left: 1, wakes: Math.exp(-t * cools * 0.6), power: power * Math.exp(-t * cools) * this.wave, wave: 0.1 + (t / 0.34) * to, strong: strong * Math.exp(-t * 4) * this.flash, rim: 0 });
      this.carved.plates.draw(plate);
    }
    this.jumps = this.jumps.filter(({ born, life }) => now < born + life);
    for (const { stone, born, life, high, leans, turns, yaw } of this.jumps) {
      const t = (now - born) / life;
      if (t <= 0) continue;
      // Up at once, and down as things fall.
      stone.out = high * (t < 0.22 ? Math.sin((t / 0.22) * Math.PI * 0.5) : 1 - ((t - 0.22) / 0.78) ** 2);
      stone.leans = leans * Math.sin(Math.min(1, t * 1.25) * Math.PI);
      stone.yaw = yaw + turns * t;
      stone.below = 0.7 * (1 - t) * this.wave;
      this.carved.stones.draw(stone);
    }
  }
}
