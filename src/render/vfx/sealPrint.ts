import { Texture, Vector4, type BufferAttribute, type InterleavedBufferAttribute } from 'three';

type UV = BufferAttribute | InterleavedBufferAttribute;

// Both layers stamp the same drum. Its rings occupy only a small patch of
// the blade atlas, which an array master or fist fighter can otherwise retire.
const prints = new WeakMap<Texture, SealPrint>();

export class SealPrint {
  readonly picture: { value: Texture | null };
  readonly trim = { value: new Vector4(0, 0, 1, 1) };
  private owners = 0;

  static take(map: Texture | null, uv: UV | undefined) {
    let print = map && prints.get(map);
    if (!print) {
      print = new SealPrint(map, uv);
      if (map) prints.set(map, print);
    }
    print.owners++;
    return print;
  }

  private constructor(private readonly atlas: Texture | null, uv: UV | undefined) {
    this.picture = { value: atlas };
    if (!atlas || !uv?.count || typeof createImageBitmap === 'undefined') return;
    const image = atlas.image as ImageBitmap | undefined;
    if (!image?.width || !image.height) return;
    let left = 1, right = 0, top = 1, bottom = 0;
    for (let i = 0; i < uv.count; i++) {
      const x = uv.getX(i), y = uv.getY(i);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    const { width: w, height: h } = image;
    // Keep a gutter and align the crop to texel boundaries at coarse
    // mip levels too. The edge shader reads the print at a +3.6 bias.
    const step = w >= 2048 ? 64 : 32;
    const start = (n: number) => Math.max(0, (Math.floor(n / step) - 1) * step);
    const end = (n: number, limit: number) => Math.min(limit, (Math.ceil(n / step) + 1) * step);
    const x = start(left * w), y = start(top * h);
    const width = end(right * w, w) - x, height = end(bottom * h, h) - y;
    if (left < 0 || top < 0 || right > 1 || bottom > 1 || width * height >= w * h * .5) return;
    void createImageBitmap(image, x, y, width, height, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }).then(
      (patch) => {
        if (!this.owners) return patch.close();
        const tile = new Texture(patch);
        tile.name = 'drum.print';
        tile.flipY = atlas.flipY;
        tile.colorSpace = atlas.colorSpace;
        tile.minFilter = atlas.minFilter;
        tile.magFilter = atlas.magFilter;
        tile.anisotropy = atlas.anisotropy;
        tile.needsUpdate = true;
        this.trim.value.set(x / w, y / h, w / width, h / height);
        this.picture.value = tile;
      },
      () => { /* An unsupported bitmap crop leaves the original atlas and UVs in use. */ },
    );
  }

  release() {
    if (--this.owners) return;
    if (this.atlas) prints.delete(this.atlas);
    const tile = this.picture.value;
    if (tile && tile !== this.atlas) {
      tile.dispose();
      (tile.image as ImageBitmap).close();
    }
    this.picture.value = null;
  }
}
