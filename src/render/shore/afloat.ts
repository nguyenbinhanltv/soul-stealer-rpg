import * as T from 'three';
import { origin } from '../../world/shore';
import { LAYER_REFLECT } from '../contracts';
import { joined } from './copies';
import { tau } from './ground';
import type { Land } from './land';

/** Lights on lotus leaves around the dock, bought one by one. Each drifts up and down in its own time. */
export class Afloat {
  private readonly root = new T.Group();
  private readonly rows: { mesh: T.InstancedMesh; rest: number[] }[];
  constructor(land: Land) {
    const { surfaces } = land;
    const parts: (T.Mesh | T.Sprite)[] = [];
    // From either side of the ferry, clear of the forge, the dummy and the paths.
    for (let i = 0; i < 12; i++) {
      const a = tau * ((i % 2 ? -1 : 1) * (0.14 + Math.floor(i / 2) * 0.062)),
        far = 12.4 + (i % 3) * 1.5;
      const light = new T.Group();
      light.add(surfaces.prop('props', 'lotus_pad'), surfaces.prop('props', 'lantern_light'), surfaces.shine(1.7, 0, 0.72));
      light.position.set(far * Math.sin(a), 0, far * Math.cos(a));
      light.updateMatrixWorld();
      light.traverse((part) => {
        if (part instanceof T.Mesh || part instanceof T.Sprite) parts.push(part);
      });
    }
    this.rows = joined(parts, this.root, surfaces.shared).map((mesh) => ({
      mesh,
      rest: Array.from({ length: mesh.count }, (_, i) => mesh.instanceMatrix.array[i * 16 + 13]),
    }));
    for (const { mesh } of this.rows) mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    // Too small and too many for the mirror.
    land.add(this.root, origin);
    for (const { mesh } of this.rows) mesh.layers.disable(LAYER_REFLECT);
  }
  update(lights: number, time: number) {
    this.root.visible = lights > 0;
    if (!lights) return;
    for (const { mesh, rest } of this.rows) {
      if (mesh.count !== lights) {
        mesh.count = lights;
        mesh.boundingSphere = null;
      }
      const { array } = mesh.instanceMatrix;
      for (let i = 0; i < lights; i++) array[i * 16 + 13] = rest[i] + 0.03 * Math.sin(time * 0.9 + i);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  dispose() {
    for (const { mesh } of this.rows) mesh.dispose();
  }
}
