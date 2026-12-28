import * as T from 'three';
import { distance, origin, pt, type Point } from '../../world/shore';
import type { QualitySettings } from '../contracts';
import { WATER_LEVEL } from '../environment';
import { createPond, type PondContext } from '../world/water';

/** The pond around the dock and the open water of the area, with one mirror for all of it. */
export class Waters {
  readonly root = new T.Group();
  private readonly pond: ReturnType<typeof createPond>;
  private readonly patches: T.BufferGeometry[] = [];
  private foot = pt(Infinity, Infinity);
  constructor(
    context: PondContext,
    private readonly lake: boolean,
  ) {
    this.pond = createPond(context);
    const { water } = this.pond;
    water.position.set(origin.x, 0, origin.z);
    this.root.add(water);
    if (lake) this.patch(new T.PlaneGeometry(324, 12).rotateX(-Math.PI / 2), pt(0, -15));
    else this.patch(new T.CircleGeometry(1, 64).rotateX(-Math.PI / 2).scale(14, 1, 27), pt(33, 84), 0.5);
  }
  private patch(geometry: T.BufferGeometry, p: Point, angle = 0) {
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0, 0.75);
    const patch = new T.Mesh(geometry, this.pond.water.material);
    patch.position.set(p.x, WATER_LEVEL - 0.012, p.z);
    patch.rotation.y = angle;
    patch.receiveShadow = true;
    this.root.add(patch);
    this.patches.push(geometry);
  }
  splash(p: Point, strength: number, speed: number) {
    this.pond.splash(p.x, p.z, strength, speed);
  }
  /** Rings under the feet of whoever has gone a step further. */
  tread(p: Point) {
    if (distance(p, this.foot) <= 1.5) return;
    if (Number.isFinite(this.foot.x)) this.splash(p, 0.34, 1.35);
    Object.assign(this.foot, p);
  }
  reflect(p: Point, dt: number) {
    const nearDock = distance(origin, p) < 38;
    this.pond.water.visible = nearDock;
    this.root.visible = nearDock || (this.lake ? Math.abs(p.z + 15) < 28 : distance(pt(33, 84), p) < 46);
    if (this.root.visible) this.pond.drawPond(dt);
  }
  onContextRestored() {
    this.pond.onContextRestored?.();
  }
  setQuality(quality: QualitySettings) {
    this.pond.setQuality?.(quality);
  }
  dispose() {
    this.pond.dispose();
    this.root.removeFromParent();
    for (const geometry of this.patches) geometry.dispose();
  }
}
