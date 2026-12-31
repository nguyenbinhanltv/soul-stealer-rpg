/**
 * What a fist moves: dust that has been simulated, stone that gives, and what breaks out of it. The pictures for it are fetched once
 * somebody needs them, and until they are there everything is drawn as it was before.
 */
import { LinearFilter, LinearMipmapLinearFilter, NoColorSpace, Texture, type IUniform } from 'three';
import { flags } from '../../../flags';
import type { RenderContext } from '../../contracts';
import { Broken, type Break } from '../broken';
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

/** Milliseconds until pictures that did not come are asked for again. */
const PATIENT = 10_000;
const AS_IS = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' } as const;
async function picture(url: string, small: boolean, signal: AbortSignal): Promise<Texture> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`${url} failed to load (HTTP ${response.status})`);
  const packed = await response.blob();
  let image = await createImageBitmap(packed, AS_IS);
  if (small) {
    const whole = image;
    image = await createImageBitmap(whole, { ...AS_IS, resizeWidth: whole.width >> 1, resizeHeight: whole.height >> 1, resizeQuality: 'medium' }).catch(() => whole);
    if (image !== whole) whole.close();
  }
  const texture = new Texture(image);
  Object.assign(texture, { flipY: false, premultiplyAlpha: false, colorSpace: NoColorSpace, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, needsUpdate: true });
  return texture;
}

/** Only with its flag. */
export const createHeavy = (ctx: Pick<RenderContext, 'scene' | 'quality'>, uniforms: Record<string, IUniform>) => (flags.fist_real ? new Heavy(ctx, uniforms) : undefined);

export class Heavy {
  readonly smoke: Smoke;
  readonly broken: Broken<keyof typeof BREAKS>;
  readonly rocks: Rocks;
  /** Whether it is a fist fighter who plays, see `wear`, and whether everything is there that it draws with. */
  private worn = false;
  private loaded = false;
  /** Whether there is only water at this place, where nothing can break. */
  wet: (x: number, z: number) => boolean = () => false;
  private readonly stop = new AbortController();
  /** When they may be asked for: at once, later, or no more. */
  private due = 0;
  private readonly pictures: Texture[] = [];

  constructor(private readonly ctx: Pick<RenderContext, 'scene' | 'quality'>, uniforms: Record<string, IUniform>) {
    this.broken = new Broken(ctx, uniforms, BREAKS);
    this.rocks = new Rocks(ctx, uniforms);
    this.smoke = new Smoke(ctx, uniforms, 'heavy', SHEETS, 72);
  }

  /** How light the ground is here that all of it comes from: pale stone is one. */
  pale = 1;
  get ready() {
    return this.worn && this.loaded;
  }
  /** Asked for on every frame. The pictures are fetched for the first who needs them. If they do not come nothing is lost but the look. */
  wear(on: boolean) {
    this.worn = on;
    if (!on || performance.now() < this.due) return;
    this.due = Infinity;
    const { signal } = this.stop;
    const small = this.ctx.quality.level === 'low';
    void Promise.all([smokeUrl, stoneUrl].map((url) => picture(url, small, signal))).then(
      ([smoke, stone]) => {
        this.pictures.push(smoke, stone);
        if (signal.aborted) return this.release();
        this.smoke.wear(smoke);
        this.broken.wear(stone);
        this.loaded = true;
      },
      () => {
        if (!signal.aborted) this.due = performance.now() + PATIENT;
      },
    );
  }

  setTime(now: number) {
    this.smoke.setTime(now);
    this.broken.setTime(now);
    this.rocks.setTime(now);
  }
  flush() {
    this.broken.flush();
    this.rocks.flush();
    this.smoke.flush();
  }
  private release() {
    for (const texture of this.pictures.splice(0)) {
      (texture.image as ImageBitmap).close();
      texture.dispose();
    }
  }
  dispose() {
    this.stop.abort();
    this.loaded = false;
    for (const piece of [this.smoke, this.broken, this.rocks]) piece.dispose();
    this.release();
  }
}
