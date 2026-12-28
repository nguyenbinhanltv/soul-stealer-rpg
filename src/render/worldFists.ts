import { FAMILY_COLORS } from './palette';
import { Color, Vector3 } from 'three';
import type { Family } from '../world/build';
import { crestHue } from '../world/merits';
import type { Effect } from '../world/protocol';
import { distance, offset, toward, type Point } from '../world/shore';
import type { Arcs } from './vfx/arcs';
import type { Glints } from './vfx/glints';
import type { Marks } from './vfx/marks';
import { COLORS } from './vfx/shading';
import type { SparkRecipe, Sparks } from './vfx/sparks';

/** Pale beside the light of a blade: what a fist moves is mostly air and dust. */
const AIR = new Color().copy(COLORS.soul).lerp(new Color(1, 1, 1), 0.55);
const DUST = new Color('#cbb596');
export const PALMS: Record<Family, Color> = {
  slash: new Color(crestHue.slash),
  pierce: new Color(crestHue.pierce),
  crush: new Color(crestHue.crush),
};
const puffs: SparkRecipe = {
  kind: 'puff',
  life: [0.35, 0.7],
  size: [0.1, 0.24],
  speed: [0.6, 1.9],
  spread: 0.6,
  lift: [0.1, 0.5],
  scatter: 0.18,
  drag: 3.2,
  gravity: 0.3,
  glow: 0.5,
  cover: 0.34,
};
const chips: SparkRecipe = {
  kind: 'spark',
  life: [0.16, 0.36],
  size: [0.022, 0.05],
  speed: [2.4, 6.4],
  spread: 0.4,
  lift: [0.1, 1.1],
  scatter: 0.08,
  drag: 3.6,
  gravity: 7,
  glow: 1.5,
  cover: 0.42,
};
/** Height of the shoulders, from where blows go out level. */
const CHEST = 1.24;
const beside = (p: Point, face: number, far: number, side = 0) => offset(offset(p, face, far), face + Math.PI / 2, side);

export type Stance = {
  hands: readonly Vector3[];
  at: Point;
  /** Where the third blow will go, whether the player can still turn it, and how far it reaches. */
  face: number;
  locked: boolean;
  round: boolean;
  reach: number;
  /** Seconds left. */
  left: number;
};

/** What a fist fighter does. Every blow has a shape of its own, so that colour only has to tell the three systems apart. */
export class WorldFists {
  field = false;
  constructor(
    private readonly arcs: Arcs,
    private readonly lights: Glints,
    private readonly sparks: Sparks,
    private readonly marks: Marks,
    private readonly light: { readonly flash: number },
  ) {}

  private streak(
    kind: 'cut' | 'comet',
    now: number,
    life: number,
    from: Point,
    to: Point,
    width: number,
    tint: Color,
    power: number,
    y = CHEST,
    end = y,
  ) {
    const line = this.lights.add(kind, now, life, from.x, y, from.z, width);
    line.to.set(to.x, end, to.z);
    line.tint.copy(tint);
    line.power = power;
    line.cover = 0.4;
    return line;
  }

  private ring(now: number, life: number, at: Point, y: number, size: number, tint: Color, power: number, start = 0.06) {
    const ring = this.lights.add('ring', now, life, at.x, y, at.z, size);
    ring.start = start;
    ring.line = 0.05;
    ring.stroke = 0.7;
    ring.tint.copy(tint);
    ring.power = power;
    return ring;
  }

