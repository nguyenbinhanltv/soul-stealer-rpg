import * as T from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import type { AnimalRow } from '../../src/world/animals';
import { freshHero, type Hero } from '../../src/world/build';
import { crests, newFriends, projects } from '../../src/world/community';
import { features, unlock, type Feature } from '../../src/world/journey';
import { distance, marks, origin, places, trails, type Point } from '../../src/world/shore';
import { journal } from '../../src/world/story';
import type { Body } from '../../src/render/actors/body';
import { QUALITY, settingsFor } from '../../src/render/quality';
import { WorldCompanions } from '../../src/render/worldCompanions';
import { figureOf, folk, met } from '../../src/render/worldFolk';
import { handleOf, hook, lightsOf, wickAt, wickRow } from '../../src/render/worldWick';
import { labelScale, shadowsAt } from '../../src/render/worldQuality';
import { WorldTracks } from '../../src/render/worldTracks';
import { GuildWorks, guildWorks, worksAt } from '../../src/render/worldWorks';

afterEach(() => vi.unstubAllGlobals());
const hero = (off?: Feature) => {
  const h = freshHero('An');
  unlock(h, features.filter((f) => f !== off), 0);
  return h;
};
const member = (guild: object | undefined, off?: Feature) => {
  const h = hero(off);
  h.journey!.friends = Object.assign(newFriends(), guild && { guild: { id: 'g', rank: 0, since: 0, ...guild } });
  return h;
};
/** Metres to the nearest road of the area, along its middle. */
const toRoad = (p: Point, area: 'shore' | 'lake') =>
  Math.min(
    ...trails(area, false).flatMap((path) =>
      path.slice(1).map((b, i) => {
        const a = path[i],
          x = b.x - a.x,
          z = b.z - a.z;
        const t = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z)));
        return Math.hypot(p.x - a.x - x * t, p.z - a.z - z * t);
      }),
    ),
  );

