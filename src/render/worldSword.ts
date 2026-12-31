import { Vector3, type Color, type PerspectiveCamera } from 'three';
import { ISSEN, MYRIAD, WHEEL } from '../game/config';
import type { Family } from '../world/build';
import { felt, flash, myriad, skills, stages, wheel } from '../world/crafts/sword';
import { secondsOf, type Marks } from '../world/frames';
import type { Effect, Kind } from '../world/protocol';
import { distance, offset, toward, type Point } from '../world/shore';
import { stance } from '../world/stances';
import type { Environment } from './environment';
import { longCut, type Strip } from './vfx/cuts';
import { arrive, drawBack, leave, meet, type Lunge } from './vfx/lunge';
import { clamp01, easeOut, hash, lerp, rand, smooth } from './vfx/math';
import { Pen } from './vfx/pens';
import { whose } from './vfx/pool';
import { STAR, WARNS } from './vfx/seals';
import { HAND } from './vfx/hands';
import { COLORS, INK } from './vfx/shading';
import type { SparkRecipe } from './vfx/sparks';
import { STROKE } from './vfx/strokes';
import { beats, crown, dropped, GREAT, greatAt, inkFall, newBearing, ONLY, OVER, STARTS, SwordRain } from './vfx/swordRain';
import { beside } from './worldFists';
import type { WorldKit } from './worldKit';
import type { Bend } from './worldLens';

/** What the view knows and the events do not say. */
export interface Field {
  /** Where somebody is drawn now, if he is. */
  where(id: string): Readonly<Vector3> | undefined;
  /** Everybody he can strike. */
  foes(): Iterable<Point & { id: string; kind: Kind }>;
  /** Which way he is drawn to look. Whatever is asked for without a name is the player himself. */
  face(id: string): number | undefined;
  /** His left and his right hand, until somebody else's are asked for. */
  hands(id: string): readonly [Vector3, Vector3] | undefined;
  /** The tip of the brush in her right hand. */
  tip?(id: string): Vector3 | undefined;
  /** The two that fly around the player himself. */
  pair(): readonly Family[];
  /** The two systems he fights with, whatever his calling. */
  systems(): readonly Family[];
  /** What he does shakes the view, and goes that way. */
  shaken(shake: NonNullable<Marks['shake']>, face: number): void;
  /** Whoever stands here is struck, and his outline is lit in this colour for a moment. */
  lit?(at: Point, tint: Color): void;
  /** Something great of his own is on its way, or has been broken off, and how it goes off: see worldLens.ts. */
  hush?(deep: number): void;
  gives?(kind: Bend, at: Point, to: Point, strength: number, back?: number): void;
}
/** Takes the real ones of his own along, see worldBlades.ts. */
type Blades = { track(family: Family, at: Vector3, direction: Vector3, phase?: 'flight' | 'wheel'): void };

const spray: SparkRecipe = { kind: 'drop', life: [0.3, 0.6], size: [0.025, 0.06], speed: [3, 9], spread: 0.25, lift: [1, 3.4], scatter: 0.25, drag: 0.9, gravity: 13, glow: 0.9, cover: 0.45 };
const needles: SparkRecipe = { kind: 'spark', life: [0.14, 0.34], size: [0.05, 0.11], speed: [10, 24], spread: 0.14, lift: [-0.4, 1.4], scatter: 0.12, drag: 5, gravity: 4, glow: 2.4, cover: 0.5 };
const blots: SparkRecipe = { kind: 'blot', life: [0.35, 0.7], size: [0.05, 0.12], speed: [3, 11], spread: 0.35, lift: [0.5, 3], scatter: 0.15, drag: 1.2, gravity: 13, glow: 1, cover: 0.95 };
const motes: SparkRecipe = { kind: 'mote', life: [0.5, 1.1], size: [0.04, 0.08], speed: [0.5, 2.4], spread: 0.9, lift: [0.3, 1.8], scatter: 0.4, drag: 1.6, gravity: -0.4, glow: 2, cover: 0.35 };
/** Off the rim of a wheel, and all around when it flies apart. */
const drops: SparkRecipe = { kind: 'drop', life: [0.3, 0.6], size: [0.025, 0.055], speed: [2.4, 5], spread: 0.25, lift: [0.9, 2.6], scatter: 0.25, drag: 0.8, gravity: 11, glow: 1, cover: 0.4 };
const apart: SparkRecipe = { kind: 'spark', life: [0.2, 0.42], size: [0.05, 0.1], speed: [7, 15], spread: 0.35, lift: [0, 2], scatter: 0.3, drag: 4, gravity: 6, glow: 2.3, cover: 0.5 };
/** Where the great sword comes down. */
const fountain: SparkRecipe = { kind: 'drop', life: [0.6, 1.3], size: [0.045, 0.12], speed: [3, 11], spread: 1, lift: [5, 13], scatter: 1.2, drag: 0.6, gravity: 15, glow: 1, cover: 0.5 };

