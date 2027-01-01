/**
 * What a fist moves: dust that has been simulated, stone that gives, and what breaks out of it. The pictures for it are fetched once
 * somebody needs them, and until they are there everything is drawn as it was before.
 */
import type { IUniform, Texture } from 'three';
import { flags } from '../../../flags';
import type { RenderContext } from '../../contracts';
import { Broken, type Break } from '../broken';
import { Fetched } from '../fetched';
import { Rocks } from '../rocks';
import { Smoke, type Sheet } from '../smoke';
import smokeUrl from './smoke.webp';
import stoneUrl from './stone.webp';

/** Written by scripts/blender/heavy/build.mjs. */
export const SHEETS = {
  /** All of a fist that goes on behind whoever it has struck. */
  strike: { row: 0, across: 4, count: 12, size: [7, 3.5], at: [0.057, 0.5] },
  /** A small one. */
  jab: { row: 3, across: 4, count: 8, size: [4, 2], at: [0.05, 0.5] },
  /** Dust that a heavy foot or fist throws out over the ground, seen from where the game looks. */
  slam: { row: 5, across: 8, count: 16, size: [7, 7], at: [0.5, 0.364] },
  /** The ground thrown up. */
  erupt: { row: 7, across: 8, count: 16, size: [7, 7], at: [0.5, 0.256] },
  /** Dust that goes round with a body that turns. */
  whirl: { row: 9, across: 8, count: 16, size: [7, 7], at: [0.5, 0.373] },
  breath: { row: 11, across: 8, count: 8, size: [1.6, 1.6], at: [0.094, 0.48] },
} as const satisfies Record<string, Sheet>;
export const BREAKS = {
  /** All around, deepest in the middle. */
  pit: { cell: [0, 0], size: [3.6, 3.6], at: [0.5, 0.5] },
  /** Torn open along the way of a blow. */
  rift: { cell: [1, 0], size: [4.4, 2.2], at: [0.125, 0.5] },
  /** Pressed, and hardly deeper than it was. */
  press: { cell: [0, 1], size: [3.6, 3.6], at: [0.5, 0.5] },
} as const satisfies Record<string, Break>;

type Context = Pick<RenderContext, 'scene' | 'quality'>;
/** Only with its flag. */
export const createHeavy = (ctx: Context, uniforms: Record<string, IUniform>) => (flags.fist_real ? new Heavy(ctx, uniforms) : undefined);

export class Heavy extends Fetched<Context> {
  readonly smoke: Smoke;
  readonly broken: Broken<keyof typeof BREAKS>;
  readonly rocks: Rocks;
  /** Whether there is only water at this place, where nothing can break. */
  wet: (x: number, z: number) => boolean = () => false;
  /** How light the ground is here that all of it comes from: pale stone is one. */
  pale = 1;

  constructor(ctx: Context, uniforms: Record<string, IUniform>) {
    super(ctx, [{ url: smokeUrl }, { url: stoneUrl, emptyCorner: true }]);
    this.broken = new Broken(this.inside, uniforms, BREAKS);
    this.rocks = new Rocks(this.inside, uniforms);
    this.smoke = new Smoke(this.inside, uniforms, 'heavy', SHEETS, 72);
  }
  protected dress([smoke, stone, press]: readonly Texture[]) {
    this.smoke.wear(smoke);
    this.broken.wear(stone, press);
  }

  setTime(now: number) {
    this.smoke.setTime(now);
    this.broken.setTime(now);
    this.rocks.setTime(now);
  }
  flush() {
    if (this.waits) return;
    this.broken.flush();
    this.rocks.flush();
    this.smoke.flush();
  }
  override dispose() {
    for (const piece of [this.smoke, this.broken, this.rocks]) piece.dispose();
    super.dispose();
  }
}
