import { Scene, ShaderMaterial, type InstancedBufferGeometry, type Mesh } from 'three';
import { expect, it, vi } from 'vitest';
import { Gouges } from '../src/render/arena/gouges';
import { Marks } from '../src/render/vfx/marks';
import type { PondContext } from '../src/render/world/water';
import type { WorldKit } from '../src/render/worldKit';
import { ringCenter } from '../src/world/versus';

/** A floor with nobody on it, and how many scars are in it. */
function floor() {
  const scene = new Scene(),
    ctx = { scene } as unknown as PondContext,
    kit = { now: 10, uniforms: { uNoise: { value: null } }, brush: { uniform: { value: null }, places: { vein: [0, 0, 1, 1] }, tall: 1 }, marks: new Marks(ctx, {}), dangers: new Marks(ctx, {}) } as unknown as WorldKit,
    gouges = new Gouges(ctx, kit),
    mesh = scene.children.at(-1) as Mesh<InstancedBufferGeometry, ShaderMaterial>;
  // The first picture of every effect has one blank instance.
  gouges.draw(kit.now);
  const many = (now = kit.now) => (gouges.draw(now), mesh.visible ? mesh.geometry.instanceCount : 0);
  return { gouges, kit, mesh, many, scene };
}

it('keeps the line of a third cut, and broken stone wherever the ground breaks', () => {
  const { gouges, kit, many } = floor();
  expect(many()).toBe(0);
  gouges.cut({ x: ringCenter.x, z: ringCenter.z }, 0.4, 3, 0.1, false);
  expect(many()).toBe(1);
  kit.marks.add('crack', 10, 1, ringCenter.x + 3, ringCenter.z, 3);
  kit.dangers.add('crack', 10, 1, ringCenter.x - 3, ringCenter.z, 3);
  expect(many()).toBe(3);
});

it('leaves no second one in the same place, and none of a small crack or of a ring', () => {
  const { kit, many } = floor();
  for (const radius of [3, 2.9, 2.5]) kit.marks.add('crack', 10, 1, ringCenter.x, ringCenter.z, radius);
  kit.marks.add('crack', 10, 1, ringCenter.x + 4, ringCenter.z, 0.9);
  kit.marks.add('ring', 10, 1, ringCenter.x + 4, ringCenter.z, 3);
  expect(many()).toBe(1);
});

it('lets them wear away, and lets go of everything in the end', () => {
  const { gouges, kit, mesh, many, scene } = floor();
  kit.marks.add('crack', 10, 1, ringCenter.x, ringCenter.z, 3);
  expect(many()).toBe(1);
  expect(many(30)).toBe(0);
  const freed = vi.spyOn(mesh.geometry, 'dispose'),
    shader = vi.spyOn(mesh.material, 'dispose');
  gouges.dispose();
  expect(freed).toHaveBeenCalledOnce();
  expect(shader).toHaveBeenCalledOnce();
  expect(scene.children).not.toContain(mesh);
  expect(kit.marks.breaks).toBeUndefined();
});
