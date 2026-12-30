import * as T from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import { GuildWorks, guildWorks, worksAt } from '../../src/render/worldWorks';
import { freshHero } from '../../src/world/build';
import { dyes, lightPrices, newFriends } from '../../src/world/community';
import { memories } from '../../src/world/heritage';
import { features, unlock, type Feature } from '../../src/world/journey';
import { shown } from './spoken';

afterEach(() => vi.unstubAllGlobals());
const member = (guild: object, off?: Feature) => {
  const h = freshHero('An');
  unlock(h, features.filter((f) => f !== off), 0);
  h.journey!.friends = Object.assign(newFriends(), { guild: { id: 'g', rank: 0, since: 0, stage: 1, ...guild } });
  return h;
};
const lent = (...rows: [string, number][]) => rows.map(([name, k]) => ({ id: name, name, what: memories[k] }));
function works() {
  const pen = new Proxy({} as Record<string, unknown>, { get: (o, k: string) => o[k] ?? (() => {}) });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => pen }) });
  vi.stubGlobal('Path2D', class {});
  const lantern = new T.Group();
  for (const name of ['M_Leaf', 'M_Cloth'])
    lantern.add(new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial({ name })));
  return new GuildWorks(
    lantern,
    new T.MeshStandardMaterial(),
    (map) => new T.MeshStandardMaterial({ map }),
    new T.MeshBasicMaterial({ color: '#ffb35c' }),
    new T.SpriteMaterial({ color: '#ffb35c' }),
  );
}
it('hangs the lamps that were bought beside the first four, in the colour of the guild', () => {
  const w = works(),
    rows = w.lanterns.children.filter((o): o is T.InstancedMesh => o instanceof T.InstancedMesh);
  const lamps = () => new Set(rows.map((r) => r.count));
  const paper = () => (rows[0].material as T.MeshBasicMaterial).color.clone();
  w.update(member({}), true, 0, 0);
  expect([...lamps()]).toEqual([4]);
  const amber = paper();
  for (const n of lightPrices.map((_, i) => i + 1)) {
    w.update(member({ lights: n }), true, 0, 0);
    expect([...lamps()]).toEqual([4 + n]);
  }
  expect(paper()).toEqual(amber);
  const seen = dyes.map((_, dye) => {
    w.update(member({ dye }), true, 0, 0);
    return paper().getHexString();
  });
  expect(seen[0]).toBe(amber.getHexString());
  expect(new Set(seen).size).toBe(dyes.length);
  // No lamp before there is a house for them, and nothing odd out of an old or later book.
  expect(guildWorks(member({ stage: 0, lights: 3 })).lights).toBe(0);
  expect(guildWorks(member({ lights: 40, dye: 40 }))).toMatchObject({ lights: 4, shade: dyes.length - 1 });
  expect(guildWorks(member({ lights: 'x', dye: null }))).toMatchObject({ lights: 0, shade: 0 });
  w.dispose();
});
it('puts at most three lent copies on the shelf and names who lent one only from close by', () => {
  const w = works();
  w.update(member({}), true, 0, 0);
  expect(w.shelf.visible).toBe(false);
  expect(w.label(worksAt.lanterns)).toBeUndefined();
  const rows = lent(['Vân', 0], ['Lam', 5], ['Mộc', 6], ['Sơn', 2]);
  w.update(member({ shown: rows }), true, 0, 0);
  const copies = w.shelf.children.slice(1);
  expect(copies.map((c) => c.visible)).toEqual([true, true, true]);
  // The latest one stands in the middle.
  expect(shown(w.label({ x: worksAt.lanterns.x, z: worksAt.lanterns.z + 1 })?.said)).toBe('Nét trúc của Vân');
  expect(shown(w.label({ x: worksAt.lanterns.x + 0.9, z: worksAt.lanterns.z + 1 })?.said)).toBe('Huyền đăng của Mộc');
  expect(w.label({ x: worksAt.lanterns.x, z: worksAt.lanterns.z + 4 })).toBeUndefined();
  // Taken back, or gone with whoever lent them.
  w.update(member({ shown: rows.slice(1, 2) }), true, 0, 0);
  expect(copies.map((c) => c.visible)).toEqual([true, false, false]);
  expect(shown(w.label(worksAt.lanterns)?.said)).toBe('Hoa thuyền của Lam');
  w.update(member({ shown: rows }, 'home'), true, 0, 0);
  expect(w.shelf.visible).toBe(false);
  w.update(member({ shown: rows, stage: 0 }), true, 0, 0);
  expect(w.shelf.visible).toBe(false);
  // Something a later version knows.
  expect(guildWorks(member({ shown: [{ id: 'a', name: 'An', what: 'Chưa có' }] })).lent).toEqual([]);
  let draws = 0;
  w.shelf.traverse((o) => (draws += Number(o instanceof T.Mesh)));
  expect(draws).toBe(4);
  w.dispose();
});
it('has a small model for every keepsake, standing on the board', () => {
  const w = works();
  memories.forEach((title, k) => {
    w.update(member({ shown: lent(['An', k]) }), true, 0, 0);
    const { geometry } = w.shelf.children[1] as T.Mesh,
      box = new T.Box3().setFromBufferAttribute(geometry.getAttribute('position') as T.BufferAttribute);
    expect(box.min.y, title).toBeGreaterThan(-0.01);
    expect(box.max.y, title).toBeLessThan(0.48);
    expect(Math.max(-box.min.x, box.max.x), title).toBeLessThan(0.27);
    expect(geometry.getAttribute('position').count / 3, title).toBeLessThan(2500);
  });
  w.dispose();
});
