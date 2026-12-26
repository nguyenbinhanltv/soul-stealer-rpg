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

it('packs sparse effects in draw order while retaining their source seeds', () => {
  const batch = new RingBatch(new Scene(), {name:'packed', shape:new PlaneGeometry(), material:new ShaderMaterial(), layout:{ birth:1, aSlot:1 },capacity:100,order:0});
  for (let i=0;i<100;i++) batch.data[batch.next(i % 2 ? 5 : 1)] = i;
  batch.flush(2);
  expect(batch.mesh.geometry.instanceCount).toBe(50);
  expect(batch.mesh.geometry.getAttribute('aSlot').getX(3)).toBe(7);
  batch.flush(5);
  expect(batch.mesh.visible).toBe(false);
  batch.dispose();
});