const TAU = Math.PI * 2;
/** Heights of his chest and of the mouth of the sheath, which hangs at his left. */
const CHEST = 1.05;
const SHEATH = { ahead: 0.12, left: 0.24, high: 0.92 };
/** The last frame of a skill is told a little late over a bad line: so long something waits for it. */
const PATIENT = 0.6;
/** Whatever is further off than this many seconds jumps to where the region has it. */
const JUMPS = 0.5;

/** How the wheel of the Tower turns: radians per second at first, and the seconds to its full speed. `arms`: two of them are real,
 * the others are of light. It lies on a drum that turns more slowly and the other way. */
const TURN = { from: 3, over: 0.6, opens: 0.38, closes: 0.32, arms: 6, high: 1.05, tilt: 0.1, sweep: 0.85, drum: -0.35 } as const;
/** Seconds without a word from the region after which a wheel is gone: it tells of it every 36 ticks. */
const SILENT = 1.1;
/** Seconds in which its swords fly out. */
const OUT = 0.3;

/** Swords for every beat of the rain, his own and those of others, on a fast machine and on a slow one. */
const PER_BEAT = { own: { rich: 27, plain: 13 }, others: { rich: 9, plain: 4 } } as const;
/** Those without prey come down so far around the place. */
const LONE = { at: 'place', far: [1.2, myriad.reach] } as const;
/** The column of ink in which the great sword falls: how high it begins, half its width and the seconds it stays. */
const COLUMN = { from: 13, width: 1.5, life: 0.75 };
/** With depth: how much light a sword has that waits for its turn, and the strokes that run together where it all comes down, from and to
 * which share of the radius. */
const RESTS = 0.28;
const FOCUS = { rays: 12, from: 1.35, to: 0.1 } as const;
/** With depth: how large the drum would be of which only the star is seen. */
const STARS = 2.9;
/** With depth: how much of its light the disc of a wheel keeps. */
const RIM = 0.34;
/** Broken off, all of them are gone after so many seconds. */
const SPILLS = 0.35;

/** Half size of the slit over somebody whose stance is broken, how high it hangs, and how fast it comes and goes. */
const SIGN: Partial<Record<Kind, { size: number; high: number }>> & { usual: { size: number; high: number } } = {
  usual: { size: 0.8, high: 1 },
  brute: { size: 0.95, high: 1.2 },
  warden: { size: 1.1, high: 1.5 },
};
const COMES = 0.035;
const GOES = 0.12;
/** How bright it is for one he cannot reach yet. */
const DIM = 0.42;

interface Wheel {
  id: string;
  own: boolean;
  hostile?: true;
  share: number;
  /** Which place its blades have in the colours of the discs. */
  disc: number;
  readonly at: Vector3;
  born: number;
  heard: number;
  angle: number;
  /** Since when it flies apart, or fades without that. */
  flies?: number;
  gone?: number;
  owed: number;
  /** When the next bundle of threads sets off, and how many there have been. */
  spins?: number;
  nth?: number;
}
interface Rain {
  id: string;
  own: boolean;
  hostile?: true;
  share: number;
  /** When he raised his hand, by the clock of the effects. */
  began: number;
  /** His page has shown it before the region said a word. */
  led: boolean;
  /** Seconds that it still has to wait for the region, or to catch up. */
  owes: number;
  fell: boolean;
  broken?: number;
  readonly swords: SwordRain;
  readonly goal: Vector3;
  /** Whom it finds around the place, for the beats that are still to come. */
  prey: (Point & { radius: number })[];
  readonly column?: Pen;
  written: boolean;
}
interface Sign {
  born: number;
  seen: number;
  readonly at: Vector3;
  kind: Kind;
  left: number;
  bright: number;
}

const HOT = { soul: COLORS.hostile, slash: COLORS.hostile } as const;
const hueOf = ({ hostile }: Pick<Effect, 'hostile'>) => (hostile ? HOT : COLORS);

const grip = new Vector3();
const along = new Vector3();
const side = new Vector3();
const view = new Vector3();
const down = new Vector3(0, -1, 0);

/** What a swordsman does with the skills of crafts/sword.ts. Each has one main shape in light and leaves ink behind it. */
export class WorldSword {
  /** What is being drawn now: the light and the water of his own side, or the colour of danger. */
  private hue: { readonly soul: Color; readonly slash: Color } = COLORS;
  /** With depth a blade leaves threads behind, and no rings and no swells: those belong to arrays. See vfx/hands.ts. */
  private threads = false;
  private readonly wheels: Wheel[] = [];
  private readonly rains: Rain[] = [];
  private readonly signs = new Map<string, Sign>();
  private readonly strip: Strip;
  private readonly bearing = newBearing();
  private thread?: { from: Point; to: Point; since: number; seen: number };
  private last = 0;

  constructor(
    private readonly kit: WorldKit,
    private readonly light: { readonly flash: number },
    private readonly ctx: { readonly camera: PerspectiveCamera; readonly env: Pick<Environment, 'flash'> },
    private readonly blades: Blades,
    private readonly known: { readonly field: Field },
  ) {
    this.strip = { clock: kit, glints: kit.lights, marks: kit.marks, sparks: kit.sparks };
  }

  clear() {
    this.wheels.length = this.rains.length = 0;
    this.signs.clear();
    this.thread = undefined;
  }

