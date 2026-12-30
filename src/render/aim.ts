/** Where a light stands whose shadows follow somebody. The desktop build has the same, so its checks hold this file to what it was. */
import { Vector3, type DirectionalLight } from 'three';

const right = new Vector3();
const up = new Vector3();
/** Has a light and its map look at a place on the ground, in whole texels, so that edges do not crawl as it follows somebody. */
export function lookAlong(light: DirectionalLight, x: number, z: number, direction: Vector3, distance: number): void {
  const { shadow, target } = light;
  right.set(0, 1, 0).cross(direction).normalize();
  up.copy(direction).cross(right);
  const texel = (shadow.camera.right * 2) / shadow.mapSize.x;
  const snap = (v: number) => Math.round(v / texel) * texel;
  target.position.set(0, 0, 0);
  target.position.addScaledVector(right, snap(right.x * x + right.z * z));
  target.position.addScaledVector(up, snap(up.x * x + up.z * z));
  target.position.addScaledVector(direction, direction.x * x + direction.z * z);
  light.position.copy(target.position).addScaledVector(direction, distance);
}
