import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { LAYER_REFLECT } from '../../src/render/contracts';
import { Environment } from '../../src/render/environment';
import { mirroredSky, moonFor } from '../../src/render/shore/mirroredSky';
import type { PondContext } from '../../src/render/world/water';

/** A camera that looks north and down by so many degrees. */
function looking(down: number) {
  const camera = new PerspectiveCamera(38, 16 / 9, 0.5, 140),
    a = (down * Math.PI) / 180;
  camera.position.set(0, 12, 12);
  camera.lookAt(0, 12 - Math.sin(a), 12 - Math.cos(a));
  camera.updateMatrixWorld();
  return camera;
}
/** Where its image on level water is in the picture, from -1 to 1. */
function image(down: number) {
  const camera = looking(down),
    moon = moonFor(camera.getWorldDirection(new Vector3()), new Vector3()),
    there = camera.position.clone().add(new Vector3(moon.x, -moon.y, moon.z).multiplyScalar(40));
  return there.project(camera);
}

it('keeps the image of the moon in its place in the picture, close by and from high above', () => {
  const near = image(34),
    far = image(52);
  for (const { x, y } of [near, far]) {
    expect(x).toBeGreaterThan(-0.35);
    expect(x).toBeLessThan(-0.1);
    expect(y).toBeGreaterThan(0.55);
    expect(y).toBeLessThan(0.85);
  }
  expect(Math.abs(near.y - far.y)).toBeLessThan(0.08);
});

it('is there for the mirror alone, goes along with him, and takes its moon away with it', () => {
  const env = new Environment('spring'),
    scene = new Scene(),
    sky = mirroredSky({ env, scene, camera: looking(40) } as unknown as PondContext);
  expect(sky.dome.layers.mask).toBe(1 << LAYER_REFLECT);
  expect(env.uniforms.uDiscLight.value.w).toBeGreaterThan(0.9);
  sky.over({ x: 30, z: -12 }, 0.016);
  expect([sky.dome.position.x, sky.dome.position.z]).toEqual([30, -12]);
  sky.dispose();
  expect(scene.children).toHaveLength(0);
  expect(env.uniforms.uDiscLight.value.w).toBe(0);
});
