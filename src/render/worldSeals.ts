import { Color, type Vector3 } from 'three';
import type { Family } from '../world/build';
import { wardReach } from '../world/arts';
import { array, stroke } from '../world/callings';
import { grand } from '../world/crafts/seal';
import { layered } from '../world/feel';
import { HZ, type Effect } from '../world/protocol';
import { distance, offset, toward, type Point } from '../world/shore';
import { FAMILY_COLORS, HOSTILE_COLOR } from './palette';
import type { GlintKind } from './vfx/glints';
import { DIAL_CLOSES } from './vfx/hands';
import { lerp, smooth } from './vfx/math';
import { whose } from './vfx/pool';
import { COLORS, WET as INK } from './vfx/shading';
import type { SparkRecipe } from './vfx/sparks';
import type { CarvedHand } from './worldArrays';
import { inkFor, lightOf } from './worldInk';
import type { WorldKit } from './worldKit';

/** The pale jade light in her ink. Ink hides what is behind it, so it also reads on snow. */
export const JADE = new Color('#bfe6cf');
export const drops: SparkRecipe = {
  kind: 'puff',
  life: [0.3, 0.6],
  size: [0.03, 0.08],
  speed: [0.7, 2.4],
  spread: 0.55,
  lift: [0.2, 1],
  scatter: 0.1,
  drag: 2.6,
  gravity: 5,
  glow: 0.1,
  cover: 0.8,
};
export const chips: SparkRecipe = {
  kind: 'spark',
  life: [0.16, 0.4],
  size: [0.02, 0.05],
  speed: [1.8, 5],
  spread: 0.5,
  lift: [0.4, 2],
  scatter: 0.12,
  drag: 3.2,
  gravity: 6,
  glow: 1.5,
  cover: 0.42,
};
/** Burnt paper that rises when a circle goes out. */
export const ash: SparkRecipe = { ...chips, kind: 'mote', life: [0.7, 1.5], speed: [0.2, 0.7], lift: [0.6, 1.5], gravity: -0.1, glow: 0.8 };
const CHEST = 1.2;
/** The rim that floats over a circle: how high, how soon it is there, how bright it is between two beats, and how fast it goes round. */
const FLOATS = { high: 0.85, after: 0.28, rests: 0.3, turns: 0.04 } as const;
/** With depth: how much of their light the rims of his own keep, those of one circle and those of a wide one, which are as long as the
 * picture is broad. */
const CALM = { one: 0.82, wide: 0.62 } as const;
/** Seconds the brush takes to close a circle: as long as it is before it goes off. */
export const DRAWN = array.first;
/** Seconds that ink is ahead of the jade in a rim that has depth. The jade closes in the very frame in which the circle does. */
export const LEAD = 3 / HZ;
/** So long the page believes itself rather than what the region says of a circle that a skill has just changed. */
const PATIENT = 0.6;
/** Between the two rims of a wide circle lies a band out of the face of a drum: from which share of it on, and how bright it is. A
 * drum opens from its star outwards (vfx/seals.ts), and what is seen of this one only begins to at `starts`. */
const BAND = { from: array.radius / grand.radius + 0.02, starts: 0.32, power: 0.075, rests: 0.6, turns: 0.1 } as const;
const aside = (p: Point, face: number, far: number, side = 0) => offset(offset(p, face, far), face + Math.PI / 2, side);
/** Her first two strokes: from and to, sideways and up from where they strike. They are written towards the camera, whichever way
 * she strikes, or they would be lines. No two of them ever stand together, for crossed they would be a letter: the third blow
 * is a stamp, the star of a bronze drum. */
const STROKES = [
  [-0.72, 0.1, 0.72, 0.2],
  [0.03, 0.8, -0.05, -0.8],
] as const;

type Circle = Point & {
  /** Its number, from a server that gives them one. Otherwise it is known by where it lies. */
  ring?: number;
  radius: number;
  family: Family;
  tier: number;
  /** The second system of a circle that has both is drawn inside the first. */
  inner: boolean;
  born: number;
  beat: number;
  /** Beats in all, which the first one tells, and still to come. */
  beats: number;
  left: number;
  share: number;
  hostile?: true;
  /** What a skill makes of it for this frame, see worldSealSkills.ts: how much of its size is left and how bright it is, how far the
   * second rim has run out, how far the band between the two has opened, and how much light that has. */
  size?: number;
  lit?: number;
  outer?: number;
  opens?: number;
  glow?: number;
  /** Only its light goes back to the middle, and what is cut into the ground stays. */
  keeps?: boolean;
  /** When a skill last struck out of it, and when the page moved or widened it without waiting for the region. */
  struck?: number;
  ahead?: number;
  /** Which way from its middle the brush set down. */
  face?: number;
  /** What it was before that. */
  was?: Point & { radius: number };
};

