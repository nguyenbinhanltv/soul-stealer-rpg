import { PlaneGeometry, Scene, ShaderMaterial } from 'three';
import { expect, it } from 'vitest';
import { RingBatch } from '../src/render/vfx/batch';

it('draws only the written prefix until wrap and preserves delayed particles until expiry', () => {
  const ring = new RingBatch(new Scene(), {
    name: 'sample', shape: new PlaneGeometry(), material: new ShaderMaterial(), layout: { aBirth: 1 }, capacity: 3, order: 0,
  });
  ring.flush(0);
  expect(ring.next(4)).toBe(0);
  ring.flush(1);
  expect(ring.mesh.geometry.instanceCount).toBe(1);
  expect(ring.next(2)).toBe(1);
  ring.flush(3);
  expect(ring.mesh.geometry.instanceCount).toBe(2);
  expect(ring.next(5)).toBe(2);
  expect(ring.next(7)).toBe(0);
  ring.touch();
  ring.flush(6);
  expect(ring.mesh.geometry.instanceCount).toBe(3);
  ring.flush(7);
  expect(ring.mesh.visible).toBe(false);
  expect(ring.next(9)).toBe(0);
  ring.flush(8);
  expect(ring.mesh.geometry.instanceCount).toBe(1);
  ring.dispose();
});