  /** How bright something of this share is. Without flashes half of it is left. */
  private power(share: number) {
    return share * (0.5 + 0.5 * this.light.flash);
  }
  /** Lights up the ground. Only his own does. */
  private flare(at: Point, high: number, strength: number, seconds: number, reach: number) {
    if (whose.own && this.light.flash) this.ctx.env.flash(at.x, high, at.z, this.hue.soul, strength * this.light.flash, seconds, reach);
  }

  private feel(skill: keyof typeof stages, stage: number, face = 0) {
    const shake = felt(skill, stage);
    if (shake) this.known.field.shaken(shake, face);
  }

  act(e: Effect, now: number, share: number) {
    const { skill, amount: stage = 0 } = e;
    this.hue = hueOf(e);
    this.threads = this.deep(e);
    if (skill === 'thrust' || skill === 'issen') {
      if (e.told === 'echo') return;
      if (!e.remote) this.feel(skill, stage, toward(e, e.to ?? e));
      this[skill](stage, e, e.to ?? e, share, now);
    } else if (skill === 'wheel') this.turn(stage, e, now, share);
    else if (skill === 'myriad') this.call(stage, e, now, share);
  }
  /** Something came in between. The cut and the thrust simply never come. */
  broken(e: Effect, now: number) {
    const rain = this.rains.find((r) => r.id === e.actor || (r.own && !e.remote));
    if (rain && e.skill === 'myriad') rain.broken ??= now;
  }

  /** Xuyên Vân, see vfx/lunge.ts. */
  private thrust(stage: number, from: Point, to: Point, share: number) {
    const { begins, leaves, meets, arrives } = stages.thrust,
      face = toward(from, to),
      lunge: Lunge = { x: from.x, z: from.z, dirX: Math.sin(face), dirZ: Math.cos(face), power: this.power(share), share, sparkles: this.light.flash > 0, hue: this.hue, threads: this.threads };
    if (stage === begins) drawBack(this.strip, lunge);
    else if (stage === leaves) leave(this.strip, lunge);
    else if (stage === meets) meet(this.strip, lunge);
    else if (stage === arrives) arrive(this.strip, lunge, distance(from, to));
  }

  /** Nhất Thiểm: a star at the mouth of the sheath, a hair of light, nothing at all, and then the cut that opens along all of it. */
  private issen(stage: number, from: Point, to: Point, share: number, now: number) {
    const { lights, plain, sparks, walls } = this.kit,
      { begins, leaves, opens } = stages.issen,
      face = toward(from, to),
      dx = Math.sin(face),
      dz = Math.cos(face),
      power = this.power(share);
    const gleam = (at: Point, size: number, life: number) => {
      if (!this.light.flash) return;
      const p = beside(at, face, SHEATH.ahead, SHEATH.left),
        star = lights.add('star', now, life, p.x, SHEATH.high, p.z, size);
      star.tint.copy(this.hue.soul);
      star.power = 1.5 * power;
      star.pull = 1;
    };
    if (stage === begins) gleam(from, 0.95, 0.2);
    else if (stage === leaves) {
      // Where he stood there are only threads left, and they point after him.
      if (this.threads) this.bundle(offset(from, face, -1.3), 0.35, offset(from, face, 1.4), 1.05, 0.55, 0.5, power, 0.9, now);
      else if (!plain) {
        const splash = walls.add('crown', now, 0.4, from.x, 0, from.z);
        splash.from = 0.26;
        splash.to = 0.75;
        splash.height = 0.85;
        splash.lean = 0.5;
        splash.tint.copy(this.hue.slash);
        splash.power = 0.9 * power;
        splash.cover = 0.45 * share;
      }
      sparks.burst(spray, share < 1 ? 4 : 16, from.x, 0.05, from.z, -dx, 0.35, -dz, this.hue.slash);
      const line = lights.add('cut', now, ISSEN.lands - ISSEN.draw + 0.1, from.x, CHEST, from.z, 0.035);
      line.to.set(to.x, CHEST, to.z);
      line.tint.copy(this.hue.soul);
      line.power = 1.1 * power;
      line.cover = 0.3 * share;
      line.pull = 0.6;
    } else if (stage === opens) {
      const { x, z } = offset(from, face, -0.4);
      longCut(this.strip, { x, z, facing: face, length: distance(from, to) + 2, delay: 0, weight: 1.5, tint: this.hue.soul, power });
      this.ring(to, 0.4, 2.6, 0.6, 0.16, 0.7 * power, now, 0.25 * share);
      gleam(to, 0.8, 0.24);
      // Whoever stood open is as far behind him as the rules have it.
      this.halve(offset(to, face, -flash.beyond), dx, dz, now, share);
    }
  }
  /** Two halves that no longer fit. */
  private halve({ x, z }: Point, dx: number, dz: number, now: number, share: number) {
    const { lights, sparks } = this.kit,
      few = share < 1;
    if (this.light.flash)
      for (const [turn, size, delay] of [[0.32, 2.5, 0], [-0.75, 1.5, 0.03]]) {
        const star = lights.add('star', now, 0.34, x, CHEST, z, size);
        star.born += delay;
        star.turn = turn;
        star.tint.copy(this.hue.soul);
        star.power = 1.35 * this.power(share);
        star.heat = 0.8;
        star.cover = 0.55 * share;
        star.pull = 1.2;
      }
    sparks.burst(needles, few ? 4 : 16, x, CHEST, z, dx, 0.08, dz, this.hue.soul);
    sparks.burst(blots, few ? 4 : 14, x, CHEST, z, dx, 0.25, dz, INK, 1.1);
    sparks.burst(blots, few ? 1 : 6, x, CHEST, z, -dx, 0.3, -dz, INK);
    sparks.burst(motes, few ? 3 : 14, x, CHEST, z, dx, 0.3, dz, this.hue.soul);
    this.flare({ x, z }, CHEST, 1.8, 0.45, 7);
  }