const wide = ({ radius = array.radius }: Pick<Effect, 'radius'>) => radius;
const tintOf = ({ family, hostile }: Pick<Circle, 'family' | 'hostile'>) => (hostile ? HOSTILE_COLOR : FAMILY_COLORS[family]);
/** Ink comes first, and the light in it two or three frames later. */
const AFTER = 0.042;
/** Whose circles are drawn first, and whose lie on top of those. */
const TURNS = [false, true] as const;

/** What an array master does: strokes that write a sign on somebody, and circles that keep burning where they were drawn. */
export class WorldSeals {
  readonly circles: Circle[] = [];
  /** Draws her strokes in layers, see worldBlows.ts, and says whether that is all of it. */
  layers?: { swing(e: Effect, now: number): boolean };
  /** What the hand of his own does if his circles are to be of stone, see worldArrays.ts. */
  hand?: CarvedHand;
  /** Those that have burst, and when. The region may still speak of them. */
  private readonly spent = new Map<number, number>();
  constructor(
    private readonly kit: Pick<WorldKit, 'arcs' | 'gusts' | 'lights' | 'sparks' | 'marks' | 'dangers' | 'faces'> & Partial<Pick<WorldKit, 'carved' | 'depth' | 'plain' | 'walls'>>,
    private readonly light: { readonly flash: number },
  ) {}
  /** What those are made of. */
  get rings() {
    return this.kit.carved?.rings;
  }
  /** Whether this is cut into the ground. */
  real(share: number, of: Pick<Effect, 'hostile'>) {
    return share === 1 && this.deep(of) && !!this.hand?.ready;
  }
  /** A rival's circle never has the new look: a warning is neither late nor thin. */
  private deep({ hostile }: Pick<Effect, 'hostile'>) {
    return !hostile && !!this.kit.depth?.on;
  }
  /** What a rival leaves on the ground is a warning. Everything else lies beneath those. */
  ground({ hostile }: Pick<Effect, 'hostile'>) {
    return hostile ? this.kit.dangers : this.kit.marks;
  }
  clear() {
    this.circles.length = 0;
    this.spent.clear();
    this.rings?.clear();
  }

  /** One circle, as often as it has systems. */
  of(ring: number) {
    return this.circles.filter((c) => c.ring === ring);
  }
  /** It lies somewhere else from now on. `ahead`: the region has not said so yet. */
  move(ring: number, { x, z }: Point, now: number, ahead: boolean) {
    for (const c of this.of(ring)) Object.assign(this.keep(c, now, ahead), { x, z });
  }
  /** It is wide from now on. */
  grow(ring: number, radius: number, now: number, ahead: boolean) {
    for (const c of this.of(ring)) Object.assign(this.keep(c, now, ahead), { radius, struck: now, left: Math.max(c.left, grand.least - 1) });
  }
  private keep(c: Circle, now: number, ahead: boolean) {
    const { x, z, radius } = c;
    return Object.assign(c, ahead ? { ahead: now, was: { x, z, radius } } : { ahead: undefined });
  }
  /** Nothing is left of it, and it does not go out once more. */
  spend(ring: number, now: number) {
    for (const c of this.of(ring)) {
      this.circles.splice(this.circles.indexOf(c), 1);
      if (!c.inner && this.real(c.share, c)) this.rings!.leaves(c, lightOf(tintOf(c)), now, true);
    }
    this.spent.set(ring, now);
  }
  /** From now on the region is right about it. */
  agree(ring: number) {
    for (const c of this.of(ring)) c.ahead = undefined;
  }
  /** Whatever the page has made of it, and the region has not, is as it was. One that has burst here comes back with its next beat. */
  restore(ring: number) {
    this.spent.delete(ring);
    for (const c of this.of(ring)) if (c.ahead !== undefined) Object.assign(c, c.was);
    this.agree(ring);
  }