  /** The three blows and the two shapes of the last one. */
  strike(e: Effect, now: number, share: number) {
    if (!e.to) return;
    const face = toward(e, e.to),
      reach = distance(e, e.to),
      dx = Math.sin(face),
      dz = Math.cos(face),
      power = share * (0.5 + 0.5 * this.light.flash);
    // Straight out of a dash both feet still slide: two lines close to the ground run into the blow.
    if (e.chained)
      for (const side of [-0.3, 0.3]) {
        this.streak('comet', now, 0.3, beside(e, face, -1.7, side), beside(e, face, reach * 0.7, side * 0.4), 0.13, AIR, 1.1 * power, 0.35, 1);
        const wake = this.marks.add('wake', now, 0.5, e.x - dx * 0.4, e.z - dz * 0.4, 0.34);
        wake.yaw = face;
        wake.length = 1.5;
        wake.stroke = 0.2;
        wake.tint.copy(AIR);
        wake.power = 0.4 * power;
        wake.cover = 0.2;
      }
    if (e.form === 'wide') {
      // Around himself on one heel: a level stroke of air that comes back to where it began.
      for (let i = 0; i < 2; i++) {
        const arc = this.arcs.add(now - 0.06 + i * 0.02, 0.17, i ? 0.18 : 0.26);
        arc.at.set(e.x, i ? 0.92 : 1.12, e.z);
        arc.facing = face;
        arc.from = -1.62;
        arc.to = 4;
        arc.reach = (reach + 0.2) * (i ? 0.8 : 1);
        arc.width = reach * (i ? 0.12 : 0.34);
        arc.gather = 0.12;
        arc.thick = i ? 0.08 : 0.18;
        arc.tint.copy(AIR);
        arc.power = (i ? 0.6 : 0.95) * power;
      }
      const rim = this.marks.add('ring', now, 0.5, e.x, e.z, reach + 0.2);
      rim.from = 0.5;
      rim.line = 0.1;
      rim.tint.copy(AIR);
      rim.power = 0.5 * power;
      rim.cover = 0.2;
      for (let i = 0; i < 6; i++) {
        const a = face + (i * Math.PI) / 3,
          p = offset(e, a, reach * 0.8);
        this.sparks.burst(puffs, 2, p.x, 0.1, p.z, Math.sin(a), 0.3, Math.cos(a), DUST, share);
      }
      return;
    }
    if (e.form === 'narrow') {
      // One fist with everything behind it: a needle through rings that get smaller towards its end.
      const from = beside(e, face, 0.4),
        end = beside(e, face, reach + 0.2);
      this.streak('cut', now, 0.32, from, end, 0.1, AIR, 1.8 * power);
      this.streak('cut', now, 0.2, from, end, 0.2, AIR, 0.6 * power);
      for (let i = 0; i < 3; i++) this.ring(now + i * 0.03, 0.26, beside(e, face, reach * (0.45 + 0.25 * i)), CHEST, 0.5 - 0.12 * i, AIR, 0.9 * power);
      this.sparks.burst(chips, share < 1 ? 3 : 10, end.x, CHEST, end.z, dx, 0.04, dz, AIR, power);
      this.sparks.burst(puffs, 3, e.x - dx * 0.3, 0.1, e.z - dz * 0.3, -dx, 0.3, -dz, DUST, share);
      return;
    }
    if (e.amount === 3) {
      // Both palms at once: a wall of air as broad as he is.
      for (const side of [-0.17, 0.17])
        this.streak('comet', now, 0.24, beside(e, face, 0.45, side), beside(e, face, reach, side), 0.13, AIR, 1.1 * power);
      const end = beside(e, face, reach * 0.82);
      this.ring(now, 0.3, end, CHEST - 0.04, 0.72, AIR, 1.1 * power);
      this.ring(now + 0.05, 0.24, end, CHEST - 0.04, 0.42, AIR, 0.7 * power);
      this.sparks.burst(puffs, share < 1 ? 2 : 6, end.x, 0.5, end.z, dx, 0.2, dz, DUST, share);
      return;
    }
    // Left, then right, each from its own shoulder.
    const side = e.amount === 1 ? 0.15 : -0.15,
      end = beside(e, face, reach * 0.86, side * 0.4);
    this.streak('comet', now, 0.2, beside(e, face, 0.35, side), end, 0.11, AIR, 1.15 * power);
    this.ring(now + 0.02, 0.2, end, CHEST, 0.34, AIR, 0.8 * power);
    if (share === 1) this.sparks.burst(chips, 3, end.x, CHEST, end.z, dx, 0.1, dz, AIR, 0.7 * power);
  }

  /** Song Kình on its way: both fists drawn behind him and the dust he kicks up. */
  rush(e: Effect, now: number, share: number) {
    if (!e.to) return;
    const face = toward(e, e.to),
      far = distance(e, e.to),
      power = share * (0.5 + 0.5 * this.light.flash);
    for (const side of [-0.24, 0.24])
      this.streak('comet', now, 0.36, beside(e, face, -0.2, side), beside(e, face, far + 0.3, side), 0.15, e.hostile ? COLORS.hostile : AIR, 1.2 * power, 1.05, 1.2);
    const middle = offset(e, face, far / 2),
      wake = this.marks.add('wake', now, 0.7, middle.x, middle.z, 0.42);
    wake.yaw = face;
    wake.length = far / 2 + 0.4;
    wake.stroke = 0.3;
    wake.tint.copy(e.hostile ? COLORS.hostile : AIR);
    wake.power = 0.5 * power;
    wake.cover = 0.25;
    const count = Math.ceil(far);
    for (let i = 0; i < count; i++) {
      const p = offset(e, face, (far * i) / count);
      this.sparks.burst(puffs, share < 1 ? 1 : 3, p.x, 0.08, p.z, -Math.sin(face), 0.5, -Math.cos(face), DUST, share, i * 0.03);
    }
  }

