/** Pictures that are only fetched for whoever needs them. Until they are there, and where they never come, everything is drawn as it was
 * before there were any. */
import { Group, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, Texture } from 'three';
import type { RenderContext } from '../contracts';

/** Milliseconds until pictures that did not come are asked for again. */
const PATIENT = 10_000;
/** `round` wraps horizontally. `emptyCorner` leaves the unused lower right quarter off the GPU. */
export type Wanted = { readonly url: string; readonly round?: boolean; readonly emptyCorner?: boolean };
const AS_IS = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' } as const;
/** Both cuts stay in their original resolution. Keeping the two top cells
 * together also preserves their shared border down the mip chain. */
async function cutCorner(image: ImageBitmap): Promise<ImageBitmap[]> {
  const { width, height } = image;
  // A tiny texture costs less than the additional sampler and crop.
  if (width < 512 || height < 512 || width % 2 || height % 2) return [image];
  let row: ImageBitmap | undefined;
  try {
    row = await createImageBitmap(image, 0, 0, width, height / 2, AS_IS);
    const foot = await createImageBitmap(image, 0, height / 2, width / 2, height / 2, AS_IS);
    image.close();
    return [row, foot];
  } catch {
    row?.close();
    return [image];
  }
}

async function picture({ url, round, emptyCorner }: Wanted, small: boolean, signal: AbortSignal): Promise<Texture[]> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`${url} failed to load (HTTP ${response.status})`);
  const packed = await response.blob();
  let image = await createImageBitmap(packed, AS_IS);
  if (small) {
    const whole = image;
    image = await createImageBitmap(whole, { ...AS_IS, resizeWidth: whole.width >> 1, resizeHeight: whole.height >> 1, resizeQuality: 'medium' }).catch(() => whole);
    if (image !== whole) whole.close();
  }
  const parts = emptyCorner ? await cutCorner(image) : [image];
  return parts.map((part) => Object.assign(new Texture(part), { flipY: false, premultiplyAlpha: false, colorSpace: NoColorSpace, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, needsUpdate: true, ...(round && { wrapS: RepeatWrapping, anisotropy: 4 }) }));
}

export abstract class Fetched<C extends Pick<RenderContext, 'scene' | 'quality'>> {
  /** Whether it is played by whom it is for, see `wear`, and whether everything is there that it draws with. */
  private worn = false;
  private loaded = false;
  private readonly stop = new AbortController();
  /** When they may be asked for: at once, later, or no more. */
  private due = 0;
  private readonly pictures: Texture[] = [];
  /** Where all that it draws with waits. It goes into the scene for whom it is for, and for nobody else: whatever stands there has its
   * programs made, seen or not. */
  private readonly aside = new Group();
  private readonly batches: Group['children'] = [];
  private parked = true;
  /** What its pieces are made with. Everything but the scene stays the one that all others look at, whatever is replaced in it later. */
  protected readonly inside: C;

  constructor(private readonly ctx: C, private readonly wanted: readonly Wanted[]) {
    this.inside = Object.create(ctx, { scene: { value: this.aside } }) as C;
  }
  /** They have come, in the order in which they were named. */
  protected abstract dress(pictures: readonly Texture[]): void;

  /** Nothing of it is in the scene. */
  protected get waits() {
    return this.aside.children.length > 0;
  }
  get ready() {
    return this.worn && this.loaded;
  }
  /** Asked for on every frame. The pictures are fetched for the first who needs them, as soon as they `may` be. If they do not come nothing
   * is lost but the look. */
  wear(on: boolean, may = true) {
    this.worn = on;
    if (on && this.waits) {
      this.batches.push(...this.aside.children);
      this.ctx.scene.add(...this.aside.children);
    }
    if (on) this.parked = false;
    // A change of calling can leave a last burst on screen. Keep the batch
    // and its decoded pictures, retire GPU copies after that burst is gone.
    else if (!this.parked && !this.batches.some((batch) => batch.visible)) {
      this.parked = true;
      for (const texture of this.pictures) {
        texture.dispose();
        texture.needsUpdate = true;
      }
    }
    if (!on || !may || performance.now() < this.due) return;
    this.due = Infinity;
    const { signal } = this.stop;
    const small = this.ctx.quality.level === 'low';
    void Promise.allSettled(this.wanted.map((one) => picture(one, small, signal))).then((results) => {
      for (const result of results) if (result.status === 'fulfilled') this.pictures.push(...result.value);
      if (signal.aborted || results.some((result) => result.status === 'rejected')) {
        this.release();
        if (!signal.aborted) this.due = performance.now() + PATIENT;
        return;
      }
      this.dress(this.pictures);
      this.loaded = true;
    });
  }
  private release() {
    for (const texture of this.pictures.splice(0)) {
      (texture.image as ImageBitmap).close();
      texture.dispose();
    }
  }
  dispose() {
    this.stop.abort();
    this.batches.length = 0;
    this.loaded = false;
    this.release();
  }
}