  line(kind: 'cut' | 'comet' | 'brushed', now: number, life: number, from: Point, y: number, to: Point, end: number, width: number, tint: Color, power: number, cover = 0.4) {
    const line = this.kit.lights.add(kind, now, life, from.x, y, from.z, width);
    line.to.set(to.x, end, to.z);
    line.tint.copy(tint);
    line.power = power;
    line.cover = cover;
    return line;
  }
  /** One stroke of the brush: ink, with light along it until it dries. */
  private brush(now: number, life: number, from: Point, y: number, to: Point, end: number, width: number, power: number, share: number) {
    this.line('brushed', now, life, from, y, to, end, width, JADE, 1.5 * power, 0.92 * share);
  }
  /** One of her signs before the camera: a stroke that closes, or the star of a drum. */
  private sign(kind: Extract<GlintKind, 'loop' | 'drum'>, now: number, life: number, at: Point, size: number, power: number, cover: number) {
    const sign = this.kit.lights.add(kind, now, life, at.x, CHEST, at.z, size);
    sign.start = size * 0.85;
    sign.line = 0.09;
    sign.stroke = 0.6;
    sign.tint.copy(JADE);
    sign.power = power;
    sign.cover = cover;
  }
  ripple(on: Pick<Effect, 'hostile'>, now: number, life: number, at: Point, from: number, to: number, line: number, tint: Color, power: number, cover = 0.3) {
    const ring = this.ground(on).add('ring', now, life, at.x, at.z, to);
    ring.from = from;
    ring.line = line;
    ring.tint.copy(tint);
    ring.power = power;
    ring.cover = cover;
    return ring;
  }

  /** Two strokes and a stamp, and the two shapes of the last. */
  strike(e: Effect, now: number, share: number) {
    if (!e.to) return;
    const face = toward(e, e.to),
      far = distance(e, e.to),
      power = share * (0.5 + 0.5 * this.light.flash),
      few = share < 1,
      hand = aside(e, face, 0.6, -0.12),
      // The brush sets off before that, if the blow is still to land.
      { lands = 0 } = e,
      met = now + lands,
      // A line that leaves her hand is at its brightest right after.
      leaves = lands ? met - 1 / HZ : now;
    // Straight out of a dash she writes twice: a paler hand follows the first.
    if (e.chained) {
      this.line('comet', now + 0.05, 0.3, aside(e, face, -1.5, 0.32), 0.5, aside(e.to, face, -0.2, 0.3), 1.5, 0.13, COLORS.soul, 1.1 * power);
      const wake = this.kit.marks.add('wake', now, 0.5, e.x - Math.sin(face) * 0.5, e.z - Math.cos(face) * 0.5, 0.36);
      wake.yaw = face;
      wake.length = 1.6;
      wake.stroke = 0.2;
      wake.tint.copy(COLORS.soul);
      wake.power = 0.5 * power;
      wake.cover = 0.2;
    }
    if (e.told || (this.layers && layered(e) && this.layers.swing(e, now))) return;
    if (e.form === 'narrow') {
      // One long stroke down the ground, as broad as what it hits.
      const middle = offset(e, face, 0.4 + far / 2);
      for (const [tint, width, light, cover, life, late] of [
        [INK, stroke.half * 1.1, 0, 0.92, 0.7, 0],
        [JADE, stroke.half * 0.24, 1.3, 0.3, 0.45, AFTER],
      ] as const) {
        const line = this.kit.marks.add('wake', leaves + late, life, middle.x, middle.z, width);
        line.yaw = face;
        line.length = far / 2;
        line.stroke = 0.22;
        line.tint.copy(tint);
        line.power = light * power;
        line.cover = cover * share;
      }
      this.line('comet', leaves, 0.2, hand, CHEST, e.to, 0.7, 0.2, JADE, 1.5 * power);
      if (!few)
        for (let i = 1; i < 5; i++) {
          const p = offset(e, face, (far * i) / 5);
          this.kit.sparks.burst(drops, 2, p.x, 0.15, p.z, Math.sin(face), 0.5, Math.cos(face), INK, 1, lands + i * 0.02);
        }
      return;
    }
    this.line('comet', leaves, 0.16, hand, CHEST, e.to, CHEST, 0.1, JADE, 0.75 * power);
    if (e.form === 'wide') {
      // The sign bursts: its strokes fly apart along the ground.
      const reach = stroke.burst;
      this.ripple(e, met, 0.55, e.to, 0.3, reach, 0.42, INK, 0, 0.92 * share);
      this.ripple(e, met + AFTER, 0.42, e.to, 0.2, reach, 0.07, JADE, 1.1 * power);
      for (let i = 0; i < 6; i++) {
        const a = face + (i * Math.PI) / 3 + 0.3,
          p = offset(e.to, a, reach * 0.55),
          line = this.kit.marks.add('wake', met, 0.45, p.x, p.z, 0.2);
        line.yaw = a;
        line.length = reach * 0.42;
        line.stroke = 0.25;
        line.tint.copy(i % 2 ? JADE : INK);
        line.power = i % 2 ? 1.1 * power : 0;
        line.cover = (i % 2 ? 0.3 : 0.92) * share;
      }
      this.kit.sparks.burst(drops, few ? 2 : 9, e.to.x, 0.5, e.to.z, 0, 1, 0, INK, 1, lands);
      return;
    }
    const n = e.amount === 3 ? 2 : e.amount === 2 ? 1 : 0,
      front = { x: e.to.x, z: e.to.z + 0.4 };
    // It stands on somebody who may be about to strike, so he is seen through it.
    if (n === 2) this.sign('drum', met, 0.4, front, 0.95, 0.6 * power, 0.4 * share);
    else {
      const [x, y, tx, ty] = STROKES[n];
      this.brush(now, 0.4, { x: front.x + x, z: front.z }, CHEST + y, { x: front.x + tx, z: front.z }, CHEST + ty, 0.2, power, share);
    }
    if (!few) this.kit.sparks.burst(drops, 2 + n, front.x, CHEST, front.z, Math.sin(face), 0.3, Math.cos(face), INK, 1, lands);
  }