  /** Where one of its two blows lands: crossed edges, a needle or a weight, by the system it comes from. */
  palm(e: Effect, now: number, share: number) {
    const at = e.to ?? e,
      family = e.family ?? 'slash',
      tint = e.hostile ? COLORS.hostile : this.field ? FAMILY_COLORS[family] : PALMS[family],
      tier = Math.min(3, Math.max(1, e.amount ?? 1)),
      size = 0.88 + 0.12 * tier,
      face = e.to ? toward(e, e.to) : 0,
      dx = Math.sin(face),
      dz = Math.cos(face),
      power = share * (0.35 + 0.65 * this.light.flash),
      few = share < 1;
    if (family === 'slash') {
      // Liên Kình: many light blows at once, crossing.
      for (let i = 0; i < 3; i++) {
        const lean = [0.5, -0.5, 0.06][i],
          wide = 0.62 * size;
        this.streak('cut', now + i * 0.035, 0.24, beside(at, face, -0.1, -wide), beside(at, face, -0.1, wide), 0.085, tint, 1.5 * power, CHEST - lean, CHEST + lean);
      }
      this.ring(now + 0.05, 0.24, at, CHEST, 0.5 * size, tint, 0.6 * power);
      this.sparks.burst(chips, few ? 2 : 7, at.x, CHEST, at.z, 0, 1, 0, tint, power);
    } else if (family === 'pierce') {
      // Điểm Kình: one finger's breadth, right through and out behind.
      this.streak('cut', now, 0.3, beside(at, face, -0.8), beside(at, face, 1.5 * size), 0.08, tint, 2 * power);
      for (let i = 0; i < 2; i++) this.ring(now + 0.03 * i, 0.22, beside(at, face, 0.3 + 0.5 * i), CHEST, (0.36 - 0.12 * i) * size, tint, power);
      const star = this.lights.add('star', now, 0.24, at.x, CHEST, at.z, 0.7 * size);
      star.tint.copy(tint);
      star.power = 1.3 * power;
      star.pull = 1;
      this.sparks.burst(chips, few ? 2 : 8, at.x + dx * 0.5, CHEST, at.z + dz * 0.5, dx, 0.05, dz, tint, power);
    } else {
      // Băng Kình: a weight that goes down through whoever stands there and breaks the ground.
      this.ring(now, 0.34, at, CHEST - 0.2, 0.82 * size, tint, 1.2 * power).line = 0.12;
      const ground = this.marks.add('ring', now + 0.03, 0.55, at.x, at.z, 1.35 * size);
      ground.from = 0.25;
      ground.line = 0.16;
      ground.tint.copy(tint);
      ground.power = 0.8 * power;
      ground.cover = 0.3;
      if (!few) {
        const crack = this.marks.add('crack', now + 0.03, 1.1, at.x, at.z, 0.95 * size);
        crack.line = 0.05;
        crack.tint.copy(tint);
        crack.power = 0.7 * power;
        crack.cover = 0.5;
      }
      this.sparks.burst(puffs, few ? 2 : 8, at.x, 0.12, at.z, 0, 1, 0, DUST, share);
      this.sparks.burst(chips, few ? 1 : 5, at.x, 0.4, at.z, 0, 1, 0, tint, power);
    }
  }

  /** Forearms crossed before the chest. A clean one closes a ring around it: the root of those who wait. */
  block(e: Effect, now: number, share: number) {
    const power = share * (0.35 + 0.65 * this.light.flash),
      half = 0.36;
    for (const lean of [-1, 1])
      this.streak('cut', now, e.amount ? 0.34 : 0.22, { x: e.x - half, z: e.z + 0.35 }, { x: e.x + half, z: e.z + 0.35 }, 0.12, AIR, (e.amount ? 1.7 : 0.9) * power, CHEST + lean * half, CHEST - lean * half);
    if (e.amount) this.ring(now + 0.05, 0.3, e, CHEST, 0.2, AIR, 1.1 * power, 0.95);
  }

  /** What a clean block gives back runs up both arms. */
  mend(e: Effect, now: number) {
    for (const side of [-1, 1])
      this.streak('comet', now, 0.4, { x: e.x + side * 0.62, z: e.z + 0.3 }, { x: e.x + side * 0.05, z: e.z + 0.2 }, 0.09, COLORS.soul, 1.1, 0.85, 1.35);
  }

