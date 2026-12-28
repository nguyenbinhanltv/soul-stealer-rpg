import { DynamicDrawUsage, InstancedMesh, Matrix4, type Mesh, type Object3D, type Scene } from 'three';
import type { QualitySettings } from './contracts';

/** Size of the shadow map, or 0 for none. A touch screen has them at the highest level only, and which way it is held
 * makes no difference. */
export const shadowsAt = ({ level, shadowSize }: QualitySettings, touch: boolean) =>
  level === 'high' || (level === 'medium' && !touch) ? shadowSize : 0;

/** Whether an animal gives up its small parts and its shadow. They go sooner in a picture that is heavy, or with a
 * herd in it. A step of a metre lies between going and coming back, so that nobody flickers on the line. */
export const plainAnimal = (away: number, plain: boolean, heavy: boolean) =>
  away > (heavy ? 6 : 12) + (plain ? -0.5 : 0.5);

/** Pixels per CSS pixel of the labels over the picture. They give way with it, but stay readable. */
export const labelScale = (dpr: number, picture: number) => Math.min(dpr, Math.max(1, picture));

type ShadowCaster = { root: Object3D; shadow: Mesh };

/** Reuse the same contact texture and each rider's transform, including the change to a mount. */
export class FieldShadows {
  private mesh?: InstancedMesh;
  private readonly matrix = new Matrix4();
  constructor(private readonly scene: Scene) {}
  draw(actors: Iterable<ShadowCaster>, preview: boolean, capacity = 64) {
    if (this.mesh) this.mesh.visible = false;
    let count = 0;
    for (const { root, shadow } of actors) {
      if (!preview) {
        if (!shadow.parent) root.add(shadow);
        continue;
      }
      if (shadow.parent) shadow.removeFromParent();
      if (!shadow.visible || !root.visible) continue;
      if (!this.mesh || this.mesh.instanceMatrix.count < capacity) {
        this.dispose();
        const mesh = this.mesh = new InstancedMesh(shadow.geometry, shadow.material, Math.max(capacity, 64));
        mesh.instanceMatrix.setUsage(DynamicDrawUsage);
        mesh.frustumCulled = false;
        this.scene.add(mesh);
      }
      root.updateMatrix();
      shadow.updateMatrix();
      this.mesh.setMatrixAt(count++, this.matrix.multiplyMatrices(root.matrix, shadow.matrix));
    }
    if (this.mesh && count) {
      this.mesh.count = count;
      this.mesh.instanceMatrix.needsUpdate = true;
      this.mesh.visible = true;
    }
  }
  dispose() {
    this.mesh?.removeFromParent();
    this.mesh?.dispose();
    this.mesh = undefined;
  }
}

/** A row of static rocks in a tile. Faded rocks keep the individual material chosen by WorldCover. */
export class StoneRow {
  readonly mesh: InstancedMesh;
  private enabled = false;
  private readonly transforms: Matrix4[];
  constructor(private readonly pieces: Mesh[], root = pieces[0].parent!) {
    const first = pieces[0];
    const mesh = this.mesh = new InstancedMesh(first.geometry, first.material, pieces.length);
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = first.receiveShadow;
    mesh.layers.mask = first.layers.mask;
    mesh.visible = false;
    root.updateWorldMatrix(true, true);
    const inverse = root.matrixWorld.clone().invert();
    this.transforms = pieces.map(p => new Matrix4().multiplyMatrices(inverse, p.matrixWorld));
    root.add(mesh);
  }
  update(enabled: boolean) {
    const mesh = this.mesh;
    if (this.enabled === enabled && (!enabled || !this.pieces.some(p => p.visible === (p.material === mesh.material)))) return;
    this.enabled = enabled;
    mesh.count = 0;
    this.pieces.forEach((p,i) => {
      p.visible = !enabled || p.material !== mesh.material;
      if (!p.visible) mesh.setMatrixAt(mesh.count++, this.transforms[i]);
    });
    mesh.visible = mesh.count > 0;
    if (mesh.visible) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.dispose();
  }
}