  private known({ x, z, ring, hostile }: Point & Pick<Effect, 'ring' | 'hostile'>, family?: Family) {
    return this.circles.filter(
      (c) => c.hostile === hostile && (ring ? c.ring === ring : distance(c, { x, z }) < 0.3) && (!family || c.family === family),
    );
  }
  private add(at: Point, e: Effect, family: Family, tier: number, now: number, share: number) {
    const { ring, hostile } = e,
      inner = this.known({ x: at.x, z: at.z, ring, hostile }).length > 0,
      circle: Circle = {
        ...{ x: at.x, z: at.z, ring, radius: wide(e), family, tier, inner, hostile },
        ...{ born: now, beat: now, beats: array.beats, left: array.beats, share },
      };
    this.circles.push(circle);
    return circle;
  }
  /** The brush goes down: a line runs out to the place and closes there. */
  place(e: Effect, now: number, share: number) {
    if (!e.to || !e.family) return;
    const circle = this.add(e.to, e, e.family, e.amount ?? 1, now, share),
      power = share * (0.5 + 0.5 * this.light.flash),
      face = toward(e, e.to),
      far = distance(e, e.to);
    circle.face = toward(e.to, e);
    if (circle.inner) return;
    if (this.real(share, e)) return;
    this.line('comet', now, DRAWN * 0.7, aside(e, face, 0.5), 0.9, e.to, 0.06, 0.16, e.hostile ? COLORS.hostile : JADE, 1.2 * power);
    if (far > 1) {
      const middle = offset(e, face, far / 2),
        line = this.ground(e).add('wake', now, 0.6, middle.x, middle.z, 0.24);
      line.yaw = face;
      line.length = far / 2;
      line.stroke = 0.3;
      line.tint.copy(INK);
      line.power = 0;
      line.cover = 0.92 * share;
    }
    this.ripple(e, now, DRAWN * 1.3, e.to, circle.radius * 1.12, circle.radius, 0.42, INK, 0, 0.92 * share);
  }
  /** It goes off, first with everything it has and then as steadily as it burns. */
  pulse(e: Effect, now: number, share: number) {
    if (e.ring && now - (this.spent.get(e.ring) ?? -Infinity) < PATIENT) return;
    const family = e.family ?? 'slash',
      // Somebody who has just come near has not seen it drawn.
      circle = this.known(e, family)[0] ?? this.add(e, e, family, 1, now - 1, share),
      radius = wide(e),
      left = e.amount ?? 0,
      opening = !!e.chained,
      tint = inkFor({ ...e, family }),
      power = share * (0.4 + 0.6 * this.light.flash) * (opening ? 1 : 0.42),
      size = 0.9 + 0.05 * circle.tier,
      few = share < 1,
      deep = this.deep(e);
    // It burns where the server has it, which may have moved it.
    if (now - (circle.ahead ?? -Infinity) > PATIENT) Object.assign(circle, { x: e.x, z: e.z, radius });
    Object.assign(circle, { left, beats: opening ? left + 1 : Math.max(left + 1, circle.beats), beat: now, share });
    // Its rim has fallen in, or it is on its way to another place.
    if ((circle.size ?? 1) < 0.5) return;
    if (this.real(share, e)) return this.hand!.beat({ ...e, radius }, family, opening, now);
    this.ripple(e, now, opening ? 0.55 : 0.4, e, circle.inner ? 0.1 : 0.4, radius * size, deep ? 0.09 : opening ? 0.24 : 0.1, tint, (deep ? 0.8 : 1.2) * power);
    if (deep && !few && !circle.inner) this.curtain(e, radius * size, opening ? 1.5 : 0.7, opening ? 0.7 : 0.45, tint, (opening ? 1.2 : 1.6) * power, now);
    if (few && !opening) return;
    if (family === 'slash') {
      // Phong Trận: wind that goes round, close above the ground.
      const { walls } = this.kit;
      // With depth it is one of her rings that goes round, for a crescent is the trace of a blade.
      if (deep && walls)
        for (let i = 0; i < (opening ? 2 : 1); i++) {
          const dial = walls.add('dial', now + 0.04 * i, 0.5, e.x, 0.3 + 0.35 * i, e.z);
          dial.tint.copy(tint);
          Object.assign(dial, { from: radius * size * (0.35 - 0.05 * i), to: radius * size * (0.92 - 0.16 * i), width: 0.5, height: 0, lean: (i % 2 ? -1 : 1) * (18.6 - 4 * i), power: (opening ? 1.1 : 0.8) * power, cover: 0.25 });
        }
      else
        for (let i = 0; i < (opening ? 3 : 1); i++) {
          const arc = (e.hostile ? this.kit.arcs : this.kit.gusts).add(now + 0.04 * i, 0.24, 0.3);
          arc.at.set(e.x, 0.35 + 0.4 * i, e.z);
          arc.facing = circle.beat * 2.3 + i * 2.1;
          arc.from = 0;
          arc.to = 4.4;
          arc.reach = radius * size * (1 - 0.16 * i);
          arc.width = 0.75;
          arc.gather = 0.1;
          arc.thick = 0.1;
          arc.tint.copy(tint);
          arc.power = 1.1 * power;
        }
    } else if (family === 'pierce') {
      // Lôi Trận: bolts that come down in broken pieces.
      this.storm(e, opening ? 4 : 1, now, tint, power * (opening ? 1.2 : 1.8), share);
    } else {
      // Thạch Trận: the ground breaks and jumps.
      if (opening) {
        const crack = this.ground(e).add('crack', now, 1.6, e.x, e.z, radius * 0.86 * size);
        crack.line = 0.08;
        crack.tint.copy(tint);
        crack.power = 0.8 * power;
        crack.cover = 0.55;
      }
      for (let i = 0; i < (opening ? 7 : 2); i++) {
        const at = offset(e, i * 2.4 + circle.beat, radius * (0.35 + 0.08 * (i % 7)));
        this.line('cut', now + 0.02 * i, 0.3, at, 0, at, opening ? 1.1 : 0.6, 0.16, tint, 1.3 * power);
        this.kit.sparks.burst(chips, 2, at.x, 0.1, at.z, 0, 1, 0, tint, power, 0.02 * i);
      }
    }
  }
  /** Short strokes that climb where its rim is. */
  curtain({ x, z }: Point, radius: number, height: number, life: number, tint: Color, power: number, now: number, to = radius) {
    const { plain, walls } = this.kit;
    if (plain || !walls) return;
    const curtain = walls.add('curtain', now, life, x, 0.02, z);
    curtain.tint.copy(tint);
    Object.assign(curtain, { from: radius, to, width: 5, height, lean: 0.04, power, cover: 0.2 });
  }
  /** So many bolts inside a circle, one soon after the other. Of somebody else's there are half as many. */
  storm(e: Effect, bolts: number, now: number, tint: Color, power: number, share: number) {
    if (share < 1) bolts = Math.ceil(bolts / 2);
    for (let i = 0; i < bolts; i++)
      this.bolt(e, offset(e, Math.random() * Math.PI * 2, wide(e) * (0.25 + 0.6 * Math.random())), now + 0.03 * i, tint, power, share);
  }
  /** Lightning in three pieces, each of them one line with edges of ink. */
  bolt(on: Pick<Effect, 'hostile'>, at: Point, now: number, tint: Color, power: number, share: number) {
    let x = at.x + (Math.random() - 0.5) * 0.9,
      y = 3.4;
    const side = Math.sign(x - at.x);
    for (const [end, out] of [
      [2.1, -0.34],
      [1.25, 0.26],
      [0.02, 0],
    ]) {
      // A line is thin at both ends. Each runs on past the next one, so the bolt does not come apart.
      const to = at.x + side * out,
        over = 0.45,
        z = at.z;
      this.line('brushed', now, 0.26, { x: x - (to - x) * over, z }, y + (y - end) * over, { x: to + (to - x) * (end > 1 ? over : 0), z }, end - (end > 1 ? (y - end) * over : 0), 0.13, tint, 2.2 * power, 0.85 * share);
      x = to;
      y = end;
    }
    const glow = this.ground(on).add('glow', now, 0.3, at.x, at.z, 0.7);
    glow.tint.copy(tint);
    glow.power = power;
    glow.cover = 0.2;
  }
  /** What a beat does to one of those inside: a cut of wind, a bolt, or the ground under his feet. */
  touch(at: Effect, family: Family, now: number, share: number) {
    const tint = FAMILY_COLORS[family],
      power = share * (0.35 + 0.65 * this.light.flash),
      few = share < 1;
    if (this.real(share, at)) return this.hand!.touch(at, family, now, tint);
    if (family === 'slash') {
      const a = now * 5;
      for (const lean of few ? [0.35] : [0.35, -0.35])
        this.line('cut', now, 0.22, offset(at, a, -0.55), CHEST - lean, offset(at, a, 0.55), CHEST + lean, 0.075, tint, 1.4 * power);
    } else if (family === 'pierce') {
      if (!few) this.bolt(at, at, now, tint, 0.8 * power, share);
      const star = this.kit.lights.add('star', now, 0.2, at.x, CHEST, at.z, 0.6);
      star.tint.copy(tint);
      star.power = 1.1 * power;
      star.pull = 1;
    } else {
      this.ripple(at, now, 0.36, at, 0.15, 0.85, 0.14, tint, 0.8 * power);
      this.kit.sparks.burst(chips, few ? 1 : 5, at.x, 0.2, at.z, 0, 1, 0, tint, power);
    }
  }
  /** The ink runs dry and what is left of the paper rises. */
  fade(e: Effect, now: number, share: number) {
    const gone = this.known(e),
      radius = wide(e);
    for (const c of gone) this.circles.splice(this.circles.indexOf(c), 1);
    if (!gone.length) return;
    if (this.real(share, e)) return this.rings!.leaves(gone[0], lightOf(tintOf(gone[0])), now, false);
    const power = share * (0.4 + 0.6 * this.light.flash);
    this.ripple(e, now, 0.8, e, radius, radius * 0.55, 0.3, INK, 0, 0.92 * share);
    for (let i = 0; i < (share < 1 ? 3 : 8); i++) {
      const p = offset(e, (i * Math.PI) / 4, radius * 0.9);
      this.kit.sparks.burst(ash, 2, p.x, 0.1, p.z, 0, 1, 0, i % 2 ? JADE : tintOf(gone[0]), 1.6 * power, 0.03 * i, 0.2);
    }
  }

