/** Pictures that are only fetched for whoever needs them. Until they are there, and where they never come, everything is drawn as it was
 * before there were any. */
import { Group, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, Texture } from 'three';
import type { RenderContext } from '../contracts';

/** Milliseconds until pictures that did not come are asked for again. */
const PATIENT = 10_000;
/** `round`: its left edge goes on where its right one ends. */
export type Wanted = { readonly url: string; readonly round?: boolean };
const AS_IS = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' } as const;
async function picture({ url, round }: Wanted, small: boolean, signal: AbortSignal): Promise<Texture> {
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
  Object.assign(texture, { flipY: false, premultiplyAlpha: false, colorSpace: NoColorSpace, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, needsUpdate: true, ...(round && { wrapS: RepeatWrapping, anisotropy: 4 }) });
  return texture;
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
    if (on && this.waits) this.ctx.scene.add(...this.aside.children);
    if (!on || !may || performance.now() < this.due) return;
    this.due = Infinity;
    const { signal } = this.stop;
    const small = this.ctx.quality.level === 'low';
    void Promise.all(this.wanted.map((one) => picture(one, small, signal))).then(
      (pictures) => {
        this.pictures.push(...pictures);
        if (signal.aborted) return this.release();
        this.dress(pictures);
        this.loaded = true;
      },
      () => {
        if (!signal.aborted) this.due = performance.now() + PATIENT;
      },
    );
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
    this.release();
  }
}
