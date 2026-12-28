import { Color, type Vector3 } from 'three';
import type { Family } from '../world/build';
import { wardReach } from '../world/arts';
import { array, stroke } from '../world/callings';
import type { Effect } from '../world/protocol';
import { distance, offset, toward, type Point } from '../world/shore';
import type { Arcs } from './vfx/arcs';
import type { Glints } from './vfx/glints';
import type { Marks } from './vfx/marks';
import { FAMILY_COLORS } from './palette';
import { COLORS } from './vfx/shading';
import type { SparkRecipe, Sparks } from './vfx/sparks';
import { PALMS } from './worldFists';

/** Wet ink, and the pale jade light that shines around it. Ink hides what is behind it, so it also reads on snow. */
const INK = new Color('#10191a');
const JADE = new Color('#bfe6cf');
const drops: SparkRecipe = {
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
const chips: SparkRecipe = {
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
const ash: SparkRecipe = { ...chips, kind: 'mote', life: [0.7, 1.5], speed: [0.2, 0.7], lift: [0.6, 1.5], gravity: -0.1, glow: 0.8 };
const CHEST = 1.2;
/** Seconds the brush takes to close a circle: as long as it is before it goes off. */
const DRAWN = array.first;
const aside = (p: Point, face: number, far: number, side = 0) => offset(offset(p, face, far), face + Math.PI / 2, side);
/** The strokes of the sign: from and to, sideways and up from its middle. It is written towards the camera, whichever way
 * she strikes, or it would be a line. */
const SIGN = [[[-0.72, 0.1, 0.72, 0.2]], [[0.03, 0.8, -0.05, -0.8]], [[0.62, 0.64, -0.6, -0.66], [-0.6, 0.6, 0.64, -0.64]]] as const;

type Circle = Point & {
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
};

/** What an array master does: strokes that write a sign on somebody, and circles that keep burning where they were drawn. */
export class WorldSeals {
  field = false;
  readonly circles: Circle[] = [];
  constructor(
    private readonly arcs: Arcs,
    private readonly lights: Glints,
    private readonly sparks: Sparks,
    private readonly marks: Marks,
    private readonly light: { readonly flash: number },
  ) {}
  clear() {
    this.circles.length = 0;
  }

  private line(kind: 'cut' | 'comet', now: number, life: number, from: Point, y: number, to: Point, end: number, width: number, tint: Color, power: number, cover = 0.4) {
    const line = this.lights.add(kind, now, life, from.x, y, from.z, width);
    line.to.set(to.x, end, to.z);
    line.tint.copy(tint);
    line.power = power;
    line.cover = cover;
    return line;
  }
  /** One stroke of the brush: ink with light along it. */
  private brush(now: number, life: number, from: Point, y: number, to: Point, end: number, width: number, power: number, share: number) {
    this.line('cut', now, life * 1.25, from, y, to, end, width * 1.5, INK, 0.25 * share, 0.85 * share);
    this.line('cut', now, life, from, y, to, end, width * 0.6, JADE, 1.5 * power, 0.3);
  }
  private ring(now: number, life: number, at: Point, y: number, size: number, tint: Color, power: number, line = 0.05) {
    const ring = this.lights.add('ring', now, life, at.x, y, at.z, size);
    ring.start = 0.85;
    ring.line = line;
    ring.stroke = 0.6;
    ring.tint.copy(tint);
    ring.power = power;
    return ring;
  }
  private ripple(now: number, life: number, at: Point, from: number, to: number, line: number, tint: Color, power: number, cover = 0.3) {
    const ring = this.marks.add('ring', now, life, at.x, at.z, to);
    ring.from = from;
    ring.line = line;
    ring.tint.copy(tint);
    ring.power = power;
    ring.cover = cover;
    return ring;
  }

  /** Three strokes of one sign, and the two shapes of the last. */
  strike(e: Effect, now: number, share: number) {
    if (!e.to) return;
    const face = toward(e, e.to),
      far = distance(e, e.to),
      power = share * (0.5 + 0.5 * this.light.flash),
      few = share < 1,
      hand = aside(e, face, 0.6, -0.12);
    // Straight out of a dash she writes twice: a paler hand follows the first.
    if (e.chained) {
      this.line('comet', now + 0.05, 0.3, aside(e, face, -1.5, 0.32), 0.5, aside(e.to, face, -0.2, 0.3), 1.5, 0.13, COLORS.soul, 1.1 * power);
      const wake = this.marks.add('wake', now, 0.5, e.x - Math.sin(face) * 0.5, e.z - Math.cos(face) * 0.5, 0.36);
      wake.yaw = face;
      wake.length = 1.6;
      wake.stroke = 0.2;
      wake.tint.copy(COLORS.soul);
      wake.power = 0.5 * power;
      wake.cover = 0.2;
    }
    if (e.form === 'narrow') {
      // One long stroke down the ground, as broad as what it hits.
      const middle = offset(e, face, 0.4 + far / 2);
      for (const [tint, width, light, cover, life] of [
        [INK, stroke.half * 1.05, 0.2, 0.85, 0.7],
        [JADE, stroke.half * 0.5, 1.5, 0.3, 0.45],
      ] as const) {
        const line = this.marks.add('wake', now, life, middle.x, middle.z, width);
        line.yaw = face;
        line.length = far / 2;
        line.stroke = 0.22;
        line.tint.copy(tint);
        line.power = light * power;
        line.cover = cover * share;
      }
      this.line('comet', now, 0.2, hand, CHEST, e.to, 0.7, 0.2, JADE, 1.5 * power);
      if (!few)
        for (let i = 1; i < 5; i++) {
          const p = offset(e, face, (far * i) / 5);
          this.sparks.burst(drops, 2, p.x, 0.15, p.z, Math.sin(face), 0.5, Math.cos(face), INK, 1, i * 0.02);
        }
      return;
    }
    this.line('comet', now, 0.16, hand, CHEST, e.to, CHEST, 0.1, JADE, 0.75 * power);
    if (e.form === 'wide') {
      // The sign bursts: its strokes fly apart along the ground.
      const reach = stroke.burst;
      this.ripple(now, 0.5, e.to, 0.3, reach, 0.2, INK, 0.2, 0.7 * share);
      this.ripple(now, 0.42, e.to, 0.2, reach, 0.12, JADE, 1.1 * power);
      for (let i = 0; i < 6; i++) {
        const a = face + (i * Math.PI) / 3 + 0.3,
          p = offset(e.to, a, reach * 0.55),
          line = this.marks.add('wake', now, 0.45, p.x, p.z, 0.2);
        line.yaw = a;
        line.length = reach * 0.42;
        line.stroke = 0.25;
        line.tint.copy(i % 2 ? JADE : INK);
        line.power = (i % 2 ? 1.1 : 0.25) * power;
        line.cover = (i % 2 ? 0.3 : 0.8) * share;
      }
      this.sparks.burst(drops, few ? 2 : 9, e.to.x, 0.5, e.to.z, 0, 1, 0, INK, 1);
      return;
    }
    const n = e.amount === 3 ? 2 : e.amount === 2 ? 1 : 0,
      front = { x: e.to.x, z: e.to.z + 0.4 };
    for (const [i, [x, y, tx, ty]] of SIGN[n].entries())
      this.brush(now + 0.05 * i, 0.32, { x: front.x + x, z: front.z }, CHEST + y, { x: front.x + tx, z: front.z }, CHEST + ty, 0.17, power, share);
    // The last stroke closes the sign.
    if (n === 2) {
      this.ring(now + 0.05, 0.34, front, CHEST, 0.95, INK, 0.3, 0.09).cover = 0.8 * share;
      this.ring(now + 0.05, 0.3, front, CHEST, 0.92, JADE, 1.2 * power);
    }
    if (!few) this.sparks.burst(drops, 2 + n, front.x, CHEST, front.z, Math.sin(face), 0.3, Math.cos(face), INK, 1);
  }

  private known(at: Point, family?: Family, hostile?: true) {
    return this.circles.filter((c) => c.hostile === hostile && distance(c, at) < 0.3 && (!family || c.family === family));
  }
  private add(at: Point, family: Family, tier: number, now: number, share: number, hostile?: true) {
    const inner = this.known(at, undefined, hostile).length > 0,
      circle: Circle = { x: at.x, z: at.z, family, tier, inner, hostile, born: now, beat: now, beats: array.beats, left: array.beats, share };
    this.circles.push(circle);
    return circle;
  }
  /** The brush goes down: a line runs out to the place and closes there. */
  place(e: Effect, now: number, share: number) {
    if (!e.to || !e.family) return;
    const circle = this.add(e.to, e.family, e.amount ?? 1, now, share, e.hostile),
      power = share * (0.5 + 0.5 * this.light.flash),
      face = toward(e, e.to),
      far = distance(e, e.to);
    if (circle.inner) return;
    this.line('comet', now, DRAWN * 0.7, aside(e, face, 0.5), 0.9, e.to, 0.06, 0.16, e.hostile ? COLORS.hostile : JADE, 1.2 * power);
    if (far > 1) {
      const middle = offset(e, face, far / 2),
        line = this.marks.add('wake', now, 0.6, middle.x, middle.z, 0.24);
      line.yaw = face;
      line.length = far / 2;
      line.stroke = 0.3;
      line.tint.copy(INK);
      line.power = 0.2;
      line.cover = 0.8 * share;
    }
    this.ripple(now, DRAWN * 1.3, e.to, array.radius * 1.12, array.radius, 0.16, INK, 0.2, 0.8 * share);
  }
  /** It goes off, first with everything it has and then as steadily as it burns. */
  pulse(e: Effect, now: number, share: number) {
    const family = e.family ?? 'slash',
      // Somebody who has just come near has not seen it drawn.
      circle = this.known(e, family, e.hostile)[0] ?? this.add(e, family, 1, now - 1, share, e.hostile),
      left = e.amount ?? 0,
      opening = !!e.chained,
      tint = e.hostile ? COLORS.hostile : this.field ? FAMILY_COLORS[family] : PALMS[family],
      power = share * (0.4 + 0.6 * this.light.flash) * (opening ? 1 : 0.42),
      size = 0.9 + 0.05 * circle.tier,
      few = share < 1;
    Object.assign(circle, { left, beats: opening ? left + 1 : Math.max(left + 1, circle.beats), beat: now, share });
    this.ripple(now, opening ? 0.55 : 0.4, e, circle.inner ? 0.1 : 0.4, array.radius * size, opening ? 0.24 : 0.1, tint, 1.2 * power);
    if (few && !opening) return;
    if (family === 'slash') {
      // Phong Trận: wind that goes round, close above the ground.
      for (let i = 0; i < (opening ? 3 : 1); i++) {
        const arc = this.arcs.add(now + 0.04 * i, 0.24, 0.3);
        arc.at.set(e.x, 0.35 + 0.4 * i, e.z);
        arc.facing = circle.beat * 2.3 + i * 2.1;
        arc.from = 0;
        arc.to = 4.4;
        arc.reach = array.radius * size * (1 - 0.16 * i);
        arc.width = 0.75;
        arc.gather = 0.1;
        arc.thick = 0.1;
        arc.tint.copy(tint);
        arc.power = 1.1 * power;
      }
    } else if (family === 'pierce') {
      // Lôi Trận: a bolt that comes down in broken pieces.
      for (let i = 0; i < (opening ? 4 : 1); i++) {
        const a = Math.random() * Math.PI * 2,
          at = offset(e, a, array.radius * (0.25 + 0.6 * Math.random()));
        this.bolt(at, now + 0.03 * i, tint, power * (opening ? 1.2 : 1.8));
      }
    } else {
      // Thạch Trận: the ground breaks and jumps.
      if (opening) {
        const crack = this.marks.add('crack', now, 1.6, e.x, e.z, array.radius * 0.86 * size);
        crack.line = 0.08;
        crack.tint.copy(tint);
        crack.power = 0.8 * power;
        crack.cover = 0.55;
      }
      for (let i = 0; i < (opening ? 7 : 2); i++) {
        const at = offset(e, i * 2.4 + circle.beat, array.radius * (0.35 + 0.08 * (i % 7)));
        this.line('cut', now + 0.02 * i, 0.3, at, 0, at, opening ? 1.1 : 0.6, 0.16, tint, 1.3 * power);
        this.sparks.burst(chips, 2, at.x, 0.1, at.z, 0, 1, 0, tint, power, 0.02 * i);
      }
    }
  }
  private bolt(at: Point, now: number, tint: Color, power: number) {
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
        over = 0.3,
        z = at.z;
      this.line('cut', now, 0.24, { x: x - (to - x) * over, z }, y + (y - end) * over, { x: to + (to - x) * (end > 1 ? over : 0), z }, end - (end > 1 ? (y - end) * over : 0), 0.13, tint, 2 * power);
      x = to;
      y = end;
    }
    const glow = this.marks.add('glow', now, 0.3, at.x, at.z, 0.7);
    glow.tint.copy(tint);
    glow.power = power;
    glow.cover = 0.2;
  }
  /** What a beat does to one of those inside: a cut of wind, a bolt, or the ground under his feet. */
  touch(at: Point, family: Family, now: number, share: number) {
    const tint = PALMS[family],
      power = share * (0.35 + 0.65 * this.light.flash),
      few = share < 1;
    if (family === 'slash') {
      const a = now * 5;
      for (const lean of few ? [0.35] : [0.35, -0.35])
        this.line('cut', now, 0.22, offset(at, a, -0.55), CHEST - lean, offset(at, a, 0.55), CHEST + lean, 0.075, tint, 1.4 * power);
    } else if (family === 'pierce') {
      if (!few) this.bolt(at, now, tint, 0.8 * power);
      const star = this.lights.add('star', now, 0.2, at.x, CHEST, at.z, 0.6);
      star.tint.copy(tint);
      star.power = 1.1 * power;
      star.pull = 1;
    } else {
      this.ripple(now, 0.36, at, 0.15, 0.85, 0.14, tint, 0.8 * power);
      this.sparks.burst(chips, few ? 1 : 5, at.x, 0.2, at.z, 0, 1, 0, tint, power);
    }
  }
  /** The ink runs dry and what is left of the paper rises. */
  fade(e: Effect, now: number, share: number) {
    const gone = this.known(e, undefined, e.hostile);
    for (const c of gone) this.circles.splice(this.circles.indexOf(c), 1);
    if (!gone.length) return;
    const power = share * (0.4 + 0.6 * this.light.flash);
    this.ripple(now, 0.8, e, array.radius, array.radius * 0.55, 0.12, INK, 0.2, 0.7 * share);
    for (let i = 0; i < (share < 1 ? 3 : 8); i++) {
      const p = offset(e, (i * Math.PI) / 4, array.radius * 0.9);
      this.sparks.burst(ash, 2, p.x, 0.1, p.z, 0, 1, 0, i % 2 ? JADE : PALMS[gone[0].family], 1.6 * power, 0.03 * i, 0.2);
    }
  }

  /** A written seal before her. A clean one is a whole sign, the root of those who wait. */
  block(e: Effect, now: number, share: number) {
    const power = share * (0.35 + 0.65 * this.light.flash),
      at = { x: e.x, z: e.z + 0.45 };
    this.ring(now, e.amount ? 0.42 : 0.26, at, CHEST, 0.62, INK, 0.3, 0.1).cover = 0.8 * share;
    this.ring(now, e.amount ? 0.38 : 0.22, at, CHEST, 0.58, JADE, (e.amount ? 1.5 : 0.8) * power);
    if (!e.amount) return;
    for (const sign of SIGN)
      for (const [x, y, tx, ty] of sign)
        this.line('cut', now + 0.03, 0.34, { x: at.x + x * 0.55, z: at.z }, CHEST + y * 0.55, { x: at.x + tx * 0.55, z: at.z }, CHEST + ty * 0.55, 0.07, JADE, 1.2 * power);
  }
  /** What a clean block gives back runs down the brush. */
  mend(e: Effect, now: number) {
    for (const side of [-1, 1])
      this.line('comet', now, 0.45, { x: e.x + side * 0.5, z: e.z + 0.45 }, 1.7, { x: e.x, z: e.z + 0.1 }, 1.1, 0.1, JADE, 1.1);
  }

  /** Trấn Lộ, for this frame: how far the mark holds, and a line to each circle that stands longer because of it. */
  held(ward: Point, now: number) {
    this.marks.circle(ward.x, ward.z, wardReach, 0.07, 0.62, JADE, 0.5, 0.25);
    this.marks.circle(ward.x, ward.z, 0.55, 0.12, 0.2, PALMS.crush, 1, 0.4);
    for (const c of this.circles) {
      if (c.inner || c.beats <= array.beats || distance(c, ward) > wardReach + 0.05) continue;
      const far = distance(c, ward),
        a = toward(ward, c);
      if (far > array.radius + 0.6) {
        const half = (far - array.radius - 0.55) / 2,
          middle = offset(ward, a, 0.55 + half);
        this.marks.streak(middle.x, middle.z, a, 0.13, half, now, PALMS.crush, 0.9, 0.35);
      }
      // Four pegs keep it where it is.
      for (let i = 0; i < 4; i++) {
        const b = a + Math.PI + (i * Math.PI) / 2,
          p = offset(c, b, array.radius);
        this.marks.streak(p.x, p.z, b, 0.16, 0.42, now, PALMS.crush, 1.1, 0.45);
      }
    }
  }

  /** The circles that burn, for this frame. The rim runs out like the time that is left. */
  draw(now: number) {
    for (let i = this.circles.length - 1; i >= 0; i--) {
      const c = this.circles[i];
      // Its end was not heard of.
      if (now - c.beat > 2.4) {
        this.circles.splice(i, 1);
        continue;
      }
      const tint = c.hostile ? COLORS.hostile : this.field ? FAMILY_COLORS[c.family] : PALMS[c.family],
        age = now - c.born,
        written = Math.min(1, age / DRAWN),
        total = Math.max(1, c.beats),
        since = c.left < total ? Math.min(1, now - c.beat) : 0,
        left = written < 1 ? written : Math.max(0.02, (c.left + 1 - since) / total),
        beat = Math.exp(-(now - c.beat) * 4),
        power = c.share * (0.55 + 0.35 * beat);
      if (!c.inner) {
        this.marks.circle(c.x, c.z, array.radius * 0.95, 0.24, 0.1, INK, 0.12, 0.62 * c.share, written);
        this.marks.circle(c.x, c.z, array.radius, 0.1, 0.1, tint, 1.25 * power, 0.35, left);
      }
      if (written < 1) continue;
      const reach = c.inner ? 1.25 : 2.35;
      if (c.share < 1) {
        // Somebody else's: enough to see whose ground it is.
        this.marks.circle(c.x, c.z, reach * 0.6, 0.07, 0.5, tint, 0.8 * power, 0.25);
        continue;
      }
      if (c.family === 'slash')
        for (let arm = 0; arm < 3; arm++)
          for (let j = 0; j < 3; j++) {
            const a = (arm * Math.PI * 2) / 3 + j * 0.42 + now * 1.5,
              p = offset(c, a, reach * (1 - 0.2 * j));
            this.marks.streak(p.x, p.z, a + Math.PI / 2 + 0.35, 0.13 - 0.025 * j, 0.52 * (reach / 2.35), now, tint, power, 0.4);
          }
      else if (c.family === 'pierce')
        for (let j = 0; j < 8; j++) {
          const a = (j * Math.PI) / 4,
            half = reach * (j % 2 ? 0.2 : 0.36),
            p = offset(c, a, reach - half);
          this.marks.streak(p.x, p.z, a, 0.09, half, now, tint, power * (0.75 + 0.25 * Math.sin(now * 31 + j * 5)), 0.4);
        }
      else
        for (let j = 0; j < 8; j++) {
          // Two squares, one across the other.
          const a = (j * Math.PI) / 4,
            half = reach * 0.68,
            p = offset(c, a, half);
          this.marks.streak(p.x, p.z, a + Math.PI / 2, j % 2 ? 0.07 : 0.12, half, now, tint, power * (j % 2 ? 0.6 : 1), 0.4);
        }
    }
  }
  /** For the hand that writes: a wet tip while a stroke is under way. */
  tip(at: Vector3, power: number) {
    this.lights.draw('halo', at, 0.14, 0, JADE, power, 0.2, 0.4);
  }
}
