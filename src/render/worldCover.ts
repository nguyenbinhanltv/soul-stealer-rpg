import { Material, Mesh, SpriteMaterial, type Object3D, type Vector3 } from 'three';
import type { Point } from '../world/shore';

type Part = { mesh: Mesh; solid: Material };
type Obstacle = { body: Object3D; radius: number; height: number; faded: boolean; parts: Part[] };

/** Fade just the objects between the camera and the fighter. Assets outside the view retain their shared materials. */
export class WorldCover {
  private readonly obstacles: Obstacle[] = [];
  private readonly shades = new Map<Material, Material>();
  /** Takes a body with all it consists of. Batching may later lift parts of it out of the scene. */
  add(body: Object3D, radius: number, height: number) {
    const parts: Part[] = [];
    body.traverse((m) => {
      if (m instanceof Mesh && m.material instanceof Material && !(m.material instanceof SpriteMaterial))
        parts.push({ mesh: m, solid: m.material });
    });
    this.obstacles.push({ body, radius, height, faded: false, parts });
  }
  private ghost(solid: Material) {
    let faded = this.shades.get(solid);
    if (!faded) {
      faded = solid.clone();
      faded.transparent = true;
      faded.depthWrite = false;
      faded.opacity = 0.12;
      faded.alphaTest = 0.01;
      this.shades.set(solid, faded);
    }
    return faded;
  }
  update(p: Point, camera: Vector3) {
    const depth = Math.max(1, camera.z - p.z);
    for (const item of this.obstacles) {
      const q = item.body.position;
      const z = (q.z - p.z) / depth;
      const x = q.x - p.x - (camera.x - p.x) * z;
      const hidden = z >= -0.02 && z < 1 && Math.abs(x) < item.radius && z * (camera.y - 0.75) < item.height;
      if (hidden === item.faded) continue;
      item.faded = hidden;
      for (const { mesh, solid } of item.parts) mesh.material = hidden ? this.ghost(solid) : solid;
    }
  }
  dispose() {
    for (const m of this.shades.values()) m.dispose();
  }
}