it('shows as many guild works as are finished, to members only', () => {
  const done = (h?: Hero) => guildWorks(h).done;
  for (const stage of [0, 1, 2, 3]) expect(done(member({ stage }))).toBe(stage);
  // Kept by an older server, damaged, or from a later version.
  for (const [stage, shown] of [[undefined, 0], [null, 0], ['2', 0], [1.5, 0], [NaN, 0], [-1, 0], [9, 3]])
    expect(done(member({ stage })), String(stage)).toBe(shown);
  expect(done(undefined)).toBe(0);
  expect(done(freshHero('Mới'))).toBe(0);
  expect(done(member(undefined))).toBe(0);
  expect(done(member({ stage: 3 }, 'guild'))).toBe(0);
  const left = member({ stage: 3 });
  delete left.journey!.friends!.guild;
  expect(done(left)).toBe(0);
  crests.forEach((_, crest) => expect(guildWorks(member({ stage: 2, crest })).crest).toBe(crest));
  for (const crest of [undefined, -1, 'x']) expect(guildWorks(member({ stage: 2, crest })).crest).toBe(0);
  expect(guildWorks(member({ stage: 2, crest: 44 })).crest).toBe(crests.length - 1);
});
it('lights the lanterns first, then raises the flag, then sets the stele', () => {
  const pen = new Proxy({} as Record<string, unknown>, { get: (o, k: string) => o[k] ?? (() => {}) });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => pen }) });
  vi.stubGlobal('Path2D', class {});
  const lantern = new T.Group();
  for (const name of ['M_Leaf', 'M_Cloth'])
    lantern.add(new T.Mesh(new T.BoxGeometry(), new T.MeshStandardMaterial({ name })));
  const works = new GuildWorks(
    lantern,
    new T.MeshStandardMaterial(),
    (map) => new T.MeshStandardMaterial({ map }),
    new T.MeshBasicMaterial(),
    new T.SpriteMaterial(),
  );
  const parts = [works.lanterns, works.flag, works.stele];
  expect(parts.map((part) => part.name)).toEqual(projects);
  for (const stage of [0, 1, 2, 3, 0]) {
    works.update(member({ stage, crest: 1 }), true, 1, 0.4);
    expect(parts.map((part) => part.visible)).toEqual([stage > 0, stage > 1, stage > 2]);
  }
  works.update(member({ stage: 3 }, 'guild'), true, 1, 0);
  expect(parts.some((part) => part.visible)).toBe(false);
  // Everything that is seen of all three takes a handful of draws.
  let draws = 0;
  for (const part of parts) part.traverse((o) => (draws += Number(o instanceof T.Mesh || o instanceof T.Sprite)));
  expect(draws).toBeLessThanOrEqual(9);
  works.dispose();
});
it('brings each person of the story once their chapter is reached', () => {
  const names = (h: Hero | undefined, area: 'shore' | 'lake', warden?: object) =>
    met(h, area, warden as never).map((p) => p.name);
  const h = hero(),
    { choices } = h.journey!.story;
  expect(names(h, 'shore')).toEqual(['Bà Tầm']);
  expect(names(h, 'lake')).toEqual([]);
  choices.push(0, 0);
  expect(names(h, 'shore')).toEqual(['Bà Tầm', 'Thợ Lâm', 'Cô Vân']);
  expect(names(h, 'lake')).toEqual([]);
  choices.push(0);
  expect(names(h, 'lake')).toEqual(['Người giữ miếu']);
  choices.push(0, 0, 0);
  expect(names(h, 'shore')).toEqual(['Bà Tầm', 'Thợ Lâm', 'Cô Vân', 'Người tạc tượng']);
  // He leaves the ground to the fight, and comes back while Thạch Vệ rests.
  expect(names(h, 'shore', { count: 1, joined: true })).not.toContain('Người tạc tượng');
  expect(names(h, 'shore', { wait: 40 })).toContain('Người tạc tượng');
  for (const nobody of [undefined, freshHero('Mới'), hero('story')]) expect(names(nobody, 'shore')).toEqual([]);
  // Somebody waits at every stop of the journal.
  for (const { visitor, stop } of journal)
    expect(folk.some((p) => p.name === visitor && p.area === stop.area)).toBe(true);
});
it('stands people and works within reach of their place, off the roads and the stepping stones', () => {
  for (const p of folk) {
    expect(distance(p, marks(p.area)[journal[p.chapter].stop.id]), p.name).toBeLessThan(6);
    expect(toRoad(p, p.area), p.name).toBeGreaterThan(0.9);
    const size = new T.Box3().setFromBufferAttribute(figureOf(p.figure).getAttribute('position') as T.BufferAttribute);
    expect(size.max.y, p.name).toBeLessThan(1.8);
    expect(size.min.y, p.name).toBeGreaterThan(-0.12);
    expect(figureOf(p.figure).getAttribute('position').count / 3, p.name).toBeLessThan(2000);
  }
  for (const [name, at] of Object.entries(worksAt)) {
    expect(distance(at, origin), name).toBeLessThan(9);
    expect(toRoad(at, 'shore'), name).toBeGreaterThan(1);
    expect(Math.abs(at.x), name).toBeGreaterThan(1.6);
  }
});
it('stands both answers of the first chapter in the water, clear of the roads and of everything else there', () => {
  const spots = wickRow.map((z) => ({ x: wickAt.x, z: wickAt.z + z }));
  // The lights lead from the dock towards the bridge.
  const left = spots.map((at) => distance(at, places.bridge));
  expect(left).toEqual([...left].sort((a, b) => b - a));
  for (const at of spots) {
    expect(distance(at, origin)).toBeLessThan(11);
    expect(toRoad(at, 'shore')).toBeGreaterThan(1);
    expect(Math.abs(at.x)).toBeGreaterThan(1.6);
    for (const other of [...Object.values(worksAt), ...folk.filter((p) => p.area === 'shore')])
      expect(distance(at, other)).toBeGreaterThan(1.2);
  }
  const shape = (g: T.BufferGeometry) =>
    new T.Box3().setFromBufferAttribute(g.getAttribute('position') as T.BufferAttribute);
  const { stakes, flames } = lightsOf(),
    handle = handleOf();
  // Everything starts below the water, stays off the stepping stones and is no taller than a person can look over.
  for (const g of [stakes, handle]) {
    expect(shape(g).min.y).toBeLessThan(-0.2);
    expect(wickAt.x + shape(g).min.x).toBeGreaterThan(1.3);
    expect(shape(g).max.y).toBeLessThan(1.8);
    expect(g.getAttribute('position').count / 3).toBeLessThan(2000);
  }
  // The flames stand in their bowls, and the lamp hangs under the arch of the handle.
  expect(shape(flames).min.y).toBeGreaterThan(0.4);
  expect(shape(handle).max.y).toBeGreaterThan(hook[1] + 0.2);
  for (const g of [stakes, flames, handle]) g.dispose();
});
/** A rider without a skeleton: enough to see what is drawn around him. */
function rider(row: AnimalRow, shade?: T.Object3D) {
  const root = new T.Group(),
    animals = new WorldCompanions(root, shade),
    body = { model: new T.Object3D() } as unknown as Body,
    mesh = root.children[0] as T.InstancedMesh;
  let time = 0;
  const run = (seconds: number, speed = 0, now: AnimalRow | undefined = row) => {
    const hooves: number[] = [];
    for (let i = 0; i < seconds * 60; i++) {
      animals.reset(body);
      hooves.push(animals.draw(body, now, 1 / 60, (time += 1 / 60), speed / 60));
    }
    return hooves.filter(Boolean);
  };
  const box = () => {
    mesh.computeBoundingBox();
    return mesh.boundingBox!.clone();
  };
  return { run, mesh, box, leave: (seconds: number) => run(seconds, 0, ['u', null, null, 0, 0]), body };
}
it('lets the animal go with the rider instead of all at once', () => {
  const { run, leave, mesh, box, body } = rider(['u', 'horse', null, 0, 0]);
  run(1);
  const parts = mesh.count,
    whole = box().getSize(new T.Vector3()).length(),
    high = body.model.position.y;
  expect(high).toBeGreaterThan(0.5);
  leave(0.1);
  expect(mesh.count).toBe(parts);
  expect(mesh.visible).toBe(true);
  expect(box().getSize(new T.Vector3()).length()).toBeLessThan(whole);
  expect(body.model.position.y).toBeLessThan(high);
  leave(0.2);
  expect(mesh.visible).toBe(false);
});
it('stretches the soft shade of the rider along the animal and gives it back afterwards', () => {
  const shade = new T.Object3D();
  shade.rotation.x = -Math.PI / 2;
  shade.scale.set(2.6, 1.9, 1);
  const { run, leave, mesh, body } = rider(['u', 'horse', null, 0, 0], shade);
  body.model.rotation.y = 0.7;
  run(1);
  const { x, y } = shade.scale;
  expect(y).toBeGreaterThan(1.9 * 2);
  expect(y).toBeGreaterThan(x * 1.5);
  // Its long side lies along the way the animal faces.
  shade.updateMatrixWorld();
  const along = new T.Vector3(0, 1, 0).transformDirection(shade.matrixWorld);
  expect(Math.abs(along.dot(new T.Vector3(Math.sin(0.7), 0, Math.cos(0.7))))).toBeCloseTo(1);
  expect(mesh.castShadow).toBe(true);
  leave(0.5);
  expect(shade.scale.toArray()).toEqual([2.6, 1.9, 1]);
  expect(shade.rotation.z).toBe(0);
  // A pet alone leaves it as it is.
  const walker = shade.clone();
  rider(['u', null, 'fox', 3, 0], walker).run(1, 4);
  expect(walker.scale.toArray()).toEqual([2.6, 1.9, 1]);
});
it('teaches a mount of the first rank to wait, and one without a rank does not', () => {
  // How far its head sinks between the first second and the third.
  const sinks = (rank: number, speed = 0) => {
    const { run, box } = rider(['u', 'horse', null, rank, 0]);
    run(1, speed);
    const high = box().max.y;
    run(2, speed);
    return high - box().max.y;
  };
  expect(sinks(0)).toBeLessThan(0.15);
  expect(sinks(1)).toBeGreaterThan(0.2);
  expect(sinks(3)).toBeGreaterThan(0.2);
  expect(sinks(1, 8)).toBeLessThan(0.15);
});
it('leaves the prints of a deer on the way, longer in the snow', () => {
  const hooves = rider(['u', 'deer', null, 0, 0]).run(2, 8);
  expect(hooves.length).toBeGreaterThan(8);
  hooves.forEach((side, i) => i && expect(side).toBe(-hooves[i - 1]));
  expect(rider(['u', 'deer', null, 0, 0]).run(2)).toEqual([]);
  expect(rider(['u', 'horse', 'fox', 3, 0]).run(2, 8)).toEqual([]);
  const color = new T.Color(),
    scene = new T.Scene(),
    tracks = new WorldTracks(scene),
    mesh = scene.children[0];
  for (const [winter, left] of [[false, 1.5], [true, 3.2]] as const) {
    tracks.step(origin, 0, 1, winter, 10);
    tracks.draw(10 + left - 0.1);
    expect(mesh.visible).toBe(true);
    tracks.draw(10 + left + 0.1);
    expect(mesh.visible).toBe(false);
  }
  // Prints that were still dark when the rider crossed the lake do not come back with the next one.
  for (let i = 0; i < 4; i++) tracks.step(origin, 0, 1, true, 20);
  tracks.draw(20.1);
  tracks.clear();
  expect(mesh.visible).toBe(false);
  tracks.step(origin, 0, 1, true, 21);
  tracks.draw(21.1);
  const dark = Array.from({ length: 8 }, (_, i) => {
    (mesh as T.InstancedMesh).getColorAt(i, color);
    return color.r < 1;
  });
  expect(dark).toEqual([true, true, false, false, false, false, false, false]);
  tracks.dispose();
  expect(scene.children).toEqual([]);
});
it('casts shadows by level and pointer, however the screen is held, and keeps the labels readable', () => {
  const size = (level: 'low' | 'medium' | 'high', touch: boolean) => shadowsAt(settingsFor(level, 3), touch);
  expect([size('low', false), size('low', true)]).toEqual([0, 0]);
  expect([size('medium', false), size('medium', true)]).toEqual([QUALITY.medium.shadowSize, 0]);
  expect([size('high', false), size('high', true)]).toEqual([QUALITY.high.shadowSize, QUALITY.high.shadowSize]);
  expect(labelScale(3, 1.5)).toBe(1.5);
  expect(labelScale(3, 1.5 * 0.8)).toBeCloseTo(1.2);
  expect(labelScale(3, 1.5 * 0.6)).toBe(1);
  expect(labelScale(0.8, 0.6)).toBe(0.8);
});
