/**
 * With the flag `layers`: the pieces that every blow and every skill of the player's own is put together from. It is dark until the
 * weapon meets somebody, bright for a few frames, and then only what it has torn loose and written on the ground is left.
 *
 * Every calling has a stuff of its own for that, see LOOKS: steel with the light of souls on it, wind and dust, ink with jade in it.
 * What they do with it stands in worldBlows.ts for the three blows and in worldDepths.ts for the skills.
 */
import { Color, type PerspectiveCamera } from 'three';
import type { Calling } from '../world/callings';
import { HZ } from '../world/protocol';
import { offset, toward, type Point } from '../world/shore';
import type { GlintKind } from './vfx/glints';
import type { Shown } from './vfx/inks';
import type { MarkKind } from './vfx/marks';
import { COLORS } from './vfx/shading';
import type { ShardRecipe } from './vfx/shards';
import type { SparkRecipe } from './vfx/sparks';
import { AIR, DUST, MIST, puffs } from './worldFists';
import type { WorldKit } from './worldKit';
import { JADE } from './worldSeals';
import type { Shine } from './worldShine';
import type { Field } from './worldSword';

export const WHITE = new Color('#f4fbff');
export const STONE = new Color('#5c5a56');
/** Dust that has the weight of the ground in it. */
export const GREY = new Color('#9fa6a6');
/** Dust with the light of the blow in it. */
export const HAZE = DUST.clone().lerp(AIR, 0.4);
export const frames = (n: number) => n / HZ;
/** Seconds before a blow lands in which its ink sets off. The picture stands still when it lands, and what is not there yet is missed. */
export const INKED = frames(5);
export const TAU = Math.PI * 2;

export type Look = {
  /** The colour of its edges, of the line through whoever is struck and of his outline. */
  light: Color;
  /** How that line is drawn. */
  kind: Extract<GlintKind, 'cut' | 'brushed'>;
  /** Metres that the white heart and the haze round it are wide, and for how many frames they burn. */
  heart: number;
  haze: number;
  burns: number;
  /** Frames after the blow in which the light comes: ink is there first. */
  after: number;
  /** Where the line through him begins before him and ends behind him, and half of its width. */
  line: readonly [before: number, behind: number, half: number];
  /** How bright all of it is. */
  power: number;
  /** What breaks open where it strikes, if it is not a glow: threads that fly apart, ink, or a ring that closes on him. */
  opens?: Extract<GlintKind, 'burst' | 'bloom'> | 'dial';
};
export const LOOKS: Record<Calling, Look> = {
  sword: { light: COLORS.soul, kind: 'cut', heart: 0.7, haze: 1.4, burns: 6, after: 0, line: [1.5, 1.9, 0.13], power: 1, opens: 'burst' },
  fist: { light: AIR, kind: 'cut', heart: 0.65, haze: 1.05, burns: 5, after: 0, line: [0.25, 0.95, 0.1], power: 0.85, opens: 'bloom' },
  seal: { light: JADE, kind: 'brushed', heart: 0.6, haze: 1.3, burns: 5, after: 2, line: [0.95, 1.05, 0.12], power: 0.6, opens: 'dial' },
};
/** What one blow makes of the look of its calling. */
export type Burn = {
  at: number;
  /** Without it there is only the line. */
  whole?: boolean;
  /** Of the heart and the haze, and of the line. */
  size?: number;
  long?: number;
  /** Frames for which it burns longer. */
  holds?: number;
  /** How high the line begins and ends, and how high the heart is. */
  high?: readonly [from: number, to: number];
  heart?: number;
};
/**
 * More than three great flashes in a second are hard on the eyes, and for some people dangerous. Everything that burns white asks here
 * first. One blow that strikes several people is one flash.
 */
export class Glare {
  static readonly most = 3;
  private flashes: number[] = [];
  may(at: number) {
    this.flashes = this.flashes.filter((before) => Math.abs(at - before) < 1);
    if (this.flashes.some((before) => Math.abs(at - before) < frames(5))) return true;
    if (this.flashes.length >= Glare.most) return false;
    this.flashes.push(at);
    return true;
  }
}
/** Metres that a white heart and the haze round it are wide at the most. Anything larger hides whom it is about. */
const WIDEST = { heart: 0.72, haze: 2.1 } as const;
/** So many of those whom one blow strikes are lit in full, the nearest first. The rest have only the line and the outline. */
export const FULL = 3;

