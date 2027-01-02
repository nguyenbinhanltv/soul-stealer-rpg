/**
 * With the flag `shine`: the pieces of light that the blows and skills of fists and of a brush are put together from, see worldShineFists.ts,
 * worldShineBrush.ts and worldShine.ts. That is a flash of a frame or two, petals of metal, lightning, light that stands up, wind that goes round, and what lies on
 * the ground.
 */
import { Color } from 'three';
import type { Family } from '../world/build';
import { offset, type Point } from '../world/shore';
import type { RenderContext } from './contracts';
import { HOSTILE_COLOR } from './palette';
import { rand } from './vfx/math';
import type { SparkRecipe } from './vfx/sparks';
import { puffs } from './worldFists';
import { chips, frames, Layers, TAU, WHITE, type Glare, type Kit } from './worldLayers';
import type { Field } from './worldSword';

/** What each system looks like when it stands up. */
export const SYSTEMS: Record<Family, Color> = { slash: new Color('#7fe8c6'), pierce: new Color('#8db8ff'), crush: new Color('#b9e36b') };
/** Fists are hot bronze, and thunder where a blow has been saved up. Bronze is close to the colour of what warns him, so it lasts six frames
 * at the most and never lies on the ground, and with a yellow warning it is ivory. */
const BRONZE = new Color('#ffd9a0');
export const IVORY = new Color('#fff6e6');
export const THUNDER = new Color('#9a8cff');
export const PALE = new Color('#eef3ff');
export const CHEST = 1.12;

const drawnIn: SparkRecipe = { ...puffs, life: [0.09, 0.15], size: [0.05, 0.12], speed: [3.4, 5.2], spread: 0.12, lift: [0, 0.2], scatter: 0.1, drag: 1.2, gravity: 0 };
export const embers: SparkRecipe = { ...chips, life: [0.12, 0.3], size: [0.014, 0.03], speed: [6, 15], spread: 0.3, lift: [0, 2], glow: 2.8 };

export class Glow extends Layers {
  constructor(kit: Kit, light: { readonly flash: number }, protected readonly full: Pick<RenderContext, 'camera' | 'env'>, known: { readonly field: Field; readonly match?: boolean }, glare: Glare) {
    super(kit, light, full, known, glare);
  }

  /** Metal, unless what warns him is nearly the same colour. */
  protected get bronze() {
    // Red alone has little green in it, and yellow has a lot.
    return HOSTILE_COLOR.g > 0.4 ? IVORY : BRONZE;
  }
  /** What stands around it is lit by it for a moment. */
  protected lights(at: Point, y: number, tint: Color, strength: number, seconds: number, reach: number) {
    if (this.light.flash) this.full.env.flash(at.x, y, at.z, tint, strength * this.light.flash, seconds, reach);
  }
  /** White, for two frames. */
  protected white(at: number, p: Point, y: number, size: number, power = 2.2) {
    if (this.kit.stamps.still || this.light.flash < 1 || !this.glare.may(at)) return;
    const core = this.kit.lights.add('halo', at, frames(3), p.x, y, p.z, size);
    core.tint.copy(WHITE);
    Object.assign(core, { power, cover: 0.3, pull: 1 });
  }
  /** Petals of metal, on the side of whoever looks at it. */
  protected flower(at: number, p: Point, y: number, size: number, way: number, many: number, { power = 1.5, ahead = 0.6, life = 15, tint = this.bronze } = {}) {
    const near = offset(p, this.eye(p), 0.3),
      dim = this.kit.stamps.still ? 0.5 : 0.45 + 0.55 * this.light.flash,
      flower = this.kit.lights.add('flower', at, frames(life), near.x, y, near.z, size);
    flower.tint.copy(tint);
    return Object.assign(flower, { power: power * dim, cover: 0.95, pull: 0.6, heat: this.kit.plain ? 7 : many, line: ahead, turn: this.along(p, way) });
  }
  /** How something that goes this way along the ground lies in the picture. */
  protected along(p: Point, way: number) {
    const { x, y, z } = this.full.camera.position,
      turn = way - this.eye(p);
    return Math.atan2((-Math.cos(turn) * y) / Math.hypot(x - p.x, y, z - p.z), Math.sin(turn));
  }
  protected forked(at: number, life: number, from: Point, y: number, to: Point, end: number, half: number, tint: Color, power: number) {
    const line = this.kit.lights.add('forked', at, frames(life), from.x, y, from.z, half);
    line.to.set(to.x, end, to.z);
    line.tint.copy(tint);
    return Object.assign(line, { power: power * (0.35 + 0.65 * this.light.flash), cover: 0.8, pull: 0.5 });
  }
  /** Out of the sky into this place. */
  protected strikes(at: number, p: Point, high: number, half: number, tint: Color, power: number, life = 13) {
    this.forked(at, life, p, 0.02, offset(p, rand(0, TAU), 0.12 * high), high, half, tint, power);
    this.mark('glow', at, frames(life + 5), p, half * 1.7, tint, 0.7 * power * this.light.flash, 0.1);
  }
  protected pillar(at: number, life: number, p: Point, high: number, half: number, tint: Color, power: number, foot = 0) {
    const line = this.kit.lights.add('pillar', at, frames(life), p.x, foot, p.z, half);
    line.to.set(p.x, high, p.z);
    line.tint.copy(tint);
    return Object.assign(line, { power: power * (0.35 + 0.65 * this.light.flash), cover: 0.35, pull: 0.3 });
  }
  /** Wind that goes round and up. `wide`: how much wider it is at its top. */
  protected funnel(at: number, seconds: number, { x, z }: Point, radius: number, high: number, wide: number, tint: Color, power: number, threads = 9) {
    const wind = this.kit.walls.add('funnel', at, seconds, x, 0, z);
    wind.tint.copy(tint);
    return Object.assign(wind, { from: radius, to: radius, width: wide, height: high, lean: threads, power: power * (0.45 + 0.55 * this.light.flash), cover: 0.75 });
  }
  /** Beaten air that stands up before whoever looks this way, as wide as his blow, and rolls on as far as that goes. */
  protected rolls(at: number, life: number, { x, z }: Point, face: number, half: number, [from, to]: readonly [number, number], high: number, tint: Color, power: number) {
    const air = this.kit.walls.add('front', at, life, x, 0, z);
    air.tint.copy(tint);
    return Object.assign(air, { from, to, width: half, height: high, lean: face, power: power * (0.45 + 0.55 * this.light.flash), cover: 0.9 });
  }
  protected seal(at: number, life: number, p: Point, half: number, way: number, tint: Color, power: number, cover = 0.8) {
    return Object.assign(this.mark('sealed', at, frames(life), p, half, tint, power * (0.45 + 0.55 * this.light.flash), cover), { yaw: way });
  }
  /** Everything loose around here goes there. */
  protected gathers(p: Point, y: number, far: number, many: number, tint: Color, wait = 0) {
    for (let i = 0; i < many; i++) {
      const a = (i / many) * TAU + rand(-0.3, 0.3),
        from = offset(p, a, far * rand(0.8, 1.1));
      this.kit.sparks.burst(drawnIn, this.few(2), from.x, y + rand(-0.2, 0.25), from.z, -Math.sin(a), 0, -Math.cos(a), tint, 1, wait);
    }
  }
  protected cracked(at: number, life: number, p: Point, radius: number, tint: Color, power: number) {
    return Object.assign(this.mark('crack', at, life, p, radius, tint, power * (0.4 + 0.6 * this.light.flash), 0.75), { line: 0.07 });
  }
}
