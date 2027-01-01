/** Loads the GLB files listed in the manifest and hands out copies. */
import { Box3, LinearMipmapLinearFilter, Mesh, Quaternion, Texture, Vector3, type AnimationClip, type BufferGeometry, type Group, type Material, type Object3D } from 'three';
import { GLTFLoader, type GLTF, type GLTFLoaderPlugin, type GLTFParser } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { Anchor, AssetLibrary, AssetName } from './contracts';
import { FIGURES, isFigure, STAND_IN, type Figure } from './figures';
import { flags } from '../flags';
import { LATE_MODELS, modelsOf, ON_CALL } from './late';
import { layPlinth } from './plinth';

const NAMES: readonly AssetName[] = ['sword-m', 'sword-f', 'fist-m', 'fist-f', 'seal-m', 'seal-f', 'ronin', 'bearing', 'vophu', 'transu', 'blades', 'onesword', 'brush', 'husk', 'wisp', 'kasa', 'toad', 'spider', 'mada', 'brute', 'gate', 'warden', 'dragon', 'giant', 'fox', 'army', 'ice', 'crane', 'bell', 'grove', 'ferry', 'diorama', 'props', 'trees'];

/** What the title and the first waves need for whoever begins them. */
export const openingOf = (figure: Figure): readonly AssetName[] => {
  const own = modelsOf(figure), others = FIGURES.flatMap(modelsOf);
  return NAMES.filter((name) => own.includes(name) || ![...LATE_MODELS, ...ON_CALL, ...others].includes(name));
};

/** Seconds without a single byte before loading gives up. */
const STALL = 30;

/** As they are: transparency may hold something else, such as how brightly a place shines. */
const AS_IS = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' } as const;

/** So many times half as wide and as high, which is a quarter of the memory each time. A browser that cannot do it keeps the whole one. */
async function halved(whole: ImageBitmap, times: number): Promise<ImageBitmap> {
  if (!times) return whole;
  try {
    const half = await createImageBitmap(whole, { ...AS_IS, resizeWidth: whole.width >> times, resizeHeight: whole.height >> times, resizeQuality: 'medium' });
    whole.close();
    return half;
  } catch {
    return whole;
  }
}

/** The picture of a texture at the size that is wanted, from the bytes that it came in. */
const sized = (texture: Texture, times: number) => createImageBitmap(texture.userData.packed as Blob, AS_IS).then((whole) => halved(whole, times));

/** The marks of the brush are cut out of their picture one by one and seen large, all others from afar. */
const seenLarge = (asset: AssetName) => asset === 'brush';

/**
 * Decodes the pictures inside a model straight from its bytes. The loader's own way
 * leads over a blob: address, which the page's security policy rightly forbids.
 */
const pictures = (parser: GLTFParser): GLTFLoaderPlugin => ({
  name: 'EXT_texture_webp', // takes the place of the plugin that comes with the loader
  async loadTexture(index) {
    const { images, textures } = parser.json;
    const { bufferView, mimeType } = images[textures[index].extensions.EXT_texture_webp.source];
    const bytes = (await parser.getDependency('bufferView', bufferView)) as ArrayBuffer;
    const packed = new Blob([bytes], { type: mimeType });
    const texture = new Texture(await createImageBitmap(packed, AS_IS));
    // So that it can have its own size again after it was made smaller.
    texture.userData.packed = packed;
    texture.flipY = false;
    texture.minFilter = LinearMipmapLinearFilter;
    // Patterns stay legible where the eye grazes them, such as on the slopes of a hat.
    texture.anisotropy = 4;
    texture.needsUpdate = true;
    return texture;
  },
});