  /** Many threads instead of one stroke. `runs`: how far they run together at the end, or, below zero, come out of one point. */
  private bundle(from: Point, y: number, to: Point, end: number, half: number, life: number, power: number, runs: number, now: number) {
    const bundle = this.kit.lights.add('sheaf', now, life, from.x, y, from.z, half);
    bundle.to.set(to.x, end, to.z);
    bundle.tint.copy(this.hue.soul);
    bundle.turn = runs;
    bundle.power = power;
  }
  private ring(at: Point, from: number, to: number, life: number, line: number, power: number, now: number, cover = 0.35 * Math.min(1, power)) {
    if (this.threads) return;
    const ring = this.kit.marks.add('ring', now, life, at.x, at.z, to);
    ring.from = from;
    ring.line = line;
    ring.tint.copy(this.hue.soul);
    ring.power = power;
    ring.cover = cover;
  }
  private swell(at: Point, from: number, to: number, height: number, power: number, now: number) {
    if (this.kit.plain || this.threads) return;
    const wall = this.kit.walls.add('ripple', now, 0.6, at.x, 0, at.z);
    wall.from = from;
    wall.to = to;
    wall.width = 1.1;
    wall.height = height;
    wall.tint.copy(this.hue.soul);
    wall.power = power;
    wall.cover = 0.4 * Math.min(1, power);
  }

