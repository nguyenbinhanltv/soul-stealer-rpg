import { PerspectiveCamera, PlaneGeometry, Scene, type ShaderMaterial } from 'three';
import { expect, it } from 'vitest';
import { Environment } from '../src/render/environment';
import { createPond } from '../src/render/world/water';

const pond = (tower: boolean) => {
  const ctx = {
    env: new Environment('winter'), scene: new Scene(), camera: new PerspectiveCamera(), renderer: {}, meter: {}, quality: { level: 'high', reflection: 0 },
    assets: { parts: () => [{ geometry: new PlaneGeometry() }] }, selectReflection: () => {},
  } as unknown as Parameters<typeof createPond>[0];
  return createPond(ctx, tower ? ({ anchors: {}, giant: null } as never) : undefined).water.material as ShaderMaterial;
};

it('makes ink of the pool of the Tower, and of no other water', () => {
  const tower = pond(true);
  expect(tower.defines).toHaveProperty('INKPOOL');
  expect(tower.uniforms.uInk.value).toBe(1);
  // The rivers of the open world and the moat of the arena have their own look.
  expect(pond(false).defines).not.toHaveProperty('INKPOOL');
});

it('leaves the water of the workshops, the sheet of the flood and the lips of broken ice as they are', () => {
  const ink = pond(true).fragmentShader.split('#ifdef INKPOOL')[1].split('#endif')[0];
  expect(ink).toMatch(/inked = uInk \* .*\(1\.0 - drowned\).*uWorkshopWater\.a/);
  expect(ink).toMatch(/cap = .*winter \* min\(lip, 1\.0\)/);
});