/** Ends every download at once: when the game closes, when one of them fails, or when all of them stall. */
async function watched<T>(signal: AbortSignal, work: (stop: AbortController, alive: () => void) => Promise<T>): Promise<T> {
  const stop = new AbortController();
  const cancel = () => stop.abort(signal.reason);
  if (signal.aborted) cancel();
  signal.addEventListener('abort', cancel, { once: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const alive = () => {
    clearTimeout(timer);
    timer = setTimeout(() => stop.abort(new Error('The download stopped. Check your connection and reload.')), STALL * 1000);
  };
  alive();
  try {
    return await work(stop, alive);
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', cancel);
  }
}

interface Manifest {
  assets: Record<string, { file: string; bytes: number; sha256: string }>;
}

type Report = (fraction: number) => void;

function partsOf(models: readonly GLTF[]) {
  const geometries = new Set<BufferGeometry>();
  const materials = new Set<Material>();
  for (const { scene } of models) {
    scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      geometries.add(o.geometry);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m);
    });
  }
  return { geometries, materials };
}

function texturesOf(models: readonly GLTF[]): Set<Texture> {
  const textures = new Set<Texture>();
  for (const m of partsOf(models).materials) for (const value of Object.values(m)) if (value instanceof Texture) textures.add(value);
  return textures;
}

export class LoadedAssets implements AssetLibrary {
  private disposed = false;
  private readonly gltfs = new Map<AssetName, GLTF>();
  private readonly loader = new GLTFLoader().register(pictures);
  private small = false;
  /** Whoever the camera is nearest to all the time. Everybody else has pictures of half that size. */
  private own?: AssetName;

  private constructor(
    private readonly baseUrl: string,
    private manifest: Manifest,
    private original?: Manifest,
  ) {}

  /** All that the title and the first waves need. */
  static async load(baseUrl: string, onProgress: Report, signal: AbortSignal, figure: Figure = STAND_IN, preferCompact = true): Promise<LoadedAssets> {
    return watched(signal, async (stop, alive) => {
      const response = await fetch(`${baseUrl}assets/manifest.json`, { signal: stop.signal });
      if (!response.ok) throw new Error(`Asset manifest failed to load (HTTP ${response.status})`);
      const manifest = (await response.json()) as Manifest;
      const missing = NAMES.filter((name) => !manifest.assets[name]);
      if (missing.length) throw new Error(`Assets missing from the manifest: ${missing.join(', ')}. Run pnpm assets:build.`);
      const compact = preferCompact && import.meta.env.MODE !== 'meshopt' && typeof location !== 'undefined' && new URLSearchParams(location.search).has('meshopt');
      const library = new LoadedAssets(baseUrl, manifest);
      if (compact) {
        try {
          const [response, { MeshoptDecoder }] = await Promise.all([
            fetch(baseUrl + 'assets/packed.json', { signal: stop.signal }), import('virtual:meshopt-reference'),
          ]);
          if (!response.ok) throw Error('Missing compact profile');
          const packed = await response.json() as Manifest;
          if (NAMES.every(id => packed.assets[id]?.bytes > 0)) {
            library.loader.setMeshoptDecoder(MeshoptDecoder);
            library.original = manifest;
            library.manifest = packed;
          }
        } catch {
          if (stop.signal.aborted) throw stop.signal.reason;
        }
      }
      try {
        if (import.meta.env.MODE === 'meshopt') {
          const { MeshoptDecoder } = await import('virtual:meshopt-reference');
          library.loader.setMeshoptDecoder(MeshoptDecoder);
        }
        await library.download([...openingOf(figure)].sort((a,b) => manifest.assets[b].bytes - manifest.assets[a].bytes), onProgress, stop, alive);
      } catch (error) {
        library.dispose();
        if (!library.original || signal.aborted) throw error;
        return LoadedAssets.load(baseUrl, onProgress, signal, figure, false);
      }
      return library;
    });
  }