export const chips: SparkRecipe = { kind: 'spark', life: [0.16, 0.42], size: [0.012, 0.026], speed: [5, 13], spread: 0.22, lift: [0, 1.4], scatter: 0.12, drag: 3.4, gravity: 7, glow: 2.4, cover: 0.4 };
export const gusts: SparkRecipe = { ...chips, life: [0.12, 0.3], speed: [8, 17], spread: 0.3 };
export const motes: SparkRecipe = { kind: 'mote', life: [0.4, 0.95], size: [0.016, 0.036], speed: [0.6, 2.8], spread: 0.7, lift: [0.1, 0.9], scatter: 0.4, drag: 2.4, gravity: -0.1, glow: 2, cover: 0.3 };
export const clouds: SparkRecipe = { ...puffs, life: [0.35, 0.8], size: [0.12, 0.34], speed: [1.6, 6.4], spread: 0.4, lift: [0.1, 0.8], scatter: 0.18, drag: 3.4, gravity: 0.3, glow: 0.62, cover: 0.4 };
/** Dust that goes up instead of away. */
export const plumes: SparkRecipe = { ...clouds, life: [0.45, 1], speed: [0.4, 1.4], lift: [1.6, 4.2], scatter: 0.22, drag: 2.6, gravity: 1.4 };
export const blots: SparkRecipe = { kind: 'blot', life: [0.25, 0.6], size: [0.03, 0.09], speed: [2.5, 7.5], spread: 0.4, lift: [0.4, 2.2], scatter: 0.12, drag: 1.6, gravity: 9, glow: 1, cover: 0.95 };
export const stones: ShardRecipe = { life: [0.5, 1], size: [0.02, 0.055], stretch: [1, 1.9], speed: [2, 6], spread: 0.5, lift: [1.4, 3.6], scatter: 0.15, gravity: 13, tumble: true, glow: 0 };
export const boulders: ShardRecipe = { ...stones, life: [0.8, 1.5], size: [0.06, 0.15], stretch: [1, 1.6], speed: [1, 3.4], lift: [3, 6.4], scatter: 0.5 };
/** Few of them, as large as a head or a shield, and slow because of it: they tell how heavy a blow was. */
export const slabs: ShardRecipe = { ...boulders, life: [0.9, 1.35], size: [0.13, 0.27], stretch: [0.9, 1.5], speed: [2.4, 4.4], spread: 0.3, lift: [3, 5.4] };
export const slivers: ShardRecipe = { life: [0.3, 0.6], size: [0.012, 0.028], stretch: [4, 9], speed: [4, 9], spread: 0.35, lift: [0.3, 1.8], scatter: 0.1, gravity: 10, tumble: false, glow: 0 };

/** That of the open world, or the pieces of the Tower that stand for it. */
export type Kit = Pick<WorldKit, 'arcs' | 'faces' | 'lights' | 'marks' | 'now' | 'sparks' | 'splinters' | 'stamps' | 'walls' | 'plain'> & Partial<Pick<WorldKit, 'heavy' | 'carved'>>;

export class Layers {
  constructor(
    protected readonly kit: Kit,
    protected readonly light: { readonly flash: number },
    protected readonly ctx: { readonly camera: Pick<PerspectiveCamera, 'position'> },
    /** `match`: both plain blows weigh the same there, and nobody strikes a third and heavier one. */
    protected readonly known: { readonly field: Field; readonly shine?: Shine; readonly match?: boolean },
    protected readonly glare = new Glare(),
  ) {}
  /** With the flag of that name, see worldShine.ts. */
  protected get shine() {
    return this.known.shine;
  }

  /** So many of them, or a third for eyes that bear no motion. A weak machine leaves some out by itself. */
  protected few(n: number) {
    return this.kit.stamps.still ? Math.ceil(n * 0.35) : n;
  }
  /** Which way the eye is from here. */
  protected eye(p: Point) {
    const { x, z } = this.ctx.camera.position;
    return toward(p, { x, z });
  }

