import { PlaneGeometry, Scene, ShaderMaterial } from 'three';
import { afterEach, expect, it } from 'vitest';
import { LiveBatch, RingBatch } from '../src/render/vfx/batch';
import { Pool, whose, type Timed } from '../src/render/vfx/pool';

type Item = Timed & { name: string };
const pool = () => new Pool<Item>(3, () => ({ born: 0, life: 1, name: '' }));
const take = (from: Pool<Item>, name: string, own: boolean, now: number, life = 1) => {
  whose.own = own;
  from.take(now, life).name = name;
};
const names = ({ items }: Pool<Item>) => items.map(({ name }) => name).sort().join('');
afterEach(() => {
  whose.own = true;
});

it('gives up what others did before anything of his', () => {
  const p = pool();
  // The one that ends last is somebody else's, and it is the one to go.
  take(p, 'a', true, 0, 1);
  take(p, 'b', false, 0, 9);
  take(p, 'c', true, 0, 2);
  take(p, 'd', true, 0.5, 1);
  expect(names(p)).toBe('acd');
  // Only his are left, so his own next one ends the one that is nearly over.
  take(p, 'e', true, 0.6, 1);
  expect(names(p)).toBe('cde');
});

it('never ends one of his for somebody else, and says nothing about it', () => {
  const p = pool();
  for (const name of 'abc') take(p, name, true, 0);
  take(p, 'x', false, 0.5);
  take(p, 'y', false, 0.5);
  expect(names(p)).toBe('abc');
  // Once his are over anybody may have the places.
  take(p, 'x', false, 1.5);
  expect(names(p)).toBe('bcx');
  // Among others the one closest to its end goes, as ever.
  take(p, 'y', false, 1.6);
  take(p, 'z', false, 1.7);
  take(p, 'w', false, 1.8);
  expect(names(p)).toBe('wyz');
});

const batch = { shape: new PlaneGeometry(), material: new ShaderMaterial(), layout: { aAny: 1 }, order: 0 };
it('leaves places in every picture for what is his own', () => {
  const live = new LiveBatch(new Scene(), { ...batch, name: 'sample', capacity: 6, kept: 4 });
  const next = (own: boolean) => {
    whose.own = own;
    return live.next() < live.data.length;
  };
  expect([false, false, false].map(next)).toEqual([true, true, false]);
  expect([true, true, true, true, true].map(next)).toEqual([true, true, true, true, false]);
  live.flush();
  expect(live.mesh.geometry.instanceCount).toBe(6);
  live.dispose();
});

it('lets the splinters of others wait for his to be gone', () => {
  const ring = new RingBatch(new Scene(), { ...batch, name: 'sample', capacity: 2 });
  const next = (own: boolean, death: number) => {
    whose.own = own;
    return ring.next(death);
  };
  ring.flush(0);
  expect([next(true, 5), next(false, 5), next(false, 5)]).toEqual([0, 1, ring.data.length]);
  expect(next(true, 6)).toBe(0);
  expect(next(false, 7)).toBe(1);
  ring.dispose();
});