  /** The others. What has arrived stays, so a second try fetches only what is missing. */
  async loadLate(signal: AbortSignal, report: Report = () => {}, requested: readonly AssetName[] = LATE_MODELS): Promise<void> {
    const missing = requested.filter((name) => !this.gltfs.has(name));
    try {
      if (missing.length) await watched(signal, (stop, alive) => this.download(missing, report, stop, alive));
    } catch (error) {
      if (!this.original || signal.aborted) throw error;
      this.manifest = this.original;
      this.original = undefined;
      await this.loadLate(signal, report, requested);
    }
    // The game may have ended while the last of them was being read.
    if (signal.aborted) throw signal.reason;
  }

  private async download(names: readonly AssetName[], onProgress: Report, stop: AbortController, alive: () => void): Promise<void> {
    const { baseUrl, gltfs, loader, manifest } = this;
    const { signal } = stop;
    const total = names.reduce((sum, name) => sum + manifest.assets[name].bytes, 0);
    let received = 0;

    // Settled rather than raced, so that nothing is still being parsed when the finished models are released.
    await Promise.allSettled(
      names.map(async (name) => {
        try {
          const { file, sha256, bytes } = manifest.assets[name];
          // The hash in the query keeps a new release apart from a copy cached on the way.
          const res = await fetch(`${baseUrl}assets/${file}?v=${sha256.slice(0, 12)}`, { signal, priority: LATE_MODELS.includes(name) || ON_CALL.includes(name) ? 'low' : bytes > 1_000_000 ? 'high' : 'auto' });
          if (!res.ok || !res.body) throw new Error(`${file} failed to load (HTTP ${res.status})`);
          const buffer = new Uint8Array(bytes);
          let size = 0;
          for (const reader = res.body.getReader(); ; ) {
            const { done, value } = await reader.read();
            if (done) break;
            if (size + value.length > bytes) throw new Error(`${file} exceeds its manifest size. Reload to refresh the manifest.`);
            buffer.set(value, size);
            size += value.length;
            received += value.length;
            alive();
            onProgress(received / total);
          }
          if (size !== bytes) throw new Error(`${file} is incomplete. Reload to retry.`);
          const start = performance.now();
          const model = await loader.parseAsync(buffer.buffer, '');
          await this.fit(name, model);
          if (name === 'bell' && flags.plinth) layPlinth(model.scene);
          performance.measure('hk.parse.' + name, { start });
          // An in-flight decoder can finish after the library was torn down, or after somebody else who asked for the same
          // one. The first of the two may be drawn already, so that one stays.
          if (this.disposed || signal.aborted || gltfs.has(name)) this.release([model]);
          else gltfs.set(name, model);
        } catch (error) {
          stop.abort(error); // only the first reason counts
        }
      }),
    );
    if (signal.aborted) throw signal.reason;
  }

  /** How many times the pictures of this model are to be halved. */
  private times(name: AssetName): number {
    if (seenLarge(name)) return 0;
    return +this.small + +(isFigure(name) && !!this.own && this.own !== name);
  }

  /** Gives a new model the pictures that are wanted. `resize` does not know of it yet, and may be called meanwhile. */
  private async fit(name: AssetName, model: GLTF): Promise<void> {
    for (let has = 0; has !== this.times(name); ) {
      const [had, times] = [has, this.times(name)];
      await Promise.all(
        [...texturesOf([model])].map(async (texture) => {
          const image = texture.image as ImageBitmap;
          texture.image = had ? await sized(texture, times) : await halved(image, times);
          texture.userData.halved = times;
          if (had) image.close();
        }),
      );
      has = times;
    }
  }

  /** Whoever draws them holds the same textures as before. */
  private async resize(): Promise<void> {
    await Promise.all(
      [...this.gltfs].flatMap(([name, model]) =>
        [...texturesOf([model])].map(async (texture) => {
          const times = this.times(name);
          const fits = () => (texture.userData.halved ?? 0) === times;
          if (fits()) return;
          const next = await sized(texture, times);
          // Somebody may have changed his mind, or left.
          if (this.disposed || this.gltfs.get(name) !== model || this.times(name) !== times || fits()) return next.close();
          texture.dispose();
          (texture.image as ImageBitmap).close();
          texture.image = next;
          texture.userData.halved = times;
          texture.needsUpdate = true;
        }),
      ),
    );
  }

