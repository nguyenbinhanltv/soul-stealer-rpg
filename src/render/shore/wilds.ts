import * as T from 'three';
import { distance, origin, places, pt, type Point } from '../../world/shore';
import { tau } from './ground';
import type { Land } from './land';

/** Trees, reeds and rocks all over the area, clear of its landmarks. */
export function scatter(land: Land, landmarks: readonly Point[]) {
  const { rand, lake, surfaces } = land;
  for (let i = 0; i < 830; i++) {
    const p = pt(rand() * 320 - 160, rand() * 236 - 118);
    if (landmarks.some((v) => distance(p, v) < 7) || distance(p, origin) < 17 || (lake && Math.abs(p.z + 15) < 7))
      continue;
    if (i % 4 === 0) land.tree(p, 0.65 + rand() * 0.64);
    else if (i % 3) land.still(surfaces.prop('props', 'reeds'), p, -0.05, 0.35 + rand() * 0.8, tau * rand());
    else land.rock(p, 0.35 + rand() * 0.8);
  }
}

/** Small tufts, in patches that are looked for as a whole. */
export class Grass {
  private readonly material = new T.MeshLambertMaterial({ side: T.DoubleSide });
  private readonly geometry = new T.BufferGeometry();
  constructor(land: Land, landmarks: readonly Point[]) {
    const { rand, lake } = land;
    const blades: number[] = [];
    for (let i = 0; i < 7; i++) {
      const theta = (i * tau) / 7,
        x = Math.sin(theta),
        z = Math.cos(theta),
        h = 0.17 + 0.12 * rand();
      blades.push(0.08 * x - 0.03 * z, 0, 0.08 * z + 0.03 * x);
      blades.push(0.08 * x + 0.03 * z, 0, 0.08 * z - 0.03 * x);
      blades.push(0.22 * x, h, 0.22 * z);
    }
    this.geometry.setAttribute('position', new T.Float32BufferAttribute(blades, 3));
    this.geometry.computeVertexNormals();
    const twig = new T.Object3D();
    const shades = (lake ? [0x94adb2, 0xb1cedc, 0xd8e0df] : [0x405b41, 0x729051, 0xa49d5a, 0xa2b877]).map(
      (c) => new T.Color(c),
    );
    for (let ix = -5; ix < 5; ix++)
      for (let iz = -4; iz < 4; iz++) {
        const patch = new T.InstancedMesh(this.geometry, this.material, 350);
        patch.count = 0;
        const center = pt(32 * ix + 16, 32 * iz + 16);
        for (let i = 0; i < 350; i++) {
          const x = rand() * 32 - 16,
            z = rand() * 32 - 16;
          const p = pt(center.x + x, center.z + z);
          if (
            Math.abs(p.z) > 112 ||
            distance(p, origin) < 15 ||
            landmarks.some((q) => distance(p, q) < 4.3) ||
            (lake ? Math.abs(p.z + 15) < 8 : distance(p, places.ferry) < 14)
          )
            continue;
          twig.position.set(x, -0.13, z);
          twig.rotation.y = rand() * tau;
          twig.scale.setScalar(0.53 + rand() * 0.79);
          twig.updateMatrix();
          patch.setMatrixAt(patch.count, twig.matrix);
          patch.setColorAt(patch.count++, shades[Math.floor(rand() * shades.length)]);
        }
        land.still(patch, center);
      }
  }
  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
