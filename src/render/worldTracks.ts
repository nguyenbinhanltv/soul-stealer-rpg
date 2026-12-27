import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Point } from '../world/shore';

const count = 64;
const earth = { depth: 0.45, life: 1.5, tint: new T.Color(0.42, 0.37, 0.34) },
  snow = { depth: 0.8, life: 3.2, tint: new T.Color(0.4, 0.47, 0.58) };
const color = new T.Color(),
  still = new T.Matrix4(),
  spot = new T.Object3D();

/** Hoof prints of the deer. The ground forgets them soon, snow a little later. All of them are one draw. */
export class WorldTracks {
  private readonly print: T.BufferGeometry;
  // Multiplying lets every print fade by its own colour: white leaves the ground as it is.
  private readonly material = new T.MeshBasicMaterial({
    blending: T.MultiplyBlending,
    premultipliedAlpha: true,
    transparent: true,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  private readonly mesh: T.InstancedMesh;
  private readonly prints: { born: number; on: typeof earth }[] = [];
  private next = 0;
  constructor(scene: T.Scene) {
    const toes = [-1, 1].map((side) =>
      new T.CircleGeometry(1, 8)
        .scale(0.056, 0.14, 1)
        .rotateZ(side * 0.14)
        .translate(side * 0.068, 0, 0),
    );
    this.print = mergeGeometries(toes).rotateX(-Math.PI / 2);
    for (const toe of toes) toe.dispose();
    this.mesh = new T.InstancedMesh(this.print, this.material, count);
    still.makeScale(0, 0, 0);
    for (let i = 0; i < count; i++) this.mesh.setMatrixAt(i, still);
    for (let i = 0; i < count; i++) this.mesh.setColorAt(i, color.setRGB(1, 1, 1));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  /** A trot sets down one fore hoof together with the opposite hind one. */
  step(at: Point, facing: number, side: number, winter: boolean, now: number) {
    const sin = Math.sin(facing),
      cos = Math.cos(facing);
    for (const [x, z] of [[side * 0.22, 0.85], [side * -0.22, -0.1]]) {
      spot.position.set(at.x + x * cos + z * sin, 0.035, at.z - x * sin + z * cos);
      spot.rotation.y = facing;
      spot.updateMatrix();
      this.mesh.setMatrixAt(this.next, spot.matrix);
      this.prints[this.next] = { born: now, on: winter ? snow : earth };
      this.next = (this.next + 1) % count;
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  clear() {
    this.prints.forEach((_, i) => this.mesh.setColorAt(i, color.setRGB(1, 1, 1)));
    this.mesh.instanceColor!.needsUpdate = true;
    this.mesh.visible = false;
    this.prints.length = this.next = 0;
  }
  draw(now: number) {
    let left = 0;
    this.prints.forEach(({ born, on }, i) => {
      const age = Math.min(1, (now - born) / on.life);
      if (age < 1) left++;
      this.mesh.setColorAt(i, color.setRGB(1, 1, 1).lerp(on.tint, on.depth * (1 - age * age)));
    });
    this.mesh.visible = left > 0;
    if (left) this.mesh.instanceColor!.needsUpdate = true;
    else if (this.prints.length) this.clear();
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.print.dispose();
    this.material.dispose();
  }
}