  /** Tá Lực, for this frame: both fists are lit for as long as it lasts, and the ground shows where the blow will go. */
  stance({ hands, at, face, locked, round, reach, left }: Stance, now: number) {
    // It beats faster in the last second.
    const ending = left < 1 ? 0.55 + 0.45 * Math.cos(now * 26) : 1,
      swell = Math.min(1, left / 0.25) * ending;
    for (const hand of hands) this.lights.draw('halo', hand, 0.2 + 0.03 * Math.sin(now * 9), 0, PALMS.crush, 1.3 * swell, 0.2, 0.5);
    const middle = offset(at, face, 0.45 + reach / 2);
    if (locked) {
      // Two rails and a bar across: the way was set when he blocked.
      for (const side of [-0.3, 0.3]) {
        const p = beside(at, face, 0.45 + reach / 2, side);
        this.marks.streak(p.x, p.z, face, 0.1, reach / 2, now, PALMS.crush, 1.1 * swell, 0.45);
      }
      const end = offset(at, face, 0.45 + reach);
      this.marks.streak(end.x, end.z, face + Math.PI / 2, 0.12, 0.62, now, PALMS.crush, 1.3 * swell, 0.5);
      if (round) this.marks.circle(at.x, at.z, reach, 0.06, 0.3, PALMS.crush, 0.7 * swell, 0.3);
      return;
    }
    // One line with a head like an arrow, which follows the stick.
    this.marks.streak(middle.x, middle.z, face, 0.2, reach / 2, now, PALMS.crush, 1.2 * swell, 0.45);
    for (const side of [-1, 1]) {
      const p = beside(at, face, 0.25 + reach, side * 0.24);
      this.marks.streak(p.x, p.z, face - side * 0.75, 0.13, 0.42, now, PALMS.crush, 1.2 * swell, 0.45);
    }
  }
}

/** A door has opened, or with an amount a soul went in: rings climb around whoever it was, the ground answers, and light
 * falls back as motes. */
const motes: SparkRecipe = {
  kind: 'mote',
  life: [0.9, 1.9],
  size: [0.025, 0.06],
  speed: [0.3, 1.1],
  spread: 0.7,
  lift: [1.1, 2.6],
  scatter: 0.75,
  drag: 1.1,
  gravity: 0.25,
  glow: 1.4,
  cover: 0.3,
};
export function ascend(e: Effect, now: number, share: number, { lights, marks, sparks, flash }: { lights: Glints; marks: Marks; sparks: Sparks; flash: number }) {
  const power = share * (0.4 + 0.6 * flash),
    gold = e.amount ? COLORS.soul : PALMS.crush;
  for (let i = 0; i < 4; i++) {
    const ring = lights.add('ring', now + 0.22 * i, 0.95, e.x, 0.25 + 0.55 * i, e.z, 1.25 - 0.2 * i);
    ring.start = 0.2;
    ring.line = 0.07;
    ring.stroke = 0.8;
    ring.tint.copy(i % 2 ? COLORS.soul : gold);
    ring.power = 1.15 * power;
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3,
      x = e.x + Math.sin(a) * 0.72,
      z = e.z + Math.cos(a) * 0.72,
      line = lights.add('comet', now + 0.12 + 0.06 * i, 0.9, x, 0.05, z, 0.1);
    line.to.set(e.x + Math.sin(a) * 0.3, 3.6, e.z + Math.cos(a) * 0.3);
    line.tint.copy(i % 2 ? COLORS.soul : gold);
    line.power = 1.2 * power;
  }
  for (const [delay, far] of [
    [0, 2.4],
    [0.5, 3.8],
  ]) {
    const ground = marks.add('ring', now + delay, 1.2, e.x, e.z, far);
    ground.from = 0.4;
    ground.line = 0.14;
    ground.tint.copy(gold);
    ground.power = 0.9 * power;
    ground.cover = 0.3;
  }
  const star = lights.add('star', now + 0.75, 0.6, e.x, 1.5, e.z, 1.9);
  star.tint.copy(gold);
  star.power = 2 * power;
  star.pull = 1;
  for (let i = 0; i < 4; i++) sparks.burst(motes, share < 1 ? 5 : 14, e.x, 0.2 + 0.3 * i, e.z, 0, 1, 0, i % 2 ? COLORS.soul : gold, power, 0.2 * i, 0.3);
}