  /** Pictures at half their size, or at their own again. */
  async setSmall(small: boolean): Promise<void> {
    if (small === this.small) return;
    this.small = small;
    await this.resize();
  }

  /** Whose pictures are to be the largest among those of all fighters. Until somebody says so, all of them are. */
  async setOwn(own: AssetName): Promise<void> {
    if (own === this.own) return;
    this.own = own;
    await this.resize();
  }

  /** Keep decoded images, skin bindings and pools intact across a change of
   * calling. Retire only the GPU textures of idle models. Three reuses
   * the original images on the next draw. */
  parkFigures(current: Figure, blades: boolean): void {
    for (const [name, model] of this.gltfs) {
      const blade = name === 'blades' || name === 'onesword';
      if (blade ? blades : !isFigure(name) || name === current) continue;
      for (const texture of texturesOf([model])) {
        texture.dispose();
        texture.needsUpdate = true;
      }
    }
  }

  /** Lets go of a model that nobody draws any more. It has to be loaded again before somebody does. */
  drop(asset: AssetName): void {
    const model = this.gltfs.get(asset);
    if (!model) return;
    this.gltfs.delete(asset);
    this.release([model]);
  }

  has(asset: AssetName): boolean {
    return this.gltfs.has(asset);
  }

  instantiate(asset: AssetName): Group {
    return cloneSkinned(this.gltf(asset).scene) as Group;
  }

  node(asset: AssetName, node: string): Object3D {
    const found = this.gltf(asset).scene.getObjectByName(node);
    if (!found) throw new Error(`${asset}.glb has no node "${node}"`);
    return found;
  }

  parts(asset: AssetName, node: string): Mesh[] {
    const root = this.node(asset, node);
    // A mesh with several materials arrives as a group of single-material meshes.
    const own = root instanceof Mesh ? [root as Mesh] : root.children.filter((o): o is Mesh => o instanceof Mesh && o.name.startsWith(`${node}_`));
    if (!own.length) throw new Error(`${asset}.glb node "${node}" has no mesh`);
    return own;
  }

  clips(asset: AssetName): AnimationClip[] {
    return this.gltf(asset).animations;
  }

  anchors(asset: AssetName, prefix: string): Anchor[] {
    const { scene } = this.gltf(asset);
    scene.updateMatrixWorld(true);
    const out: Anchor[] = [];
    scene.traverse((o) => {
      if (!o.name.startsWith(prefix)) return;
      const position = new Vector3();
      const rotation = new Quaternion();
      const scale = new Vector3();
      o.matrixWorld.decompose(position, rotation, scale);
      const forward = new Vector3(0, 0, 1).applyQuaternion(rotation);
      out.push({ name: o.name, position, yaw: Math.atan2(forward.x, forward.z), scale: scale.x });
    });
    return out.sort((a, b) => a.name.localeCompare(b.name));
  }

  bounds(asset: AssetName): Box3 {
    return new Box3().setFromObject(this.gltf(asset).scene);
  }

  dispose(): void {
    this.disposed = true;
    this.release([...this.gltfs.values()]);
    this.gltfs.clear();
  }

  private release(models: readonly GLTF[]): void {
    const { geometries, materials } = partsOf(models);
    const textures = texturesOf(models);
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    for (const t of textures) {
      t.dispose();
      // A bitmap holds memory of its own until it is closed.
      (t.image as ImageBitmap).close();
    }
  }

  private gltf(asset: AssetName): GLTF {
    const found = this.gltfs.get(asset);
    if (!found) throw new Error(`Asset "${asset}" is not loaded`);
    return found;
  }
}
