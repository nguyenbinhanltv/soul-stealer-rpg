/** Loads the GLB files listed in the manifest and hands out copies. */
import { Box3, Mesh, Quaternion, Vector3, type AnimationClip, type BufferGeometry, type Group, type Material, type Object3D } from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { Anchor, AssetLibrary, AssetName } from './contracts';

const NAMES: readonly AssetName[] = ['ronin', 'blades', 'husk', 'wisp', 'brute', 'warden', 'diorama', 'props', 'trees'];

interface Manifest {
  assets: Record<string, { file: string; bytes: number; sha256: string }>;
}

export class LoadedAssets implements AssetLibrary {
  private constructor(private readonly gltfs: Map<AssetName, GLTF>) {}

  static async load(baseUrl: string, onProgress: (fraction: number) => void, signal: AbortSignal): Promise<LoadedAssets> {
    const response = await fetch(`${baseUrl}assets/manifest.json`, { signal });
    if (!response.ok) throw new Error(`Asset manifest failed to load (HTTP ${response.status})`);
    const manifest = (await response.json()) as Manifest;
    const missing = NAMES.filter((name) => !manifest.assets[name]);
    if (missing.length) throw new Error(`Assets missing from the manifest: ${missing.join(', ')}. Run pnpm assets:build.`);

    const total = NAMES.reduce((sum, name) => sum + manifest.assets[name].bytes, 0);
    const loaded = new Map<AssetName, number>();
    const loader = new GLTFLoader();
    const gltfs = new Map<AssetName, GLTF>();
    const report = () => onProgress(Math.min(1, [...loaded.values()].reduce((a, b) => a + b, 0) / total));

    const results = await Promise.allSettled(
      NAMES.map(async (name) => {
        const { file, bytes, sha256 } = manifest.assets[name];
        // The hash in the query lets the file be cached for good and still change on deploy.
        const res = await fetch(`${baseUrl}assets/${file}?v=${sha256.slice(0, 12)}`, { signal });
        if (!res.ok) throw new Error(`${file} failed to load (HTTP ${res.status})`);
        const buffer = await res.arrayBuffer();
        gltfs.set(name, await loader.parseAsync(buffer, ''));
        loaded.set(name, bytes);
        report();
      }),
    );
    const library = new LoadedAssets(gltfs);
    const failure = results.find((r) => r.status === 'rejected');
    if (failure || signal.aborted) {
      library.dispose();
      throw failure ? failure.reason : new DOMException('Loading was cancelled', 'AbortError');
    }
    return library;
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
    const geometries = new Set<BufferGeometry>();
    const materials = new Set<Material>();
    for (const { scene } of this.gltfs.values()) {
      scene.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        geometries.add(o.geometry);
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m);
      });
    }
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    this.gltfs.clear();
  }

  private gltf(asset: AssetName): GLTF {
    const found = this.gltfs.get(asset);
    if (!found) throw new Error(`Asset "${asset}" is not loaded`);
    return found;
  }
}