  /** Whatever he was about to do: the ink of it falls out of his hand. */
  spill(e: Effect, now: number, share: number) {
    const few = share < 1;
    this.kit.sparks.burst(drops, few ? 3 : 9, e.x, CHEST, e.z, 0, -0.4, 0, INK, 1);
    this.ripple(e, now, 0.4, e, 0.5, 0.2, 0.12, INK, 0, 0.7 * share);
  }

  /** A written seal before her. A clean one is a whole drum, the root of those who wait. */
  block(e: Effect, now: number, share: number) {
    const power = share * (0.35 + 0.65 * this.light.flash),
      at = { x: e.x, z: e.z + 0.45 };
    // It stands before her, so it is thin enough to see her through it, and soon gone.
    if (e.amount) this.sign('drum', now, 0.38, at, 0.7, 0.5 * power, 0.35 * share);
    else this.sign('loop', now, 0.32, at, 0.6, 0.9 * power, 0.8 * share);
  }
  /** What a clean block gives back runs down the brush. */
  mend(e: Effect, now: number) {
    for (const side of [-1, 1])
      this.line('comet', now, 0.45, { x: e.x + side * 0.5, z: e.z + 0.45 }, 1.7, { x: e.x, z: e.z + 0.1 }, 1.1, 0.1, JADE, 1.1);
  }

