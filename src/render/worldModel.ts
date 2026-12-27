/** Small models out of plain solids. The colour sits on the vertices, so a whole figure is one draw. */
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Spot = [x: number, y: number, z: number];
export const ball = new T.IcosahedronGeometry(1, 2),
  stone = new T.IcosahedronGeometry(1, 0),
  cube = new T.BoxGeometry(1, 1, 1);
const up = new T.Vector3(0, 1, 0),
  from = new T.Vector3(),
  along = new T.Vector3();

export class Model {
  private readonly parts: T.BufferGeometry[] = [];
  private readonly joint = new T.Object3D();
  private readonly piece = new T.Object3D();
  private readonly tint = new T.Color();
  constructor() {
    this.joint.add(this.piece);
  }
  /** What follows is measured from this height and leans forward about it. */
  bend(y: number, angle: number) {
    this.joint.position.y = y;
    this.joint.rotation.x = angle;
    return this;
  }
  private keep(solid: T.BufferGeometry, tint: number) {
    this.piece.updateWorldMatrix(true, false);
    const part = solid.index ? solid.toNonIndexed() : solid.clone();
    part.applyMatrix4(this.piece.matrixWorld);
    for (const name of Object.keys(part.attributes))
      if (name !== 'position' && name !== 'normal') part.deleteAttribute(name);
    const colors = new Float32Array(part.getAttribute('position').count * 3);
    this.tint.setHex(tint);
    for (let i = 0; i < colors.length; i += 3) this.tint.toArray(colors, i);
    this.parts.push(part.setAttribute('color', new T.BufferAttribute(colors, 3)));
    return this;
  }
  put(solid: T.BufferGeometry, tint: number, at: Spot, size: Spot | number = 1, turn: Spot = [0, 0, 0]) {
    this.piece.position.set(...at);
    this.piece.rotation.set(...turn);
    if (typeof size === 'number') this.piece.scale.setScalar(size);
    else this.piece.scale.set(...size);
    return this.keep(solid, tint);
  }
  /** Turned on a wheel from these radii and heights, bottom first. Half an `arc` lies on either side of the front. */
  turned(
    tint: number,
    profile: [radius: number, height: number][],
    size: Spot | number = 1,
    at: Spot = [0, 0, 0],
    turn: Spot = [0, 0, 0],
    arc = Math.PI * 2,
  ) {
    const line = profile.map(([r, y]) => new T.Vector2(r, y));
    const solid = new T.LatheGeometry(line, arc < 3 ? 6 : 14, -arc / 2, arc);
    this.put(solid, tint, at, size, turn);
    solid.dispose();
    return this;
  }
  rod(tint: number, a: Spot, b: Spot, radius: number, end = radius) {
    from.set(...a);
    along.set(...b).sub(from);
    const solid = new T.CylinderGeometry(end, radius, along.length(), 9);
    this.piece.position.copy(from).addScaledVector(along, 0.5);
    this.piece.quaternion.setFromUnitVectors(up, along.normalize());
    this.piece.scale.setScalar(1);
    this.keep(solid, tint);
    solid.dispose();
    return this;
  }
  build() {
    const whole = mergeGeometries(this.parts);
    for (const part of this.parts) part.dispose();
    this.parts.length = 0;
    return whole;
  }
}