  /** Kiếm Luân: a ring that stays with him, and flies apart in every direction. */
  private turn(stage: number, e: Effect, now: number, share: number) {
    const { begins, turns, flies, gone } = stages.wheel,
      power = this.power(share),
      id = e.actor ?? (e.remote ? 'other' + e.who : ''),
      own = !e.remote;
    let w = this.wheels.find((x) => x.id === id && x.flies === undefined && x.gone === undefined);
    if (!w && (stage === begins || stage === turns)) {
      const taken = this.wheels.map(({ disc }) => disc),
        disc = own ? 0 : [1, 2, 3].find((i) => !taken.includes(i));
      // More than there is room for are not drawn.
      if (disc === undefined || taken.includes(disc)) {
        if (!own) return;
        this.wheels.splice(taken.indexOf(0), 1);
      }
      this.wheels.push((w = { id, own, share, hostile: e.hostile, disc: disc ?? 0, at: new Vector3(e.x, 0, e.z), born: now, heard: now, angle: (e.began ?? 0) % TAU, owed: 0 }));
    }
    if (!w) return;
    w.heard = now;
    w.share = share;
    if (stage === begins) {
      this.ring(e, 0.5, WHEEL.reach * 1.25, 0.6, 0.24, 0.9 * power, now);
      this.swell(e, 0.6, WHEEL.reach * 1.2, 0.55, 0.9 * power, now);
      this.flare(e, 1.4, 1.3, 0.6, 7);
    } else if (stage === flies) {
      w.flies = now;
      if (own) this.feel('wheel', flies);
      this.ring(e, WHEEL.reach * 0.9, wheel.out, 0.55, 0.3, power, now);
      this.swell(e, WHEEL.reach * 0.8, wheel.out * 0.95, 0.7, power, now);
      if (!this.threads) {
        const circle = this.kit.lights.add('ring', now, 0.4, e.x, CHEST, e.z, 2.1);
        circle.start = 0.8;
        circle.line = 0.13;
        circle.stroke = 0.45;
        circle.tint.copy(this.hue.soul);
        circle.power = 1.1 * power;
        circle.cover = 0.4 * share;
      }
      const start = rand(0, TAU),
        many = own ? 18 : 6;
      for (let i = 0; i < many; i++) {
        const p = offset(e, start + (i / many) * TAU, WHEEL.radius);
        this.kit.sparks.burst(apart, 1, p.x, 1, p.z, (p.x - e.x) / WHEEL.radius, 0.1, (p.z - e.z) / WHEEL.radius, this.hue.soul);
      }
      this.flare(e, 1.4, 1.7, 0.45, 8);
    } else if (stage === gone) w.gone = now;
  }
  private drawWheel(w: Wheel, now: number, dt: number, still: boolean) {
    this.hue = hueOf(w);
    const threads = (this.threads = this.deep(w));
    const { faces, discs } = this.kit,
      { at, share } = w,
      age = now - w.born,
      over = w.flies ?? w.gone,
      here = over === undefined ? smooth(0, TURN.opens, age) : 1 - smooth(0, TURN.closes, now - over);
    // What has been thrown stays where he let go of it.
    const him = w.flies === undefined ? this.known.field.where(w.id) : undefined;
    if (him) at.set(him.x, 0, him.z);
    w.angle += lerp(TURN.from, WHEEL.spin, smooth(0, TURN.over, age)) * dt;
    if (here > 0) {
      const power = this.power(share) * here * (1 + 0.9 * Math.exp(-5 * age));
      // No drum under a blade, and the disc only says how far the edges cut.
      if (!threads) faces.show(at.x, 0.052, at.z, WHEEL.radius * 0.82, 0, Math.PI / 2, still ? 0 : w.angle * TURN.drum, here, this.hue.soul, 0.2 * power, 0.1 * here * share, w.hostile && WARNS);
      const pair = w.own ? this.known.field.pair() : [];
      for (let i = 0; i < TURN.arms; i++) discs.wear(w.disc, i, w.hostile ? this.hue.soul : (pair[i % 2] ?? (i % 2 ? 'pierce' : 'slash')));
      discs.show(w.disc, at.x, at.z, 1, here, w.angle, TURN.arms, (threads ? RIM : 1) * power / Math.max(0.01, share * here), share, this.hue.soul);
      if (over === undefined) this.sprinkle(w, here, dt);
      if (over === undefined && threads && !still) this.spin(w, now, power);
    }
    this.ride(w, now, here);
  }
  /** What the blades of a wheel pull after them: long threads, one bundle after the other, each at a height of its own. */
  private spin(w: Wheel, now: number, power: number) {
    if (now < (w.spins ?? 0)) return;
    const nth = (w.nth = (w.nth ?? 0) + 1),
      arc = this.kit.arcs.add(now, 0.16, 0.34);
    w.spins = now + (this.kit.plain ? 0.17 : 0.1);
    arc.at.set(w.at.x, TURN.high + [0, 0.28, -0.32][nth % 3], w.at.z);
    // It sets off from behind one of the swords.
    arc.facing = w.angle + ((nth * 5) % TURN.arms) * (TAU / TURN.arms) - 0.4;
    Object.assign(arc, { hand: HAND.threads, from: 0, to: 2.7, reach: WHEEL.reach * (0.98 - 0.06 * (nth % 3)), width: 0.85, thick: 0.2, gather: 0.12, roll: [-0.04, 0.09, -0.12][nth % 3], power: 0.8 * power });
    arc.tint.copy(this.hue.soul);
  }
  /** Water off the rim, flying the way the blades go. */
  private sprinkle(w: Wheel, here: number, dt: number) {
    w.owed += dt * 46 * here * w.share * (this.kit.plain ? 0.5 : 1);
    for (; w.owed >= 1; w.owed--) {
      const a = rand(0, TAU),
        sin = Math.sin(a),
        cos = Math.cos(a),
        r = WHEEL.reach * rand(0.8, 1);
      this.kit.sparks.burst(drops, 1, w.at.x + sin * r, 0.1, w.at.z + cos * r, cos + sin * 0.35, 0.2, -sin + cos * 0.35, this.hue.slash);
    }
  }
  /** Its swords. Two of his own are the real ones, all others are of light. */
  private ride(w: Wheel, now: number, here: number) {
    const { at } = w,
      flown = w.flies === undefined ? 0 : (now - w.flies) / OUT,
      pair = w.own ? this.known.field.pair() : [];
    if (flown >= 1.5 || (w.gone !== undefined && here <= 0)) return;
    const far = flown ? lerp(WHEEL.radius, wheel.out - 1, easeOut(flown, 2)) : WHEEL.radius * here;
    // On their way out their points turn outwards.
    const sweep = TURN.sweep * (1 - clamp01(flown * 4)),
      out = Math.cos(sweep),
      back = Math.sin(sweep),
      half = TURN.arms / 2;
    for (let i = 0; i < TURN.arms; i++) {
      const a = w.angle + (i / TURN.arms) * TAU,
        sin = Math.sin(a),
        cos = Math.cos(a),
        dx = sin * out - cos * back,
        dz = cos * out + sin * back;
      grip.set(at.x + sin * far, TURN.high - cos * far * TURN.tilt, at.z + cos * far);
      along.set(dx, -dz * TURN.tilt, dz).normalize();
      const real = i % half === 0 ? pair[i / half] : undefined;
      if (real && w.gone === undefined) {
        if (flown < 1) this.blades.track(real, grip, along, flown ? 'flight' : 'wheel');
      } else this.shadow(grip, along, 0.8, 1.1 * this.power(w.share) * here, 0.3 * w.share * here, 1 - here);
    }
  }
  private shadow(at: Vector3, way: Vector3, size: number, power: number, cover: number, gone = 0) {
    side.crossVectors(way, view.subVectors(this.ctx.camera.position, at)).normalize();
    this.kit.shadows.show(ONLY, at, way, side, size, this.hue.soul, power, cover, clamp01(gone));
  }

