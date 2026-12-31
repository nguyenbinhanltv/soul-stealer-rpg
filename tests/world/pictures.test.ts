import { readFileSync } from 'node:fs';
import * as T from 'three';
import { afterEach, expect, it, vi } from 'vitest';
import type { AnimalRow } from '../../src/world/animals';
import { freshHero, type Hero } from '../../src/world/build';
import { crests, newFriends, projects } from '../../src/world/community';
import { SkillLead } from '../../src/world/hand';
import { features, unlock, type Feature } from '../../src/world/journey';
import { distance, marks, offset, origin, places, pt, trails, type Point } from '../../src/world/shore';
import type { Fighter } from '../../src/world/hits';
import { looks } from '../../src/world/looks';
import { pack, unpack, type Effect, type Frame, type Pose } from '../../src/world/protocol';
import { journal } from '../../src/world/story';
import { telegraph, threatened } from '../../src/world/telegraph';
import { decodeFrame, encodeFrame } from '../../src/world/wire';
import { Zone } from '../../src/world/zone';
import type { Body } from '../../src/render/actors/body';
import { QUALITY, settingsFor } from '../../src/render/quality';
import { WorldCompanions, type How } from '../../src/render/worldCompanions';
import { chimeHook, chimeOf, frameOf, Marks } from '../../src/render/worldFinery';
import { figureOf, folk, met } from '../../src/render/worldFolk';
import { handleOf, hook, lightsOf, wickAt, wickRow } from '../../src/render/worldWick';
import { chimeAt } from '../../src/render/shore';
import { WorldEffects } from '../../src/render/worldEffects';
import { labelScale, plainAnimal, shadowsAt } from '../../src/render/worldQuality';
import { InkStroke } from '../../src/render/worldStroke';
import { touches } from '../../src/render/worldSigns';
import { ORDER } from '../../src/render/vfx/shading';
import { WorldTracks } from '../../src/render/worldTracks';
import { GuildWorks, guildWorks, worksAt } from '../../src/render/worldWorks';
import { Interest } from '../../server/world/interest';
import { FIGURES } from '../figures';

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
  const people = (h: Hero | undefined, area: 'shore' | 'lake', warden?: object) =>
    met(h, area, warden as never).map((p) => p.figure);
  const h = hero(),
    { choices } = h.journey!.story;
  expect(people(h, 'shore')).toEqual(['tam']);
  expect(people(h, 'lake')).toEqual([]);
  choices.push(0, 0);
  expect(people(h, 'shore')).toEqual(['tam', 'lam', 'van']);
  expect(people(h, 'lake')).toEqual([]);
  choices.push(0);
  expect(people(h, 'lake')).toEqual(['keeper']);
  choices.push(0, 0, 0);
  expect(people(h, 'shore')).toEqual(['tam', 'lam', 'van', 'carver']);
  // He leaves the ground to the fight, and comes back while Thạch Vệ rests.
  expect(people(h, 'shore', { count: 1, joined: true })).not.toContain('carver');
  expect(people(h, 'shore', { wait: 40 })).toContain('carver');
  for (const nobody of [undefined, freshHero('Mới'), hero('story')]) expect(people(nobody, 'shore')).toEqual([]);
  // Somebody waits at every stop of the journal.
  const who = ['tam', 'lam', 'van', 'keeper', 'carver', 'tam'];
  journal.forEach(({ stop }, i) => expect(folk.some((p) => p.figure === who[i] && p.area === stop.area)).toBe(true));
});
it('stands people and works within reach of their place, off the roads and the stepping stones', () => {
  for (const p of folk) {
    expect(distance(p, marks(p.area)[journal[p.chapter].stop.id]), p.figure).toBeLessThan(6);
    expect(toRoad(p, p.area), p.figure).toBeGreaterThan(0.9);
    const size = new T.Box3().setFromBufferAttribute(figureOf(p.figure).getAttribute('position') as T.BufferAttribute);
    expect(size.max.y, p.figure).toBeLessThan(1.8);
    expect(size.min.y, p.figure).toBeGreaterThan(-0.12);
    expect(figureOf(p.figure).getAttribute('position').count / 3, p.figure).toBeLessThan(2000);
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
/** Standing upright, with the joints that riding moves. The left side of the body is +x. */
function skeleton() {
  const model = new T.Object3D(),
    joint = (parent: T.Object3D, name: string, x: number, y: number) => {
      const bone = new T.Object3D();
      bone.name = name;
      bone.position.set(x, y, 0);
      parent.add(bone);
      return bone;
    };
  const hips = joint(model, 'hips', 0, 0.95),
    spine = joint(hips, 'spine', 0, 0.1);
  joint(spine, 'neck', 0, 0.45);
  for (const [side, s] of [['_L', 1], ['_R', -1]] as const) {
    joint(joint(joint(hips, 'thigh' + side, s * 0.1, 0), 'shin' + side, 0, -0.45), 'foot' + side, 0, -0.42);
    joint(joint(joint(spine, 'upper_arm' + side, s * 0.2, 0.4), 'lower_arm' + side, 0, -0.28), 'hand' + side, 0, -0.26);
  }
  return model;
}
/** A rider, by default without a skeleton: enough to see what is drawn around him. */
function rider(row: AnimalRow, shade?: T.Object3D, how?: How, model = new T.Object3D()) {
  const root = new T.Group(),
    animals = new WorldCompanions(root, shade),
    body = { model } as unknown as Body,
    mesh = root.children[0] as T.InstancedMesh;
  let time = 0;
  const run = (seconds: number, speed = 0, now: AnimalRow | undefined = row) => {
    const hooves: number[] = [];
    for (let i = 0; i < seconds * 60; i++) {
      animals.reset(body);
      hooves.push(animals.draw(body, now, 1 / 60, (time += 1 / 60), speed / 60, how));
    }
    return hooves.filter(Boolean);
  };
  const box = () => {
    mesh.computeBoundingBox();
    return mesh.boundingBox!.clone();
  };
  const parts = () =>
    Array.from({ length: mesh.count }, (_, i) => {
      const m = new T.Matrix4(),
        at = new T.Vector3(),
        size = new T.Vector3(),
        tint = new T.Color();
      mesh.getMatrixAt(i, m);
      mesh.getColorAt(i, tint);
      m.decompose(at, new T.Quaternion(), size);
      return { at, size, tint: tint.getHex() };
    });
  const spot = (name: string) => model.getObjectByName(name)!.getWorldPosition(new T.Vector3());
  const leave = (seconds: number) => run(seconds, 0, ['u', null, null, 0, 0]);
  return { run, mesh, box, parts, spot, leave, body, animals };
}
const triangles = ({ count, geometry }: T.InstancedMesh) =>
  (count * (geometry.index ?? geometry.getAttribute('position')).count) / 3;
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
it('dyes the cloth at the second rank, the saddle and a tuft at the third, in two colours that differ', () => {
  const dark = [0x41313c, 0x241e27];
  // Nothing chosen, either answer of the third chapter, and the bought saddlery on top.
  for (const trim of [0, 1, 2, 4, 6]) {
    const [plain, waits, cloth, saddle] = [0, 1, 2, 3].map((rank) => {
      const { run, parts } = rider(['u', 'horse', null, rank, trim]);
      run(1);
      const all = parts(),
        // The widest of the parts that lie across his back, one over the other.
        across = all.filter(({ at }) => !at.x && at.y > 1.25 && at.y < 1.45 && at.z > -0.3 && at.z < 0);
      expect(across, 'rank ' + rank).toHaveLength(2);
      const tuft = all.some(({ at }) => !at.x && at.y > 1.9 && at.z > 1.1);
      return { cloth: across[0].tint, seat: across[1].tint, tuft, n: all.length };
    });
    const bought = trim & 4 ? 0xcf3824 : 0;
    expect([plain.cloth, plain.seat], 'trim ' + trim).toEqual([bought || dark[0], dark[1]]);
    expect(waits).toEqual(plain);
    expect(dark).not.toContain(cloth.cloth);
    expect(cloth.seat).toBe(dark[1]);
    expect(dark).not.toContain(saddle.seat);
    expect(saddle.seat).not.toBe(saddle.cloth);
    expect(saddle.cloth).toBe(cloth.cloth);
    expect([plain.tuft, cloth.tuft, saddle.tuft]).toEqual([false, false, true]);
  }
});
it('gets on by stepping up from the left and swinging the right leg over, and off the same way in less time', () => {
  const row: AnimalRow = ['u', 'horse', null, 0, 0],
    { run, leave, body, spot, box, mesh, animals } = rider(row, undefined, undefined, skeleton());
  // His soul light stays off as long as an animal of his own stands before him.
  expect(animals.mounted).toBe(false);
  const frame = 1 / 60,
    stand = spot('foot_R');
  const heights: number[] = [],
    leg = { L: -Infinity, R: -Infinity };
  let beside = 0;
  for (let i = 0; i < 36; i++) {
    run(frame);
    expect(animals.mounted).toBe(true);
    heights.push(body.model.position.y);
    beside = Math.min(beside, box().getCenter(new T.Vector3()).x);
    for (const s of ['L', 'R'] as const) leg[s] = Math.max(leg[s], spot('foot_' + s).y - spot('hips').y);
  }
  run(0.5);
  const seat = body.model.position.y;
  expect(seat).toBeGreaterThan(0.5);
  // Under half a second in all.
  const settled = heights.findLastIndex((y) => Math.abs(y - seat) > 0.02) / 60;
  expect(settled).toBeGreaterThan(0.3);
  expect(settled).toBeLessThan(0.5);
  // He bends his knees first, and sinks a little into the saddle at the end.
  expect(Math.min(...heights)).toBeLessThan(-0.05);
  expect(Math.max(...heights)).toBeGreaterThan(seat + 0.02);
  expect(beside).toBeLessThan(-0.3);
  // The right foot passes high enough for the back of the animal, and the left one never leaves its side.
  expect(leg.R).toBeGreaterThan(-0.4);
  expect(leg.L).toBeLessThan(-0.6);
  expect(spot('foot_L').x).toBeGreaterThan(0.25);
  expect(spot('foot_R').x).toBeLessThan(-0.25);
  // The hands are free before he is down.
  const reins = spot('hand_R').z;
  expect(reins).toBeGreaterThan(0.25);
  leave(0.1);
  expect([mesh.visible, animals.mounted]).toEqual([true, true]);
  expect(spot('hand_R').z).toBeLessThan(reins * 0.35);
  leave(0.2);
  expect([mesh.visible, animals.mounted]).toEqual([false, false]);
  leave(frame);
  expect(body.model.position.y).toBe(0);
  expect(spot('foot_R').distanceTo(stand)).toBeLessThan(1e-6);
});
it('takes as long to get on as planned, and shows whoever arrives on an animal in the saddle at once', () => {
  const { run, body } = rider(['u', 'deer', null, 0, 0]);
  run(0.35);
  const early = body.model.position.y;
  run(0.65);
  expect(early).not.toBeCloseTo(body.model.position.y, 2);
  const guest = rider(['u', 'deer', null, 0, 0]);
  guest.animals.settle();
  guest.run(1 / 60);
  expect(guest.body.model.position.y).toBeGreaterThan(0.5);
});
it('draws a plain animal far away, with a quarter of the triangles and no shadow of its own', () => {
  for (const mount of ['horse', 'deer', null] as const) {
    const row: AnimalRow = ['u', mount, 'fox', mount ? 3 : 0, 6],
      whole = rider(row, undefined, { look: looks.seat }),
      plain = rider(row, undefined, { look: looks.seat, far: true });
    whole.run(1);
    plain.run(1);
    // Room for every part there can be.
    expect(whole.mesh.count).toBeLessThanOrEqual(whole.mesh.instanceMatrix.count);
    expect(plain.mesh.count).toBeLessThan(whole.mesh.count);
    expect(triangles(plain.mesh)).toBeLessThanOrEqual(triangles(whole.mesh) / 4);
    expect([whole.mesh.castShadow, plain.mesh.castShadow]).toEqual([true, false]);
    // From a distance it still has the same outline.
    const [a, b] = [whole, plain].map(({ box }) => box().getSize(new T.Vector3()));
    expect(a.distanceTo(b)).toBeLessThan(0.25);
  }
  expect([5, 11, 14].map((away) => plainAnimal(away, false, false))).toEqual([false, false, true]);
  expect([5, 11, 14].map((away) => plainAnimal(away, false, true))).toEqual([false, true, true]);
  // On the line it stays as it is.
  expect([plainAnimal(12, true, false), plainAnimal(12, false, false)]).toEqual([true, false]);
});
it('goes on drawing whoever had an animal when the last one in sight is gone', async () => {
  const { WorldView } = await import('../../src/render/worldView');
  const owner = (mount?: 'horse', pet?: 'fox') => {
    const h = hero(),
      stable = h.journey!.stable!;
    if (mount) stable.owned.push((stable.mount = mount));
    if (pet) stable.owned.push((stable.pet = pet));
    return h;
  };
  const cases: [string, Hero, Hero, (me: Fighter, friend: Fighter) => void][] = [
    ['dead', owner('horse', 'fox'), owner(), (me) => (me.hp = 0)],
    ['on foot without a pet', owner('horse'), owner(), (me) => (me.mounted = false)],
    ['the friend walked off', owner(), owner('horse', 'fox'), (_, friend) => (friend.x += 30)],
  ];
  for (const [name, mine, other, leave] of cases) {
    const z = new Zone('shore', name),
      me = z.join('me', mine, origin),
      friend = z.join('friend', other, offset(origin, 0, 5)),
      link = { me: 'me', frame: undefined as Frame | undefined },
      interest = new Interest(),
      avatars = [me, friend].map(({ id }) => {
        const model = new T.Object3D(),
          actor = { body: { model, part: () => model }, pose() {}, outline() {} };
        return { id, root: new T.Group(), shadow: new T.Mesh(), actor, fresh: true, companions: undefined };
      });
    z.mobs.clear();
    me.mounted = !!mine.journey!.stable!.mount;
    friend.mounted = !!other.journey!.stable!.mount;
    const view = Object.assign(Object.create(WorldView.prototype), {
      ...{ predicted: origin, stamp: 0, foes: [], motion: { riding: () => true, facing: () => 0, goes() {} }, skills: new SkillLead(), threats: { covers: () => false } },
      ...{ governor: { given: 0, scale: 1 }, context: { quality: { level: 'high' } }, effects: { hoof() {} } },
    });
    const draw = () => {
      link.frame = decodeFrame(encodeFrame(interest.frame(z, me, 1)) as Uint8Array);
      for (const [i, v] of avatars.entries()) view.play(v, [me, friend][i], 1 / 60, !i, link, 0, { x: 0, z: 0 });
    };
    draw();
    const seen = avatars.find((v) => v.companions)!;
    expect(seen, name).toBeDefined();
    leave(me, friend);
    for (let i = 0; i < 60; i++) expect(draw, name).not.toThrow();
    expect(link.frame!.animals, name).toBeUndefined();
    expect(seen.root.children.some((o) => o.visible), name).toBe(false);
  }
});
it('sews the seat on both flanks for whoever set it up', () => {
  const [without, sewn] = [0, looks.seat].map((look) => {
    const { run, parts } = rider(['u', 'horse', null, 2, 1], undefined, { look });
    run(1);
    return parts();
  });
  const added = sewn.length - without.length;
  expect(added).toBe(18);
  for (const side of [1, -1])
    expect(sewn.filter(({ at, size }) => side * at.x > 0.33 && size.x < 0.0161).length).toBe(added / 2);
});
it('lets a warning be read through the animals in it', () => {
  const how: How = { warned: false },
    { run, mesh } = rider(['u', 'horse', 'fox', 0, 0], undefined, how),
    material = () => mesh.material as T.Material;
  // Both kinds are drawn before there is any fight, so neither has to be compiled in one.
  run(1 / 60);
  const ghost = material();
  expect([ghost.transparent, ghost.opacity]).toEqual([true, 1]);
  run(1);
  const solid = material();
  // Among the solid things, or the swordsman behind it could not be seen through it.
  expect([solid.transparent, mesh.renderOrder]).toEqual([false, 0]);
  how.warned = true;
  run(0.2);
  expect(material()).toBe(ghost);
  expect(ghost.opacity).toBeLessThan(0.4);
  // Drawn after the warning, or its own depth would cut a hole into it.
  expect(mesh.renderOrder).toBeGreaterThan(ORDER.telegraph);
  how.warned = false;
  run(2);
  expect([material(), mesh.renderOrder]).toEqual([solid, 0]);
});
it('finds a warning wherever it would strike, and a little way round it', () => {
  const foe = { id: 'm1', x: 3, z: -2, face: 0.8, radius: 4, warn: 9 };
  for (const kind of ['husk', 'warden', 'gate'] as const) {
    const unit = { ...foe, kind } as Pose;
    let hits = 0;
    for (let x = -12; x <= 12; x += 0.5)
      for (let z = -12; z <= 12; z += 0.5) {
        const p = { x, z },
          mark = telegraph(unit, p, 9, true)!;
        if (!threatened(unit, p, true)) continue;
        hits++;
        expect(touches(mark, p, 0.01), kind + ' ' + x + ' ' + z).toBe(true);
      }
    expect(hits).toBeGreaterThan(20);
    const mark = telegraph(unit, foe, 9, true)!;
    expect(touches(mark, { x: 3, z: -25 }, 1)).toBe(false);
    expect(touches(mark, { x: 3, z: -2.9 }, 1)).toBe(true);
  }
});
it('marks the swords of those who earned it, in one draw for all of them', () => {
  const scene = new T.Scene(),
    marks = new Marks(scene),
    hand = new T.Object3D(),
    sheath = new T.Object3D();
  expect(scene.children).toEqual([marks.mesh]);
  const count = (look: number, twig = false) => {
    marks.begin();
    marks.add(hand, sheath, look, twig);
    marks.flush();
    expect(marks.mesh.visible).toBe(marks.mesh.count > 0);
    return marks.mesh.count;
  };
  expect(count(0)).toBe(0);
  expect(count(looks.seat)).toBe(0);
  const { mold, etch, kiln, bell, kilnHard, bellHard } = looks,
    each = [mold, etch, etch * 2, kiln, bell, kilnHard, bellHard].map((v) => count(v));
  expect(each.every((n) => n > 0)).toBe(true);
  expect(count(0, true)).toBe(9);
  // Never more than there is room for, whoever stands at the dock.
  marks.begin();
  for (let i = 0; i < 40; i++) marks.add(hand, sheath, 255 - looks.etch, true);
  marks.flush();
  expect(marks.mesh.count).toBeLessThanOrEqual(marks.mesh.instanceMatrix.count);
  expect(triangles(marks.mesh)).toBeLessThan(13000);
  // They follow the weapon.
  hand.position.set(5, 1, 7);
  count(looks.mold);
  const at = new T.Vector3().setFromMatrixPosition(new T.Matrix4().fromArray(marks.mesh.instanceMatrix.array));
  expect(at.distanceTo(hand.position)).toBeLessThan(0.3);
  marks.dispose();
  expect(scene.children).toEqual([]);
});
it('draws the stroke of ink beneath every warning, thin and short, and not at all where one lies', () => {
  const scene = new T.Scene(),
    ink = new InkStroke(scene),
    eye = new T.Vector3(0, 12, 14);
  ink.draw(1, eye, false);
  expect(ink.mesh.visible).toBe(false);
  ink.cut({ x: 0, z: 0 }, 0, 1);
  ink.draw(1.1, eye, false);
  expect(ink.mesh.visible).toBe(true);
  expect(ink.mesh.renderOrder).toBeLessThan(ORDER.telegraph);
  const size = new T.Box3().setFromBufferAttribute(ink.mesh.geometry.getAttribute('position') as T.BufferAttribute);
  expect(size.min.y).toBeGreaterThan(0.1);
  expect(size.max.z).toBeLessThan(2.8);
  // A warning ends it for good.
  ink.draw(1.2, eye, true);
  expect(ink.mesh.visible).toBe(false);
  ink.draw(1.21, eye, false);
  expect(ink.mesh.visible).toBe(false);
  ink.cut({ x: 0, z: 0 }, 0, 2);
  ink.draw(2.5, eye, false);
  expect(ink.mesh.visible).toBe(false);
  ink.dispose();
  expect(scene.children).toEqual([]);
});
it('lets the ink follow the blade, longer with a thrust and level all around with a sweep', () => {
  const scene = new T.Scene(),
    ink = new InkStroke(scene),
    eye = new T.Vector3(0, 12, 14);
  const size = (...how: [reach?: number, whole?: boolean]) => {
    ink.cut({ x: 0, z: 0 }, 0, 1, ...how);
    ink.draw(1.1, eye, false);
    return new T.Box3().setFromBufferAttribute(ink.mesh.geometry.getAttribute('position') as T.BufferAttribute);
  };
  const plain = size(),
    long = size(3.6),
    round = size(2.6, true);
  expect(long.max.z).toBeGreaterThan(plain.max.z + 0.7);
  expect(round.max.y - round.min.y).toBeLessThan(0.4);
  expect([round.min.x, round.min.z, -round.max.x, -round.max.z].every((edge) => edge < -2)).toBe(true);
  // The next plain one is as it was.
  expect(size()).toEqual(plain);
  ink.dispose();
});
it('leaves ink after the last cut of a sword only, never after a fist or a brush', () => {
  const cuts: unknown[][] = [],
    struck: Effect[] = [],
    strike = { strike: (e: Effect) => struck.push(e) },
    thing = () => ({ at: new T.Vector3(), to: new T.Vector3(), tint: new T.Color(), power: 1 }),
    effects = Object.assign(Object.create(WorldEffects.prototype), {
      ...{ pure: true, light: { flash: 1 }, fists: strike, seals: strike, ink: { hit() {} } },
      kit: { now: 1, arcs: { add: thing }, lights: { add: thing }, marks: { add: thing }, sparks: { burst() {} } },
      stroke: { cut: (...how: unknown[]) => cuts.push(how) },
    }) as WorldEffects;
  const third: Effect = { type: 'swing', x: 0, z: 0, amount: 3, to: { x: 0, z: 2.8 } },
    swing = (more: Partial<Effect> = {}): Effect => ({ ...third, ...more });
  const here = { x: 0, z: 0 };
  effects.receive([swing({ by: 'fist' }), swing({ by: 'seal' }), swing({ amount: 2 }), swing({ remote: true })], here);
  expect([cuts.length, struck.length]).toEqual([0, 2]);
  effects.receive([swing(), swing({ form: 'wide' }), swing({ form: 'narrow', to: { x: 0, z: 3.8 } })], here);
  expect(cuts.map(([, , , reach, whole]) => [+(reach as number).toFixed(2), whole])).toEqual([
    [2.6, false],
    [2.6, true],
    [3.53, false],
  ]);
});
it('marks only a sword that is there, and flies the two swords of a swordsman alone', async () => {
  const { WorldView } = await import('../../src/render/worldView');
  const h = hero(),
    marks = { begin() {}, flush() {}, add: vi.fn() },
    part = (name: string) => name;
  const avatar = (id: string, model: string, look?: number) => ({
    actor: { model, body: { part } },
    target: { id, ...origin, look },
  });
  const view = Object.assign(Object.create(WorldView.prototype), {
    marks,
    actors: new Map(
      [
        avatar('me', 'sword-f', 2),
        avatar('fist', 'fist-m', 255),
        avatar('seal', 'transu', 255),
        avatar('new', 'ronin'),
      ].map((a) => [a.target.id, a]),
    ),
  });
  view.sign({ me: 'me', hero: h }, origin);
  expect(marks.add.mock.calls).toEqual([['socket_hand_R', 'socket_sheath', 2, false]]);
  const plain = { id: 'u', kind: 'ronin', x: 0, z: 0, face: 0 } as Pose,
    pose = (calling?: Pose['calling'], look = 0) =>
      unpack(JSON.parse(JSON.stringify(pack({ ...plain, calling }, look))));
  const { pair } = h.presets[h.active],
    lent = { scene: { pair: ['pierce', 'crush'] } };
  // The server leaves out the calling of a swordsman, unless something he shows stands behind it.
  for (const self of [pose(), pose('sword'), pose('sword', 2)]) {
    expect(view.swords(h, {}, self)).toEqual(pair);
    expect(view.swords(h, { practice: {} }, self)).toEqual(['slash', 'crush']);
    expect(view.swords(h, { practice: lent }, self)).toEqual(lent.scene.pair);
    expect(view.swords(h, { duel: { blade: 'pierce' } }, self)).toEqual(['pierce']);
  }
  for (const calling of ['fist', 'seal'] as const)
    for (const frame of [{}, { practice: {} }, { practice: lent }, { duel: { blade: 'pierce' } }])
      expect(view.swords(h, frame, pose(calling)), calling).toEqual([]);
});
it('finds on every figure the joints that riding moves', () => {
  const joints = new Set<string>();
  skeleton().traverse((o) => o.name && joints.add(o.name));
  for (const name of ['ronin', 'vophu', 'transu', ...FIGURES]) {
    const file = readFileSync('public/assets/' + name + '.glb'),
      { nodes } = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12))) as { nodes: { name: string }[] },
      names = nodes.map((n) => n.name);
    for (const joint of joints) expect(names, name).toContain(joint);
  }
});
it('sets the chime clear of everything on the dock, and leaves the lamp in its frame open', () => {
  const others = [pt(4, 73), pt(4, 83), pt(2.8, 75.65), pt(-3.1, 75.65), wickAt, ...Object.values(worksAt), ...folk];
  for (const p of others) expect(distance(chimeAt, p)).toBeGreaterThan(1);
  expect(distance(chimeAt, origin)).toBeLessThan(8);
  const { pole, bell } = chimeOf(),
    frame = frameOf(),
    size = (g: T.BufferGeometry) => (g.computeBoundingBox(), g.boundingBox!);
  // It hangs from the arm and stays clear of the ground, also when it sways.
  expect(size(pole).max.y).toBeGreaterThan(chimeHook[1]);
  expect(chimeHook[1] + size(bell).min.y).toBeGreaterThan(0.8);
  expect(size(frame).max.x).toBeLessThan(0.75);
  for (const g of [pole, bell, frame]) {
    expect(g.getAttribute('position').count / 3).toBeLessThan(4200);
    g.dispose();
  }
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
