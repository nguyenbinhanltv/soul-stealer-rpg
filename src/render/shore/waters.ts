import * as T from 'three';
import { distance, origin, pt, type Point } from '../../world/shore';
import type { QualitySettings } from '../contracts';
import { WATER_LEVEL } from '../environment';
import { createPond, type PondContext } from '../world/water';

/** A strip of water whose banks are not drawn with a ruler. It only ever reaches further out than the plain one. */
export function winding(width: number, depth: number) {
  const across = 6,
    strip = new T.PlaneGeometry(width, depth, Math.round(width / 1.5), across).rotateX(-Math.PI / 2),
    at = strip.getAttribute('position'),
    uv = strip.getAttribute('uv');
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i),
      z = at.getZ(i),
      bank = Math.abs(z) / (depth / 2),
      bend = 0.55 + 0.27 * Math.sin(x * 0.9 + z) + 0.18 * Math.sin(x * 2.3 - z * 2) + 0.1 * Math.sin(x * 4.1);
    if (bank > 0.99) at.setZ(i, z + Math.sign(z) * bend);
    // How near the bank is, and how deep it is there, as the pond of the Tower has it.
    uv.setXY(i, bank > 0.99 ? 1 : bank > 0.6 ? 0.35 : 0, bank > 0.99 ? 0.05 : bank > 0.6 ? 0.45 : 0.75);
  }
  return strip;
}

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
    if (lake && context.env.season) this.patch(winding(324, 12), pt(0, -15));
    else if (lake) this.patch(this.even(new T.PlaneGeometry(324, 12).rotateX(-Math.PI / 2)), pt(0, -15));
    else this.patch(this.even(new T.CircleGeometry(1, 64).rotateX(-Math.PI / 2).scale(14, 1, 27)), pt(33, 84), 0.5);
  }
  /** As deep everywhere, and no bank near. */
  private even(geometry: T.BufferGeometry) {
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0, 0.75);
    return geometry;
  }
  private patch(geometry: T.BufferGeometry, p: Point, angle = 0) {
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