  /** Vạn Kiếm Quy Tông. */
  private call(stage: number, e: Effect, now: number, share: number) {
    const { begins, rises, falls } = stages.myriad,
      id = e.actor ?? (e.remote ? 'other' + e.who : ''),
      to = e.to ?? e;
    let rain = this.rains.find((r) => r.broken === undefined && !r.fell && (r.id === id || (r.led && !e.remote)));
    const frame = [0, skills.myriad.sure, MYRIAD.gathers * 60, myriad.settles, MYRIAD.falls * 60][stage] ?? 0;
    // Whoever comes into sight in the middle of it sees the rest.
    if (!rain) rain = this.raise(id, e, to, now, share, secondsOf(frame));
    rain.id = id;
    rain.led = e.told === 'ahead';
    rain.hostile = e.hostile;
    rain.goal.set(to.x, 0, to.z);
    const late = now - rain.began - secondsOf(frame);
    if (stage !== begins) {
      if (Math.abs(late) > JUMPS) rain.began += late;
      else rain.owes = late;
    }
    if (stage === rises) this.risen(e, now, share);
    if (stage === falls) {
      rain.fell = true;
      if (rain.own) this.feel('myriad', falls);
      rain.swords.place.copy(rain.goal);
      this.fall(to, now, share, e);
    }
  }
  private raise(id: string, at: Point, to: Point, now: number, share: number, since = 0) {
    const own = whose.own,
      { clear, plain, shadows, sparks } = this.kit,
      swords = new SwordRain(shadows, sparks, PER_BEAT[own ? 'own' : 'others'][plain ? 'plain' : 'rich'] * beats),
      rain: Rain = {
        ...{ id, own, share, began: now - since, led: false, owes: 0, fell: false, swords, goal: new Vector3(to.x, 0, to.z), prey: [], written: false },
        column: own ? new Pen(clear, { style: STROKE.fall, tint: COLORS.soul, strength: 0.75, life: COLUMN.life, facing: COLUMN.width, front: 0.6, seed: 0.41 }, 0.5) : undefined,
      };
    swords.begin(at.x, at.z);
    swords.place.copy(rain.goal);
    // One at a time each: his last one is long over.
    const before = this.rains.findIndex((r) => r.own === own && r.id === id);
    if (before >= 0) this.rains.splice(before, 1);
    this.rains.push(rain);
    if (!since) {
      this.ring(at, 0.4, 6.4, 0.7, 0.16, 0.8 * this.power(share), now);
      this.flare(at, 1.2, 1.6, 0.7, 7);
    }
    return rain;
  }
  private risen(at: Point, now: number, share: number) {
    const { lights, plain, walls } = this.kit,
      power = this.power(share);
    // There is no pond here to stand up around them, but light.
    this.swell(at, 0.8, 5.2, 0.8, 0.8 * power, now);
    // With depth it is one pillar, no wider than he is, and he stands very small in it.
    if (this.threads) {
      this.bundle(at, 0, at, 9, 0.5, 1.1, 1.2 * power, 0.55, now);
      for (let i = 0; i < (plain ? 3 : 6); i++) this.bundle(offset(at, (i / 6) * TAU + 0.3, 2.3), 0.1, at, 2.6, 0.24, 0.7, 0.8 * power, 0.95, now + 0.02 * i);
    } else if (!plain && share === 1) crown(walls, now, at.x, at.z, 1.4, 0.8, 0.45, 0, 0.7 * power);
    if (this.light.flash) {
      const star = lights.add('star', now, 0.45, at.x, 2.75, at.z, 2.6);
      star.tint.copy(COLORS.soul);
      star.power = 1.5 * power;
      star.pull = 1;
    }
    this.flare(at, 3.5, 2.2, 1.6, 10);
  }
  /** All of them come down as one. */
  private fall(at: Point, now: number, share: number, by: Pick<Effect, 'hostile'>) {
    const { faces, sparks, stamps } = this.kit,
      { radius } = myriad,
      power = this.power(share),
      own = share === 1,
      deep = this.deep(by);
    this.threads = deep;
    this.ring(at, 0.8, radius * 1.9, 0.95, 0.16, 0.9 * power, now);
    const face = faces.stamp(now, 1.9, at.x, at.z, radius * 1.25);
    face.tint.copy(COLORS.soul);
    face.power = (deep ? 0.34 : 0.8) * power;
    face.cover = (deep ? 0.85 : 0.4) * share;
    if (by.hostile) face.from = WARNS;
    // With depth it is the star of the drum alone, and its points run out as far as the blow does.
    if (deep) Object.assign(face, { from: STAR, radius: radius * STARS, turn: 0 });
    inkFall(stamps, now, at.x, at.z, radius, share, !deep);
    const first = rand(0, TAU),
      ways = own ? 5 : 2;
    for (let k = 0; k < ways; k++) {
      const facing = first + ((k + rand(-0.25, 0.25)) / ways) * TAU,
        from = offset(at, facing, 0.6);
      // Threads that run out along the ground, and none of the broad beams that burn white.
      if (deep) this.bundle(from, 0.15, offset(at, facing, radius * rand(1, 1.35)), 0.6, 0.4, 0.5, 0.8 * power, -0.92, now + 0.02 * k);
      else longCut(this.strip, { ...from, facing, length: radius * rand(0.8, 1.3), delay: 0.02 * k, weight: 0.8, tint: COLORS.soul, power });
    }
    sparks.burst(fountain, own ? 90 : 18, at.x, 0.1, at.z, 0, 1, 0, COLORS.slash);
    sparks.burst(needles, own ? 40 : 8, at.x, 0.4, at.z, 0, 0.6, 0, COLORS.soul);
    sparks.burst(motes, own ? 40 : 8, at.x, 0.6, at.z, 0, 0.8, 0, COLORS.soul, 1.2, 0.05);
    this.flare(at, 2.2, deep ? 1.1 : 3, 0.9, 15);
  }
  /** False once nothing is left of it. */
  private drawRain(r: Rain, now: number, dt: number, still: boolean) {
    const { swords, goal, share } = r,
      { heart, place } = swords,
      // Swords that jump are seen, and swords that hurry are not.
      paid = Math.sign(r.owes) * Math.min(Math.abs(r.owes), dt * 0.3);
    r.owes -= paid;
    r.began += paid;
    const passed = now - r.began;
    if (r.led && passed > PATIENT) r.broken ??= now;
    const spilt = r.broken === undefined ? 0 : (now - r.broken) / SPILLS;
    // It may not come down before the region says so.
    const since = r.fell ? passed : Math.min(passed, MYRIAD.falls - 0.01);
    if (spilt >= 1 || since > OVER || (!r.fell && passed > MYRIAD.falls + PATIENT)) return false;
    place.lerp(goal, 1 - Math.exp(-10 * dt));
    const light = (0.4 + 0.6 * share) * (1 - spilt);
    if (since < MYRIAD.gathers) this.find(r);
    swords.aim(since, (beat) => r.prey.filter((_, i) => (i + beat) % 2 === 0), LONE);
    const deep = this.deep(r);
    swords.draw(since, this.ctx.camera.position, light, deep ? RESTS : 1);
    const { faces } = this.kit,
      { ends, falls, gathers, rises } = MYRIAD,
      power = this.power(share) * (1 - spilt);
    if (deep) this.focus(place, since, share, power, still);
    else if (since < ends) {
      const open = smooth(0.05, rises, since) + smooth(gathers, gathers + 0.7, since);
      faces.show(heart.x, 0.05, heart.z, 6.1, 0, Math.PI / 2, still ? 0 : since * 0.55, open, COLORS.soul, (0.78 - 0.33 * smooth(STARTS, STARTS + 0.4, since)) * power, 0.22 * share, r.hostile && WARNS);
    }
    if (!deep && since > gathers && since < falls) {
      const open = smooth(gathers, falls - 0.25, since);
      faces.show(place.x, 0.06, place.z, myriad.radius, 0, Math.PI / 2, still ? 0 : -since * 1.4, open, COLORS.soul, (0.9 + 0.5 * open) * power, 0.4 * share, r.hostile && WARNS);
    }
    if (r.broken === undefined) this.great(r, since, now, dt);
    return true;
  }
  /** A rival's never has the new look: it is a warning, and stays as strong as it was. */
  private deep({ hostile }: Pick<Effect, 'hostile'>) {
    return !hostile && this.kit.depth.on;
  }
  /** Where it is going to come down is the one place to look at: a single drum, of which first only the star is there, and once the swords
   * leave the ground everything runs together in it, faster and faster, until it falls. */
  private focus({ x, z }: Vector3, since: number, share: number, power: number, still: boolean) {
    const { faces, marks } = this.kit,
      { falls, gathers } = MYRIAD;
    if (since < STARTS - 0.4 || since >= falls) return;
    const open = 0.36 * smooth(STARTS - 0.4, STARTS + 0.3, since) + 0.64 * smooth(gathers, falls - 0.2, since),
      runs = clamp01((since - gathers) / (falls - gathers));
    faces.show(x, 0.05, z, myriad.radius * STARS * (0.55 + 0.45 * open), 0, Math.PI / 2, still ? 0 : since * 0.35 + runs * runs * 1.6, 0.5, COLORS.soul, (0.6 + 0.9 * open) * power, 0.85 * share, STAR);
    if (runs <= 0) return;
    // Four of them at once would be a tangle, so a friend's has the drum alone. For eyes that bear no motion nothing runs.
    if (still || share < 1) return;
    for (let i = 0; i < FOCUS.rays; i++) {
      const a = (i / FOCUS.rays) * TAU + 0.26,
        // Every other one is a little behind.
        run = clamp01(runs * 1.25 - (i % 2) * 0.25),
        half = lerp(0.9, 1.25, run),
        p = offset({ x, z }, a, lerp(FOCUS.from, FOCUS.to, run * run) * myriad.radius + half);
      marks.streak(p.x, p.z, a + Math.PI, 0.3, half * 1.1, 0.4, INK, 0, 0.9 * share * smooth(0, 0.2, run));
      marks.streak(p.x, p.z, a + Math.PI, 0.13, half, 0.4, COLORS.soul, (0.7 + 1.1 * run) * power, 0.3 * share);
    }
  }
  /** Whoever stands under the rain now. */
  private find(r: Rain) {
    r.prey.length = 0;
    for (const { kind, x, z } of this.known.field.foes())
      if (distance({ x, z }, r.goal) < myriad.reach) r.prey.push({ x, z, radius: kind === 'gate' ? 1.6 : kind === 'warden' ? 0.8 : 0.4 });
  }
  private great(r: Rain, since: number, now: number, dt: number) {
    const { bearing, kit } = this,
      { place } = r.swords;
    if (!greatAt(since, place, bearing)) return;
    // A weak machine has the one picture of it for the player himself.
    if ((!r.own && kit.plain) || !kit.greatSword(dt, bearing)) {
      const size = bearing.size * 0.75;
      grip.set(place.x, bearing.y + 1.46 * size, place.z);
      this.shadow(grip, down, size, 1.5 * r.share * bearing.here, 0.5 * r.share * bearing.here, 1 - bearing.here);
    }
    const { column } = r,
      drop = dropped(since);
    if (column && drop > 0) {
      if (since < MYRIAD.falls + 0.05) {
        if (!r.written) column.begin(COLUMN.from);
        r.written = true;
        // A little behind it, so that the steel lies on the ink.
        view.copy(this.ctx.camera.position).sub(place).setY(0).normalize().multiplyScalar(-0.8).add(place);
        view.y = COLUMN.from * (1 - drop);
        column.trail.record(now, view, view);
      }
      if (r.written) column.draw(kit.strokes, now, this.ctx.camera.position);
    }
    if (since > MYRIAD.falls + GREAT.stands && r.own) kit.sparks.burst(motes, 2, place.x, rand(0.5, 7), place.z, 0, 0.5, 0, COLORS.soul);
  }

