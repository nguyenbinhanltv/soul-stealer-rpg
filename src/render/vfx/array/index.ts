/**
 * What an array master of the player's own writes with: a plate that is cut into the ground, hewn stones that stand up out of it, ink that
 * flows, and mist that comes out of the grooves. The pictures for it are fetched once somebody needs them, and until they are there
 * everything is drawn as it was before.
 */
import type { IUniform, Texture } from 'three';
import { flags } from '../../../flags';
import { toward, type Point } from '../../../world/shore';
import type { RenderContext } from '../../contracts';
import { Fetched } from '../fetched';
import { Plates } from '../plates';
import { Rocks } from '../rocks';
import { Smoke, type Sheet } from '../smoke';
import { Stones } from '../stones';
import { Thunder } from '../thunder';
import { Rings } from './rings';
import carvedUrl from './carved.webp';
import inkUrl from './ink.webp';

type Context = Pick<RenderContext, 'camera' | 'scene' | 'quality'>;

/** Written by scripts/blender/array/build.mjs. */
export const SHEETS = {
  /** Ink off a brush that comes round, from right to left, seen from above. */
  sweep: { row: 0, tall: 2, across: 4, count: 8, size: [4.4, 4.4], at: [0.318, 0.5] },
  /** Ink thrown ahead. */
  lash: { row: 4, across: 4, count: 8, size: [4.6, 2.3], at: [0.054, 0.5] },
  /** Ink that has hit the ground, seen from above. */
  drop: { row: 6, tall: 2, across: 4, count: 8, size: [4.4, 4.4], at: [0.5, 0.5] },
  /** Mist out of a groove. */
  mist: { row: 10, across: 8, count: 8, size: [2.6, 2.6], at: [0.5, 0.264] },
  /** What was held down goes up, and turns. */
  column: { row: 11, across: 8, count: 16, size: [7, 7], at: [0.5, 0.125] },
  /** Dust under a stone that comes down. */
  slam: { row: 13, across: 8, count: 8, size: [7, 7], at: [0.5, 0.364] },
} as const satisfies Record<string, Sheet>;

/** Only with its flag. */
export const createCarved = (ctx: Context, uniforms: Record<string, IUniform>) => (flags.seal_real ? new Carved(ctx, uniforms) : undefined);

export class Carved extends Fetched<Context> {
  readonly plates: Plates;
  readonly stones: Stones;
  readonly smoke: Smoke;
  readonly rocks: Rocks;
  readonly bolts: Thunder;
  /** Her circles, which are made of all of it. */
  readonly rings: Rings;
  /** Whether there is only water at this place. */
  wet: (x: number, z: number) => boolean = () => false;
  private light = 1;
  private readonly camera: Context['camera'];

  constructor(ctx: Context, uniforms: Record<string, IUniform>) {
    super(ctx, [{ url: carvedUrl, round: true }, { url: inkUrl }]);
    this.camera = ctx.camera;
    this.plates = new Plates(this.inside, uniforms);
    this.stones = new Stones(this.inside, uniforms);
    this.rocks = new Rocks(this.inside, uniforms);
    this.smoke = new Smoke(this.inside, uniforms, 'array', SHEETS, 80);
    this.bolts = new Thunder(this.inside, uniforms);
    this.rings = new Rings(this, ctx.quality.level === 'low');
  }
  protected dress([carved, ink]: readonly Texture[]) {
    this.plates.wear(carved);
    this.stones.wear(carved);
    this.smoke.wear(ink);
  }
  /** How light stone is at this place. */
  get pale() {
    return this.light;
  }
  set pale(share: number) {
    this.light = this.plates.pale = this.stones.pale = share;
  }
  /** Which way the eye is from here. */
  eye(p: Point) {
    const { x, z } = this.camera.position;
    return toward(p, { x, z });
  }
  setTime(now: number) {
    for (const piece of [this.smoke, this.rocks, this.bolts]) piece.setTime(now);
  }
  flush() {
    if (this.waits) return;
    for (const piece of [this.plates, this.stones, this.rocks, this.smoke, this.bolts]) piece.flush();
  }
  override dispose() {
    for (const piece of [this.plates, this.stones, this.rocks, this.smoke, this.bolts]) piece.dispose();
    super.dispose();
  }
}