  /** Trấn Lộ, for this frame: how far the mark holds, and a line to each circle that stands longer because of it. */
  held(ward: Point, now: number) {
    const { marks } = this.kit;
    marks.circle(ward.x, ward.z, wardReach, 0.07, 0.62, JADE, 0.5, 0.25);
    marks.circle(ward.x, ward.z, 0.55, 0.12, 0.2, COLORS.soul, 1, 0.4);
    for (const c of this.circles) {
      if (c.inner || c.beats <= array.beats || distance(c, ward) > wardReach + 0.05) continue;
      const far = distance(c, ward),
        a = toward(ward, c);
      if (far > c.radius + 0.6) {
        const half = (far - c.radius - 0.55) / 2,
          middle = offset(ward, a, 0.55 + half);
        marks.streak(middle.x, middle.z, a, 0.13, half, now, COLORS.soul, 0.9, 0.35);
      }
      // Four pegs keep it where it is.
      for (let i = 0; i < 4; i++) {
        const b = a + Math.PI + (i * Math.PI) / 2,
          p = offset(c, b, c.radius);
        marks.streak(p.x, p.z, b, 0.16, 0.42, now, COLORS.soul, 1.1, 0.45);
      }
    }
  }

  /** The circles that burn, for this frame. His own lie on top. `still`: for eyes that bear no motion. */
  draw(now: number, still = false) {
    if (this.rings) {
      this.rings.flash = this.light.flash;
      this.rings.draw(now);
    }
    // The end of some was not heard of.
    for (let i = this.circles.length - 1; i >= 0; i--) if (now - Math.max(this.circles[i].beat, this.circles[i].struck ?? 0) > 2.4) this.circles.splice(i, 1);
    for (const own of TURNS) {
      whose.own = own;
      for (const c of this.circles) if (own === (c.share === 1)) this.burn(c, now, still);
    }
    whose.own = true;
  }
  /** One circle: a thick rim of ink, and teeth on it that go out like the time that is left. */
  private burn(c: Circle, now: number, still: boolean) {
    const { size = 1, lit = 1 } = c;
    if (this.real(c.share, c)) return c.inner ? undefined : this.rings!.circle(c, lightOf(tintOf(c)), now, still, DRAWN, LEAD);
    if (size < 0.05) return;
    const marks = this.ground(c),
      tint = tintOf(c),
      wide = c.radius >= grand.radius,
      outer = c.outer ?? (wide ? 1 : 0),
      radius = (wide ? array.radius : c.radius) * size,
      age = now - c.born,
      written = Math.min(1, age / DRAWN),
      deep = this.deep(c);
    const ink = deep ? Math.min(1, age / (DRAWN - LEAD)) : written,
      jade = deep ? Math.max(0, age - LEAD) / (DRAWN - LEAD) : written,
      total = Math.max(1, c.beats),
      since = c.left < total ? Math.min(1, now - c.beat) : 0,
      left = written < 1 ? jade : Math.max(0.02, (c.left + 1 - since) / total),
      beat = Math.exp(-(now - Math.max(c.beat, c.struck ?? 0)) * 4),
      power = c.share * (0.55 + 0.35 * beat) * lit;
    if (!c.inner) {
      // It snaps shut, and that is when it is brightest.
      const locks = deep && written === 1 ? 1 + 0.45 * Math.exp(-9 * (age - DRAWN)) : 1;
      this.rim(c, radius, tint, power * locks * (deep && c.share === 1 ? lerp(CALM.one, CALM.wide, outer) : 1), left, ink, outer < 0.99);
      if (outer > 0.01) this.widened(c, size, outer, tint, power, left, beat, still ? 0 : now * BAND.turns);
    }
    if (deep && !c.inner && c.share === 1) this.rises(c, radius, tint, power, beat, age, jade, still ? 0 : now);
    if (written < 1) return;
    const reach = (c.inner ? 1.25 : 2.35) * size;
    if (c.share < 1) {
      // Somebody else's: enough to see whose ground it is.
      marks.circle(c.x, c.z, reach * 0.6, 0.07, 0.5, tint, 0.8 * power, 0.25);
      return;
    }
    if (c.family === 'slash')
      for (let arm = 0; arm < 3; arm++)
        for (let j = 0; j < 3; j++) {
          const a = (arm * Math.PI * 2) / 3 + j * 0.42 + now * 1.5,
            p = offset(c, a, reach * (1 - 0.2 * j));
          marks.streak(p.x, p.z, a + Math.PI / 2 + 0.35, 0.13 - 0.025 * j, 0.52 * (reach / 2.35), now, tint, power, 0.4);
        }
    else if (c.family === 'pierce')
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 4,
          half = reach * (j % 2 ? 0.2 : 0.36),
          p = offset(c, a, reach - half);
        marks.streak(p.x, p.z, a, 0.09, half, now, tint, power * (0.75 + 0.25 * Math.sin(now * 31 + j * 5)), 0.4);
      }
    else
      for (let j = 0; j < 8; j++) {
        // Two squares, one across the other.
        const a = (j * Math.PI) / 4,
          half = reach * 0.68,
          p = offset(c, a, half);
        marks.streak(p.x, p.z, a + Math.PI / 2, j % 2 ? 0.07 : 0.12, half, now, tint, power * (j % 2 ? 0.6 : 1), 0.4);
      }
  }
  /** What has only lain on the ground until then lifts off it as soon as it closes: a second rim of strokes and dots in the air, which stays
   * faint, so that everybody inside is seen, and burns up with every beat. */
  private rises(c: Circle, radius: number, tint: Color, power: number, beat: number, age: number, jade: number, turns: number) {
    const { walls } = this.kit;
    if (!walls) return;
    const up = smooth(0, FLOATS.after, age - DRAWN),
      closed = Math.min(1, jade) * DIAL_CLOSES,
      strong = power * lerp(1.1, FLOATS.rests + 0.75 * beat, up);
    walls.draw('dial', c.x, lerp(0.08, FLOATS.high, up), c.z, radius * 0.98, 0.42, 0, Math.round(radius * 11) + FLOATS.turns, tint, 0.25, strong, closed, 0, turns);
  }
  /** A thick ring of ink. The outermost one has teeth, which tell how long it still burns. */
  private rim(c: Circle, radius: number, tint: Color, power: number, left: number, written: number, outermost: boolean) {
    const marks = this.ground(c),
      deep = this.deep(c),
      thick = Math.min(deep ? 0.26 : 0.42, radius * 0.3);
    marks.circle(c.x, c.z, radius * 0.95, thick, 0.1, INK, 0, 0.92 * c.share, written);
    // Somebody else's ground has no teeth: his rim is whole, like that of every danger.
    if (c.hostile || !outermost) marks.circle(c.x, c.z, radius, deep ? 0.05 : 0.1, 0.1, tint, (deep ? 0.8 : 1.25) * power, 0.35 * (c.hostile ? 1 : c.share), outermost ? left : 1);
    else if (deep) marks.teeth(c.x, c.z, 0, radius + 0.06, Math.min(0.32, radius * 0.4), Math.max(8, Math.round(radius * 13)), tint, 1.35 * power, 0.75 * c.share, left, 'links');
    else marks.teeth(c.x, c.z, 0, radius + 0.06, Math.min(0.3, radius * 0.4), Math.round(radius * 12), tint, 1.25 * power, 0.7 * c.share, left);
  }
  /** Đại Trận: a second rim, and between the two a band out of the face of a drum. It is ink, and only its edges have the colour of
   * the system, so the middle stays free. */
  private widened(c: Circle, size: number, outer: number, tint: Color, power: number, left: number, beat: number, turn: number) {
    const radius = lerp(array.radius, grand.radius, outer) * size;
    this.rim(c, radius, tint, power * outer * (this.deep(c) && c.share === 1 ? CALM.wide : 1), left, outer, outer >= 0.99);
    const open = c.opens ?? 1;
    // What a rival has on the ground is nothing but a warning.
    if (open <= 0 || c.hostile) return;
    const show = (high: number, colour: Color, light: number, cover: number) =>
      this.kit.faces.show(c.x, high, c.z, radius * 0.99, turn, Math.PI / 2, 0, lerp(BAND.starts, 1, open), colour, light, cover, BAND.from);
    // Bronze is dark by itself, and one of it does for both.
    if (this.kit.depth?.on) return show(0.05, tint, 0.5 * (c.share === 1 ? (c.glow ?? BAND.rests) * (1 + 1.2 * beat) : 0.2), 0.9 * c.share);
    show(0.045, INK, 0.02 * c.share, c.share);
    if (c.share === 1) show(0.055, tint, BAND.power * (c.glow ?? BAND.rests) * (1 + 1.5 * beat), 0);
  }
  /** For the hand that writes: a wet tip while a stroke is under way. */
  tip(at: Vector3, power: number) {
    this.kit.lights.draw('halo', at, 0.14, 0, JADE, power, 0.2, 0.4);
  }
}