  /** Whose stance is broken and for how many ticks more, asked for on every frame before draw(). `ready`: he may use it now. */
  opened(open: readonly (readonly [id: string, left: number])[], self: Point, ready: boolean, now: number) {
    const foes = [...this.known.field.foes()];
    let nearest: { at: Vector3; far: number } | undefined;
    for (const [id, left] of open) {
      const foe = foes.find((x) => x.id === id),
        at = this.known.field.where(id);
      if (!foe || !at || left <= 0) continue;
      let sign = this.signs.get(id);
      if (!sign) this.signs.set(id, (sign = { born: now, seen: now, at: new Vector3(), kind: foe.kind, left: 1, bright: DIM }));
      sign.seen = now;
      sign.at.copy(at);
      sign.left = clamp01(left / (left > stance.open.small || foe.kind === 'warden' ? stance.open.lord : stance.open.small));
      const far = distance(self, foe),
        near = ready && far <= flash.reach;
      sign.bright += ((near ? 1 : DIM) - sign.bright) * 0.25;
      if (near && far < (nearest?.far ?? Infinity)) nearest = { at: sign.at, far };
    }
    if (nearest) this.thread = { from: { x: self.x, z: self.z }, to: nearest.at, since: this.thread?.since ?? now, seen: now };
  }
  private drawSigns(now: number) {
    const { slits } = this.kit;
    for (const [id, s] of this.signs) {
      const shown = Math.min(1, (now - s.born) / COMES, 1 - (now - s.seen) / GOES);
      if (shown <= 0 && s.seen < now) {
        this.signs.delete(id);
        continue;
      }
      const { size, high } = SIGN[s.kind] ?? SIGN.usual;
      // It snaps shut on the body from further out.
      slits.sign(s.at.x, high, s.at.z, size * (1 + 0.9 * (1 - shown) ** 2), shown * s.bright * 1.15, s.left, now, hash(s.born));
    }
    const { thread } = this;
    if (!thread) return;
    const power = Math.min(1, (now - thread.since) / 0.08, 1 - (now - thread.seen) / GOES);
    if (power <= 0 && thread.seen < now) this.thread = undefined;
    else slits.thread(thread.from, thread.to, flash.beyond, Math.max(0, power) * 1.1, now, 0.3);
  }

  /** For every frame. `still`: for eyes that bear no motion no drum turns. */
  draw(now: number, still: boolean) {
    const dt = Math.min(0.1, Math.max(0, now - this.last));
    this.last = now;
    // His own first: what does not fit is left out.
    for (const own of [true, false]) {
      whose.own = own;
      for (let i = this.wheels.length - 1; i >= 0; i--) {
        const w = this.wheels[i];
        if (w.own !== own) continue;
        if (w.flies === undefined && w.gone === undefined && now - w.heard > SILENT) w.gone = now;
        if (now - (w.flies ?? w.gone ?? now) > 0.6) this.wheels.splice(i, 1);
        else this.drawWheel(w, now, dt, still);
      }
      this.hue = COLORS;
      for (let i = this.rains.length - 1; i >= 0; i--)
        if (this.rains[i].own === own && !this.drawRain(this.rains[i], now, dt, still)) this.rains.splice(i, 1);
    }
    whose.own = true;
    this.drawSigns(now);
  }
}