  protected streak(kind: 'cut' | 'comet' | 'brushed' | 'sheaf' | 'dry' | 'dart', at: number, life: number, from: Point, y: number, to: Point, end: number, width: number, tint: Color, power: number, cover = 0.35) {
    const line = this.kit.lights.add(kind, at, life, from.x, y, from.z, width);
    line.to.set(to.x, end, to.z);
    line.tint.copy(tint);
    line.power = power;
    line.cover = cover;
    return line;
  }
  /** Many hairs instead of one stroke, of light or of a brush that has nearly run dry. `runs`: how far they run together into where they
   * go, or, below zero, how far they come out of one point. */
  protected sheaf(kind: 'sheaf' | 'dry', at: number, life: number, from: Point, y: number, to: Point, end: number, half: number, tint: Color, power: number, runs: number, cover = kind === 'dry' ? 1 : 0.3) {
    return Object.assign(this.streak(kind, at, life, from, y, to, end, half, tint, power, cover), { turn: runs });
  }
  /** How something that goes this way along the ground lies in the picture. */
  private slant(p: Point, way: number) {
    const { x, y, z } = this.ctx.camera.position,
      turn = way - this.eye(p);
    return Math.atan2((-Math.cos(turn) * y) / Math.hypot(x - p.x, y, z - p.z), Math.sin(turn));
  }
  /** Threads that fly apart from here, most of them that way and back. */
  protected burst(at: number, life: number, p: Point, y: number, size: number, tint: Color, power: number, way = this.eye(p) + Math.PI / 2) {
    if (!this.light.flash) return;
    const burst = this.kit.lights.add('burst', at, life, p.x, y, p.z, size);
    burst.tint.copy(tint);
    Object.assign(burst, { power: power * this.light.flash, cover: 0.3, pull: 0.8, turn: this.slant(p, way) });
  }
  /** Ink that breaks open behind whoever stands here, so that he is seen before it. `heat`: of the white cracks in it. */
  protected bloom(at: number, life: number, p: Point, y: number, size: number, heat: number, power = 1) {
    const { x, z } = offset(p, this.eye(p) + Math.PI, 0.55),
      bloom = this.kit.lights.add('bloom', at, life, x, y, z, size);
    bloom.tint.copy(MIST);
    return Object.assign(bloom, { power, cover: 1, pull: 0, heat, turn: Math.random() * TAU });
  }
  /** Dust that stands up all around, runs out, and falls. */
  protected bank(at: number, life: number, { x, z }: Point, from: number, to: number, height: number, tint = GREY) {
    if (this.kit.plain) return;
    const bank = this.kit.walls.add('dust', at, life, x, 0, z);
    bank.tint.copy(tint);
    Object.assign(bank, { from, to, height, width: height * 1.7, lean: 0.35, power: 1, cover: 0.85 });
  }
  /** Strokes and dots that stand in a ring and light up one after the other: nobody but an array master has those. `tilt`: metres that one
   * side of it is higher, the one that lies `up`. `turns`: how often it goes round in a second, and below zero the other way. */
  protected dial(at: number, life: number, { x, z }: Point, y: number, [from, to]: readonly [number, number], width: number, count: number, tint: Color, power: number, { tilt = 0, up = 0, turns = 0.05 } = {}) {
    const dial = this.kit.walls.add('dial', at, life, x, y, z);
    dial.tint.copy(tint);
    return Object.assign(dial, { from, to, width, height: tilt, lean: (turns < 0 ? -1 : 1) * (count + (this.kit.stamps.still ? 0 : Math.min(0.99, Math.abs(turns)))), power, cover: 0.3, seed: (((Math.PI / 2 - up) / TAU) % 1 + 1) % 1 });
  }
  /** Short strokes that climb all around, as a wall does that one can look through. */
  protected curtain(at: number, life: number, { x, z }: Point, [from, to]: readonly [number, number], height: number, dense: number, tint: Color, power: number) {
    if (this.kit.plain) return;
    const curtain = this.kit.walls.add('curtain', at, life, x, 0.02, z);
    curtain.tint.copy(tint);
    Object.assign(curtain, { from, to, height, width: dense, lean: 0.04, power, cover: 0.25 });
  }
  protected arc(at: number, sweep: number, fade: number, { x, z }: Point, y: number, facing: number, tint: Color, power: number) {
    const arc = this.kit.arcs.add(at, sweep, fade);
    arc.at.set(x, y, z);
    arc.facing = facing;
    arc.tint.copy(tint);
    arc.power = power;
    return arc;
  }
  protected mark(kind: MarkKind, at: number, life: number, { x, z }: Point, radius: number, tint: Color, power: number, cover: number) {
    const mark = this.kit.marks.add(kind, at, life, x, z, radius);
    mark.tint.copy(tint);
    mark.power = power;
    mark.cover = cover;
    return mark;
  }
  /** Something dark that a blow leaves along the ground, from here to there. */
  protected furrow(at: number, life: number, from: Point, to: Point, half: number, tint: Color, cover: number, power = 0) {
    const middle = { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 },
      far = Math.hypot(to.x - from.x, to.z - from.z);
    return Object.assign(this.mark('wake', at, life, middle, half, tint, power, cover), { yaw: toward(from, to), length: far / 2, stroke: 0.2 });
  }
  /** One that is as deep at both ends. */
  protected scar(at: number, life: number, from: Point, to: Point, half: number, tint: Color, cover: number, power = 0) {
    this.furrow(at, life, from, to, half, tint, cover, power);
    this.furrow(at, life, to, from, half, tint, cover, power);
  }
  /** Wind that stands upright across the blow, so that the fist goes through its middle: a ring, and never a crescent, which is what a
   * blade leaves. Each half of it is a stroke that is thin at both ends. `flat`: it lies level instead. `wide`: for its radius. */
  protected hoop(at: number, life: number, p: Point, y: number, face: number, radius: number, power: number, tint = AIR, flat = false, turn = 0.35, wide = 0.2) {
    for (const from of [turn, turn + Math.PI]) {
      // The ground would cut off whatever hangs lower.
      const half = this.arc(at, 0.04, life, p, flat ? y : Math.max(y, radius), flat ? face : face + Math.PI / 2, tint, power);
      Object.assign(half, { roll: flat ? 0 : Math.PI / 2, from, to: from + Math.PI * 1.22, reach: radius, width: radius * wide, thick: 0.05 });
    }
  }
  /** A picture of the brush that lies on the ground, or stands and goes that way. */
  protected print(kind: Shown, at: number, life: number, { x, z }: Point, y: number, size: number, way: number, tint: Color, { flat = false, root = 0.5, hand = 1 }: { flat?: boolean; root?: number; hand?: 1 | -1 } = {}) {
    const stamp = this.kit.stamps.add(kind, at, life, x, y, z, size);
    stamp.print.way.set(Math.sin(way), flat ? 0 : 0.18, Math.cos(way));
    stamp.print.tint.copy(tint);
    Object.assign(stamp.print, { flat, root, hand });
    return Object.assign(stamp, { faces: false, starts: 0.35, grows: 0.1 });
  }
  protected star(at: number, life: number, { x, z }: Point, y: number, size: number, tint: Color, power: number, turn = 0.4) {
    if (!this.light.flash) return;
    const star = this.kit.lights.add('star', at, life, x, y, z, size);
    star.tint.copy(tint);
    Object.assign(star, { power: power * this.light.flash, turn, pull: 1 });
  }

