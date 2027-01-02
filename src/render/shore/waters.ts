import * as T from 'three';
import { distance, origin, pt, type Point } from '../../world/shore';
import { flags } from '../../flags';
import type { QualitySettings } from '../contracts';
import { WATER_LEVEL } from '../environment';
import { createPond, type PondContext } from '../world/water';
import { mirroredSky } from './mirroredSky';
import { UNDER } from '../worldQuality';
import { outline, strip, wetGround } from './bank';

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

/** A round water of this size that is shallow along its edge. */
function round(wide: number, long: number) {
  const sheet = new T.RingGeometry(0, 1, 64, 9).rotateX(-Math.PI / 2).scale(wide, 1, long),
    at = sheet.getAttribute('position'),
    uv = sheet.getAttribute('uv');
  for (let i = 0; i < at.count; i++) {
    const out = Math.hypot(at.getX(i) / wide, at.getZ(i) / long);
    uv.setXY(i, out > 0.99 ? 1 : out > 0.85 ? 0.3 : 0, out > 0.99 ? 0.05 : out > 0.85 ? 0.42 : 0.75);
  }
  return sheet;
}

/** The pond around the dock and the open water of the area, with one mirror for all of it. */
export class Waters {
  readonly root = new T.Group();
  private readonly pond: ReturnType<typeof createPond>;
  private readonly patches: T.BufferGeometry[] = [];
  /** What the wet ground along every water is made of, if it is drawn. */
  private readonly wet?: T.Material;
  /** What the water looks up at. */
  private readonly sky?: ReturnType<typeof mirroredSky>;
  private foot = pt(Infinity, Infinity);
  constructor(
    context: PondContext,
    private readonly lake: boolean,
  ) {
    this.pond = createPond(context);
    if (flags.moonpath && flags.moonwater && context.env.season) this.sky = mirroredSky(context);
    const { water } = this.pond;
    water.position.set(origin.x, 0, origin.z);
    this.root.add(water);
    if (flags.banks && context.env.season) {
      this.wet = wetGround(context.env, lake);
      this.edge(water, WATER_LEVEL);
    }
    if (lake && context.env.season) this.patch(winding(324, 12), pt(0, -15));
    else if (lake) this.patch(this.even(new T.PlaneGeometry(324, 12).rotateX(-Math.PI / 2)), pt(0, -15));
    else if (this.wet) this.patch(round(14, 27), pt(33, 84), 0.5);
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
    if (this.wet) this.edge(patch, 0);
  }
  /** Lays wet ground over the edge of a sheet of water, whose surface lies at this height of its own. */
  private edge(sheet: T.Mesh, level: number) {
    const bank = new T.Mesh(strip(outline(sheet.geometry), level, sheet.position, this.lake ? 'winter' : undefined), this.wet);
    bank.name = 'bank';
    bank.position.copy(sheet.position);
    bank.rotation.copy(sheet.rotation);
    bank.receiveShadow = true;
    bank.renderOrder = UNDER.bank;
    this.root.add(bank);
    this.patches.push(bank.geometry);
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
    if (!this.root.visible) return;
    this.sky?.over(p, dt);
    this.pond.drawPond(dt);
  }
  onContextRestored() {
    this.pond.onContextRestored?.();
  }
  setQuality(quality: QualitySettings) {
    this.pond.setQuality?.(quality);
  }
  dispose() {
    this.pond.dispose();
    this.sky?.dispose();
    this.root.removeFromParent();
    for (const geometry of this.patches) geometry.dispose();
    this.wet?.dispose();
  }
}
