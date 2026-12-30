/** The stroke of ink behind a finishing cut whose weapon or charm passed the test without a hit. Its owner alone sees
 * it: one line and two loose hairs along the way of the blade, gone within half a second. */
import * as T from 'three';
import { SLASH } from '../game/config';
import type { Point } from '../world/shore';
import { INK, ORDER } from './vfx/shading';
import { SWINGS } from './vfx/swings';

const steps = 36,
  life = 0.46,
  drawn = 0.09;
/** From over the shoulder down to the ground ahead, or level around himself, shorter than the light of the cut on both
 * ends. */
const down = { from: 1.5, to: -0.3, roll: SWINGS[2].roll },
  round = { from: -1.2, to: 3.4, roll: -0.03 };
/** How far out each hair lies, how wide it is, and where along the way it starts and ends. */
const hairs = [
  [0.94, 0.06, 0, 1],
  [1.02, 0.015, 0.16, 0.82],
  [0.87, 0.012, 0.3, 0.95],
] as const;
const at = new T.Vector3(),
  next = new T.Vector3(),
  wide = new T.Vector3(),
  front = new T.Vector3(),
  rise = new T.Vector3();

export class InkStroke {
  readonly mesh: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>;
  private readonly spots = new Float32Array(hairs.length * (steps + 1) * 6);
  private readonly tints = new Float32Array(hairs.length * (steps + 1) * 8);
  private born = -Infinity;
  private readonly middle = new T.Vector3();
  private facing = 0;
  private way = down;
  /** Metres of the cut that it follows. */
  reach: number = SLASH.range;
  constructor(scene: T.Object3D) {
    const shape = new T.BufferGeometry(),
      order: number[] = [];
    hairs.forEach((_, h) => {
      for (let i = 0; i < steps; i++) {
        const k = (h * (steps + 1) + i) * 2;
        order.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
      }
    });
    shape.setIndex(order);
    shape.setAttribute('position', new T.BufferAttribute(this.spots, 3).setUsage(T.DynamicDrawUsage));
    shape.setAttribute('color', new T.BufferAttribute(this.tints, 4).setUsage(T.DynamicDrawUsage));
    const material = new T.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      fog: false,
    });
    this.mesh = new T.Mesh(shape, material);
    this.mesh.name = 'Nét mực';
    this.mesh.frustumCulled = this.mesh.visible = false;
    // A warning that starts afterwards is drawn over it.
    this.mesh.renderOrder = ORDER.stroke;
    scene.add(this.mesh);
  }
  /** `whole`: the cut goes all around him. */
  cut(p: Point, facing: number, now: number, reach: number = SLASH.range, whole = false) {
    this.born = now;
    this.reach = reach;
    this.way = whole ? round : down;
    this.middle.set(p.x, 1.08, p.z);
    this.facing = facing;
  }
  /** The cut that it follows lands at another time after all, or never. */
  lands(at: number) {
    this.born = at;
  }
  private along(k: number, r: number, out: T.Vector3) {
    const angle = T.MathUtils.lerp(this.way.from, this.way.to, k);
    return out
      .copy(this.middle)
      .addScaledVector(front, r * Math.cos(angle))
      .addScaledVector(rise, r * Math.sin(angle));
  }
  /** `warned`: something is about to strike where it would be. */
  draw(now: number, camera: T.Vector3, warned: boolean) {
    const age = now - this.born;
    if (warned) this.born = -Infinity;
    this.mesh.visible = !warned && age >= 0 && age < life;
    if (!this.mesh.visible) return;
    const f = this.facing,
      { roll } = this.way,
      head = Math.min(1, age / drawn),
      fade = 1 - T.MathUtils.smoothstep(age, 0.12, life);
    front.set(Math.sin(f), 0, Math.cos(f));
    rise.set(Math.cos(f) * Math.cos(roll), Math.sin(roll), -Math.sin(f) * Math.cos(roll));
    let v = 0;
    for (const [out, width, start, end] of hairs) {
      const r = this.reach * out;
      for (let i = 0; i <= steps; i++, v++) {
        const s = i / steps,
          k = Math.min(head, start + (end - start) * s);
        this.along(k, r, at);
        // Flat to the camera from wherever it is seen.
        wide.copy(this.along(k + 0.01, r, next)).sub(at).cross(next.copy(camera).sub(at)).normalize();
        wide.multiplyScalar(width * Math.sin(Math.PI * Math.min(1, 0.04 + 0.96 * s)) ** 0.7);
        for (const side of [0, 1]) {
          (side ? next.copy(at).add(wide) : next.copy(at).sub(wide)).toArray(this.spots, (v * 2 + side) * 3);
          INK.toArray(this.tints, (v * 2 + side) * 4);
          // The brush runs dry towards the end, a little at a time.
          this.tints[(v * 2 + side) * 4 + 3] = fade * (s < 0.6 ? 0.9 : 0.9 - 0.75 * (s - 0.6) - ((i >> 1) % 2) * 0.22);
        }
      }
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.color.needsUpdate = true;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