  /** What every blow has: a white heart, the colour round it, a line that says which way it went, and light on the ground. */
  protected burn(p: Point, way: number, look: Look, { at, whole = true, size = 1, long = 1, holds = 0, high, heart: y = 1 }: Burn) {
    const { kit } = this,
      { flash } = this.light,
      { light, kind, heart, haze, line: [before, behind, half] } = look,
      power = look.power,
      burns = look.burns + holds,
      ink = kind === 'brushed',
      [from, to] = high ?? (ink ? [1.45, 0.6] : [1.15, 0.8]);
    if (long && look.opens === 'bloom') this.sheaf('dry', at, frames(burns + 14), offset(p, way, -before * long), from, offset(p, way, (behind + 0.5) * long), to, 0.42 * Math.sqrt(size), MIST, 1, -0.88);
    else if (long && look.opens === 'dial') this.dial(at, frames(burns + 19), p, 0.95, [1.35 * Math.sqrt(size), 0.8 * Math.sqrt(size)], 0.24, 16, light, 1, { turns: 0.35 });
    else if (long) this.streak(kind, at, frames(burns + 7), offset(p, way, -before * long), from, offset(p, way, behind * long), to, half * Math.sqrt(size), light, 2.6 * Math.max(power, 0.7), ink ? 0.95 : 0.35).pull = 1;
    if (!whole || !flash || !this.glare.may(at)) return;
    // For eyes that bear no motion a third of it is enough, as for those that asked for soft flashes.
    const strength = power * flash * (kit.stamps.still ? 0.36 : 1),
      { opens } = look;
    // A fist gives no light: ink breaks open behind him, and only its cracks are white.
    if (opens === 'bloom') {
      this.bloom(at, frames(burns + 19), p, y, 1.25 * size * (kit.plain ? 0.8 : 1), strength);
      return;
    }
    // White for two frames and gone after six, however heavy the blow is. What lasts longer is the colour round it.
    const core = kit.lights.add('halo', at, frames(6), p.x, y, p.z, Math.min(WIDEST.heart, heart * size) * (kit.plain ? 0.75 : 1));
    core.tint.copy(WHITE);
    Object.assign(core, { power: 2.2 * strength, cover: 0.22, pull: 1 });
    if (opens === 'burst') this.burst(at, frames(burns + 12), p, y, Math.min(WIDEST.haze, haze * size) * (kit.plain ? 0.8 : 1.05), light, strength, way);
    else if (!kit.plain) {
      const round = kit.lights.add('halo', at, frames(burns + 9), p.x, y - 0.05, p.z, Math.min(WIDEST.haze, haze * size));
      round.tint.copy(light);
      Object.assign(round, { power: 0.3 * strength, cover: 0.08, pull: 0.9 });
    }
    this.mark('glow', at, frames(burns + 7), p, Math.min(WIDEST.haze, haze * size) * 1.15, light, 0.3 * strength, 0);
  }
}
