import { it, expect } from 'vitest';
import { iceSites } from '../src/render/world/iceLut';
import { RepeatWrapping, NearestFilter } from 'three';

it('keeps the origin site fixed and reads one site per cell', () => {
  const t = iceSites();
  expect(t.image.data!.byteLength).toBe(32768);
  const at = (64*128+64)*2;
  expect([...t.image.data!.slice(at,at+2)]).toEqual([0,0]);
  expect(t.wrapS).toBe(RepeatWrapping);
  expect(t.minFilter).toBe(NearestFilter);
  t.dispose();
});
