import { Color, Vector3 } from 'three';
import { layered } from '../world/feel';
import type { Effect } from '../world/protocol';
import { distance, offset, toward, type Point } from '../world/shore';
import type { Arc } from './vfx/arcs';
import type { Glint } from './vfx/glints';
import { HAND } from './vfx/hands';
import { whose } from './vfx/pool';
import { COLORS } from './vfx/shading';
import type { SparkRecipe } from './vfx/sparks';
import { inkFor } from './worldInk';
import type { WorldKit } from './worldKit';

/** Pale beside the light of a blade: what a fist moves is mostly air and dust. */
export const AIR = new Color('#cbf8ff');
export const DUST = new Color('#cbb596');
/** Beaten air, which is the paper that he writes on. */
export const MIST = new Color('#b7c1c2');
export const puffs: SparkRecipe = {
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
/** From under feet that dash: more of it than a blow sends up. */
const kicked: SparkRecipe = { ...puffs, life: [0.4, 0.8], size: [0.16, 0.34], cover: 0.5 };
const still = { x: 0, z: 0 };
/** Metres of a dash from one cloud to the next. */
const STEP = 0.8;
/** Seconds for which the wind of a dash is seen, and for which the region may still answer it. */
const WIND = 0.26;
const ANSWER = 0.35;
export const chips: SparkRecipe = {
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
export const CHEST = 1.24;
export const beside = (p: Point, face: number, far: number, side = 0) => offset(offset(p, face, far), face + Math.PI / 2, side);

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

/** The dash of one fighter, as far as he has really come. When the region answers late he is put back and seen to go the same
 * way again, which is still one dash: a place he has just kicked dust up from is not counted twice. */
export class Run {
  /** Where the next cloud rises, once he is a step past it, and on which side. */
  readonly spot = { x: 0, z: 0 };
  side = 0.2;
  /** From when on wind may be set off, and until when he may be put back to go the same way again. */
  wind = 0;
  private answer = -Infinity;
  private face = 0;
  going = false;

  /** For every frame in which he dashes. */
  go(at: Point, face: number, now: number) {
    const turned = Math.cos(face - this.face) < 0.9;
    if (this.going && !turned) return;
    const again = !turned && now < this.answer && this.past(at) < 0;
    if (!again) Object.assign(this.spot, { x: at.x, z: at.z });
    this.wind = again ? Infinity : now;
    this.going = true;
    this.face = face;
  }
  /** Metres that he is past the spot, the way he goes. */
  past(at: Point) {
    return (at.x - this.spot.x) * Math.sin(this.face) + (at.z - this.spot.z) * Math.cos(this.face);
  }
  step(now: number) {
    Object.assign(this.spot, offset(this.spot, this.face, STEP));
    this.side = -this.side;
    this.answer = now + ANSWER;
  }
  /** For every frame in which he does not. */
  rest() {
    this.going = false;
  }
}

/** What a fist fighter does. Every blow has a shape of its own, so that colour only has to tell the three systems apart. His other
 * three skills are in worldFistSkills.ts. */
export class WorldFists {
  /** Whether Song Kình kicks up more dust than it used to, as it does together with the other skills. */
  dusty = false;
  /** Draws his blows in layers, see worldBlows.ts, and says whether that is all of it. */
  layers?: { swing(e: Effect, now: number): boolean };
  /** With depth he gives no light and leaves no rings. Whatever he moves is a brush that has nearly run dry, see vfx/hands.ts. */
  dry = false;
  constructor(
    private readonly kit: Pick<WorldKit, 'arcs' | 'lights' | 'sparks' | 'marks' | 'dangers'> & Partial<Pick<WorldKit, 'depth' | 'heavy'>>,
    private readonly light: { readonly flash: number },
  ) {}
  /** Whether all of this is dust and stone with weight in it, see worldHeavy.ts, so that nothing of it is drawn here. */
  weighs({ hostile }: Pick<Effect, 'hostile'>) {
    return !!this.kit.heavy?.ready && whose.own && !hostile;
  }
  /** Says whose it is that is drawn from now on. What a rival does stays as bright as it was. */
  drawn({ hostile }: Pick<Effect, 'hostile'>) {
    return (this.dry = !!this.kit.depth?.on && !hostile);
  }
  /** What a rival leaves on the ground is a warning. Everything else lies beneath those. */
  private ground(e: Effect) {
    return e.hostile ? this.kit.dangers : this.kit.marks;
  }

  streak(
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
    if (this.dry) {
      const brush = this.kit.lights.add('dry', now, life + 0.18, from.x, y, from.z, Math.max(0.22, width * 2.8));
      brush.to.set(to.x, end, to.z);
      brush.tint.copy(MIST);
      return Object.assign(brush, { turn: 0.85, power: Math.min(1, power), cover: 1 });
    }
    const line = this.kit.lights.add(kind, now, life, from.x, y, from.z, width);
    line.to.set(to.x, end, to.z);
    line.tint.copy(tint);
    line.power = power;
    line.cover = 0.4;
    return line;
  }

  /** The same stroke of wind with a brush. */
  brush(arc: Arc) {
    arc.tint.copy(MIST);
    return Object.assign(arc, { hand: HAND.dry, width: arc.width * 1.5, fade: arc.fade + 0.14, power: Math.min(1, arc.power) });
  }

  ring(now: number, life: number, at: Point, y: number, size: number, tint: Color, power: number, start = 0.06): Pick<Glint, 'follow' | 'line'> {
    // His own have an ink that breaks open there already, see WorldLayers.burn.
    if (this.dry && whose.own) return { follow: null, line: 0 };
    if (this.dry) {
      const bloom = this.kit.lights.add('bloom', now, life + 0.25, at.x, y, at.z, Math.max(size, start) * 1.6);
      bloom.tint.copy(MIST);
      return Object.assign(bloom, { cover: 1, heat: 0.7 * power, pull: 0, power: 1 });
    }
    const ring = this.kit.lights.add('ring', now, life, at.x, y, at.z, size);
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
    const dry = this.drawn(e),
      face = toward(e, e.to),
      reach = distance(e, e.to),
      dx = Math.sin(face),
      dz = Math.cos(face),
      power = share * (0.5 + 0.5 * this.light.flash),
      // What runs ahead of the fist sets off before that, if the blow is still to land.
      { lands = 0 } = e,
      met = now + lands;
    // Straight out of a dash both feet still slide: two lines close to the ground run into the blow.
    if (e.chained && !this.weighs(e))
      for (const side of [-0.3, 0.3]) {
        this.streak('comet', now, 0.3, beside(e, face, -1.7, side), beside(e, face, reach * 0.7, side * 0.4), 0.13, AIR, 1.1 * power, 0.35, 1);
        const wake = this.kit.marks.add('wake', now, 0.5, e.x - dx * 0.4, e.z - dz * 0.4, 0.34);
        wake.yaw = face;
        wake.length = 1.5;
        wake.stroke = 0.2;
        wake.tint.copy(AIR);
        wake.power = 0.4 * power;
        wake.cover = 0.2;
      }
    if (e.told || (this.layers && layered(e) && this.layers.swing(e, now))) return;
    if (e.form === 'wide') {
      // Around himself on one heel: a level stroke of air that comes back to where it began.
      for (let i = 0; i < 2; i++) {
        const arc = this.kit.arcs.add(met - 0.06 + i * 0.02, 0.17, i ? 0.18 : 0.26);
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
        if (dry) this.brush(arc);
      }
      if (!dry) {
        const rim = this.kit.marks.add('ring', met, 0.5, e.x, e.z, reach + 0.2);
        rim.from = 0.5;
        rim.line = 0.1;
        rim.tint.copy(AIR);
        rim.power = 0.5 * power;
        rim.cover = 0.2;
      }
      for (let i = 0; i < 6; i++) {
        const a = face + (i * Math.PI) / 3,
          p = offset(e, a, reach * 0.8);
        this.kit.sparks.burst(puffs, 2, p.x, 0.1, p.z, Math.sin(a), 0.3, Math.cos(a), DUST, share, lands);
      }
      return;
    }
    if (e.form === 'narrow') {
      // One fist with everything behind it: a needle through rings that get smaller towards its end.
      const from = beside(e, face, 0.4),
        end = beside(e, face, reach + 0.2);
      this.streak('cut', now, 0.32, from, end, 0.1, AIR, 1.8 * power);
      this.streak('cut', now, 0.2, from, end, 0.2, AIR, 0.6 * power);
      for (let i = 0; i < 3; i++) this.ring(met + i * 0.03, 0.26, beside(e, face, reach * (0.45 + 0.25 * i)), CHEST, 0.5 - 0.12 * i, AIR, 0.9 * power);
      this.kit.sparks.burst(chips, share < 1 ? 3 : 10, end.x, CHEST, end.z, dx, 0.04, dz, AIR, power, lands);
      this.kit.sparks.burst(puffs, 3, e.x - dx * 0.3, 0.1, e.z - dz * 0.3, -dx, 0.3, -dz, DUST, share, lands);
      return;
    }
    if (e.amount === 3) {
      // Both palms at once: a wall of air as broad as he is.
      for (const side of [-0.17, 0.17])
        this.streak('comet', now, 0.24, beside(e, face, 0.45, side), beside(e, face, reach, side), 0.13, AIR, 1.1 * power);
      const end = beside(e, face, reach * 0.82);
      this.ring(met, 0.3, end, CHEST - 0.04, 0.72, AIR, 1.1 * power);
      this.ring(met + 0.05, 0.24, end, CHEST - 0.04, 0.42, AIR, 0.7 * power);
      this.kit.sparks.burst(puffs, share < 1 ? 2 : 6, end.x, 0.5, end.z, dx, 0.2, dz, DUST, share, lands);
      return;
    }
    // Left, then right, each from its own shoulder.
    const side = e.amount === 1 ? 0.15 : -0.15,
      end = beside(e, face, reach * 0.86, side * 0.4);
    this.streak('comet', now, 0.2, beside(e, face, 0.35, side), end, 0.11, AIR, 1.15 * power);
    this.ring(met + (lands ? 0 : 0.02), 0.2, end, CHEST, 0.34, AIR, 0.8 * power);
    if (share === 1) this.kit.sparks.burst(chips, 3, end.x, CHEST, end.z, dx, 0.1, dz, AIR, 0.7 * power, lands);
  }

  /** Song Kình on its way: both fists drawn behind him and the dust he kicks up. */
  rush(e: Effect, now: number, share: number) {
    this.drawn(e);
    if (!e.to || this.weighs(e)) return;
    const face = toward(e, e.to),
      far = distance(e, e.to),
      power = share * (0.5 + 0.5 * this.light.flash);
    for (const side of [-0.24, 0.24])
      this.streak('comet', now, 0.36, beside(e, face, -0.2, side), beside(e, face, far + 0.3, side), 0.15, e.hostile ? COLORS.hostile : AIR, 1.2 * power, 1.05, 1.2);
    const middle = offset(e, face, far / 2),
      wake = this.ground(e).add('wake', now, 0.7, middle.x, middle.z, 0.42);
    wake.yaw = face;
    wake.length = far / 2 + 0.4;
    wake.stroke = 0.3;
    wake.tint.copy(e.hostile ? COLORS.hostile : AIR);
    wake.power = 0.5 * power;
    wake.cover = 0.25;
    const count = Math.ceil(far);
    for (let i = 0; i < count; i++) {
      const p = offset(e, face, (far * i) / count);
      this.kit.sparks.burst(this.dusty ? kicked : puffs, share < 1 ? 1 : 3, p.x, 0.08, p.z, -Math.sin(face), 0.5, -Math.cos(face), DUST, share, i * 0.03);
    }
  }

  /** A dash, for this frame. His body stays whole: what is seen of it is the wind past both shoulders and the dust from under
   * his feet, which rises where he has been. */
  dash(run: Run, at: Vector3, face: number, now: number, share: number) {
    const power = share * (0.5 + 0.5 * this.light.flash);
    this.dry = false;
    run.go(at, face, now);
    for (; run.past(at) >= STEP; run.step(now)) {
      const p = beside(run.spot, face, 0, run.side);
      this.kit.sparks.burst(kicked, share < 1 ? 1 : 3, p.x, 0.12, p.z, -Math.sin(face), 0.5, -Math.cos(face), DUST, share);
      if (now < run.wind) continue;
      run.wind = now + WIND;
      // The wind goes with him, so it is given as places beside him.
      for (const side of [-0.32, 0.32])
        this.streak('cut', now, WIND, beside(still, face, -0.15, side), beside(still, face, -2.3, side * 1.25), 0.1, AIR, 1.2 * power, 1.05, 0.8).follow = at;
    }
  }

  /** Where one of its two blows lands: crossed edges, a needle or a weight, by the system it comes from. */
  palm(e: Effect, now: number, share: number) {
    if (this.weighs(e)) return void this.drawn(e);
    const dry = this.drawn(e),
      at = e.to ?? e,
      family = e.family ?? 'slash',
      tint = inkFor({ ...e, family }),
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
      this.kit.sparks.burst(chips, few ? 2 : 7, at.x, CHEST, at.z, 0, 1, 0, tint, power);
    } else if (family === 'pierce') {
      // Điểm Kình: one finger's breadth, right through and out behind.
      this.streak('cut', now, 0.3, beside(at, face, -0.8), beside(at, face, 1.5 * size), 0.08, tint, 2 * power);
      for (let i = 0; i < 2; i++) this.ring(now + 0.03 * i, 0.22, beside(at, face, 0.3 + 0.5 * i), CHEST, (0.36 - 0.12 * i) * size, tint, power);
      if (!dry) {
        const star = this.kit.lights.add('star', now, 0.24, at.x, CHEST, at.z, 0.7 * size);
        star.tint.copy(tint);
        star.power = 1.3 * power;
        star.pull = 1;
      }
      this.kit.sparks.burst(chips, few ? 2 : 8, at.x + dx * 0.5, CHEST, at.z + dz * 0.5, dx, 0.05, dz, tint, power);
    } else {
      // Băng Kình: a weight that goes down through whoever stands there and breaks the ground.
      this.ring(now, 0.34, at, CHEST - 0.2, 0.82 * size, tint, 1.2 * power).line = 0.12;
      if (!dry) {
        const ground = this.ground(e).add('ring', now + 0.03, 0.55, at.x, at.z, 1.35 * size);
        ground.from = 0.25;
        ground.line = 0.16;
        ground.tint.copy(tint);
        ground.power = 0.8 * power;
        ground.cover = 0.3;
      }
      if (!few) {
        const crack = this.ground(e).add('crack', now + 0.03, 1.1, at.x, at.z, 0.95 * size);
        crack.line = 0.05;
        crack.tint.copy(tint);
        crack.power = 0.7 * power;
        crack.cover = 0.5;
      }
      this.kit.sparks.burst(puffs, few ? 2 : 8, at.x, 0.12, at.z, 0, 1, 0, DUST, share);
      this.kit.sparks.burst(chips, few ? 1 : 5, at.x, 0.4, at.z, 0, 1, 0, tint, power);
    }
  }

  /** Forearms crossed before the chest. A clean one closes a ring around it: the root of those who wait. */
  block(e: Effect, now: number, share: number) {
    this.drawn(e);
    const power = share * (0.35 + 0.65 * this.light.flash),
      half = 0.36;
    for (const lean of [-1, 1])
      this.streak('cut', now, e.amount ? 0.34 : 0.22, { x: e.x - half, z: e.z + 0.35 }, { x: e.x + half, z: e.z + 0.35 }, 0.12, AIR, (e.amount ? 1.7 : 0.9) * power, CHEST + lean * half, CHEST - lean * half);
    if (e.amount) this.ring(now + 0.05, 0.3, e, CHEST, 0.2, AIR, 1.1 * power, 0.95);
  }

  /** What a clean block gives back runs up both arms. */
  mend(e: Effect, now: number) {
    this.dry = false;
    for (const side of [-1, 1])
      this.streak('comet', now, 0.4, { x: e.x + side * 0.62, z: e.z + 0.3 }, { x: e.x + side * 0.05, z: e.z + 0.2 }, 0.09, COLORS.soul, 1.1, 0.85, 1.35);
  }

  /** Tá Lực, for this frame: both fists are lit for as long as it lasts, and the ground shows where the blow will go. */
  stance({ hands, at, face, locked, round, reach, left }: Stance, now: number) {
    // It beats faster in the last second.
    const ending = left < 1 ? 0.55 + 0.45 * Math.cos(now * 26) : 1,
      swell = Math.min(1, left / 0.25) * ending;
    const { lights, marks } = this.kit;
    for (const hand of hands) lights.draw('halo', hand, 0.2 + 0.03 * Math.sin(now * 9), 0, COLORS.soul, 1.3 * swell, 0.2, 0.5);
    const middle = offset(at, face, 0.45 + reach / 2);
    if (locked) {
      // Two rails and a bar across: the way was set when he blocked.
      for (const side of [-0.3, 0.3]) {
        const p = beside(at, face, 0.45 + reach / 2, side);
        marks.streak(p.x, p.z, face, 0.1, reach / 2, now, COLORS.soul, 1.1 * swell, 0.45);
      }
      const end = offset(at, face, 0.45 + reach);
      marks.streak(end.x, end.z, face + Math.PI / 2, 0.12, 0.62, now, COLORS.soul, 1.3 * swell, 0.5);
      if (round) marks.circle(at.x, at.z, reach, 0.06, 0.3, COLORS.soul, 0.7 * swell, 0.3);
      return;
    }
    // One line with a head like an arrow, which follows the stick.
    marks.streak(middle.x, middle.z, face, 0.2, reach / 2, now, COLORS.soul, 1.2 * swell, 0.45);
    for (const side of [-1, 1]) {
      const p = beside(at, face, 0.25 + reach, side * 0.24);
      marks.streak(p.x, p.z, face - side * 0.75, 0.13, 0.42, now, COLORS.soul, 1.2 * swell, 0.45);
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
export function ascend(e: Effect, now: number, share: number, { lights, marks, sparks }: Pick<WorldKit, 'lights' | 'marks' | 'sparks'>, flash: number) {
  const power = share * (0.4 + 0.6 * flash),
    hue = e.amount ? COLORS.soul : COLORS.slash;
  for (let i = 0; i < 4; i++) {
    const ring = lights.add('ring', now + 0.22 * i, 0.95, e.x, 0.25 + 0.55 * i, e.z, 1.25 - 0.2 * i);
    ring.start = 0.2;
    ring.line = 0.07;
    ring.stroke = 0.8;
    ring.tint.copy(i % 2 ? COLORS.soul : hue);
    ring.power = 1.15 * power;
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3,
      x = e.x + Math.sin(a) * 0.72,
      z = e.z + Math.cos(a) * 0.72,
      line = lights.add('comet', now + 0.12 + 0.06 * i, 0.9, x, 0.05, z, 0.1);
    line.to.set(e.x + Math.sin(a) * 0.3, 3.6, e.z + Math.cos(a) * 0.3);
    line.tint.copy(i % 2 ? COLORS.soul : hue);
    line.power = 1.2 * power;
  }
  for (const [delay, far] of [
    [0, 2.4],
    [0.5, 3.8],
  ]) {
    const ground = marks.add('ring', now + delay, 1.2, e.x, e.z, far);
    ground.from = 0.4;
    ground.line = 0.14;
    ground.tint.copy(hue);
    ground.power = 0.9 * power;
    ground.cover = 0.3;
  }
  const star = lights.add('star', now + 0.75, 0.6, e.x, 1.5, e.z, 1.9);
  star.tint.copy(hue);
  star.power = 2 * power;
  star.pull = 1;
  for (let i = 0; i < 4; i++) sparks.burst(motes, share < 1 ? 5 : 14, e.x, 0.2 + 0.3 * i, e.z, 0, 1, 0, i % 2 ? COLORS.soul : hue, power, 0.2 * i, 0.3);
}
