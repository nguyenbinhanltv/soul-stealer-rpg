import { expect, it } from 'vitest';
import { freshHero, type Hero } from '../../src/world/build';
import { features, unlock, journeyCommand, applyField } from '../../src/world/journey';
import { journal, ending, storyPin, storyLoot, type PointOfInterest } from '../../src/world/story';
import { marks, places, distance, move, origin, lakePlaces } from '../../src/world/shore';
import { routeTo, startWalk, steer, type Terrain } from '../../src/world/navigation';
import { initial } from '../../server/world/store';
import { Region } from '../../server/world/region';
const hero = () => {
  const h = freshHero('Như');
  unlock(h, [...features], 0);
  return h;
};
const speak = (h: Hero, t: PointOfInterest, arg: string) =>
  journeyCommand(h, { ...marks(t.area)[t.id], area: t.area }, 'story:' + arg, 0);
it('keeps personal choices in all twelve combinations and never pays for replay', () => {
  const outcomes = new Set<string>();
  for (const a of [0, 1])
    for (const oath of ['boat', 'bell', 'later'])
      for (const b of [0, 1]) {
        const h = hero(),
          s = h.journey!.story;
        const run = (i: number, arg: string) => speak(h, journal[i].stop, arg);
        expect(() => run(0, 'choose:0:1')).toThrow();
        expect(() => run(0, 'pin:side0')).toThrow();
        h.quests.push('shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake', 'warden', 'kiln', 'palace');
        h.rootKnown = true;
        h.owned.push('link');
        run(0, 'pin:story');
        for (let i = 0; i < 6; i++) {
          const act = 'choose:' + i + ':' + (i === 0 ? a : i === 5 ? b : 0);
          expect(() => run((i + 2) % 6, act)).toThrow();
          if (i === 3) {
            expect(() => run(3, act)).toThrow();
            run(3, 'oath:' + oath);
            expect(() => run(3, 'oath:later')).toThrow();
          }
          expect(storyPin(h)).toBe(journal[i].stop);
          run(i, act);
          expect(() => run(i, act)).toThrow();
          const turn = () => speak(h, journal[i].side, 'side:' + i);
          turn();
          expect(turn).toThrow();
        }
        expect(s.pinned).toBe('');
        expect(s.marks).toBe(6);
        expect(s.lamp).toBe(1 + a * 2 + b);
        outcomes.add(ending(s));
        expect(h.xp).toBe(0);
      }
  expect(outcomes.size).toBe(12);
});
it('accepts real work once per turn and never spends story flags when disabled', () => {
  const h = hero(),
    s = h.journey!.story;
  const run = (cmd: string) => speak(h, journal[0].stop, cmd);
  run('pin:story');
  expect(storyPin(h)?.id).toBe('shrine');
  h.quests.push('shrine');
  expect(storyPin(h)?.id).toBe('camp5');
  for (let i = 0; i < 2; i++) applyField(h, { id: 'a', kind: 'cut', source: String(i) });
  for (let i = 0; i < 3; i++) storyLoot(h, { kind: 'mob', source: String(i), camp: 5 });
  run('choose:0:0');
  run('work:0:0');
  expect(() => run('work:0:0')).toThrow();
  expect(s.marks).toBe(1);
  expect(s.records[0]).toBe(1);
  unlock(h, ['realm'], 0);
  expect(() => run('pin:off')).toThrow();
  unlock(h, [...features], 0);
  expect(s.pinned).toBe('story');
});
it('reaches every shore pin and crosses both seasonal passes with actual collision rules', () => {
  for (const terrain of [
    { area: 'shore', winter: false, iceOpen: false },
    { area: 'lake', winter: false, iceOpen: false },
    { area: 'lake', winter: true, iceOpen: true },
  ] as Terrain[]) {
    for (const [id, p] of Object.entries(marks(terrain.area))) {
      if (id === (terrain.winter ? 'crossing' : 'ice')) continue;
      const pos = { ...origin };
      const walk = startWalk(pos, id, terrain, 0)!;
      expect(walk, id).toBeTruthy();
      for (let tick = 0; tick < 2000; tick++) {
        const d = steer(pos, walk, terrain, tick);
        if (typeof d === 'string') break;
        move(pos, d.x, d.z, 0.15, terrain.area, terrain.winter, terrain.iceOpen);
      }
      expect(distance(pos, p), id).toBeLessThan(0.5);
    }
  }
  const t: Terrain = { area: 'lake', winter: true, iceOpen: true };
  const walk = startWalk(origin, 'shrine', t, 0)!;
  t.iceOpen = false;
  expect(steer(origin, walk, t, 3)).toContain('khép');
  expect(routeTo(lakePlaces.shrine, 'dock', t)).toEqual([]);
  expect(routeTo(origin, '__proto__', t)).toEqual([]);
});
it('steers on server ticks, cancels on manual input, a stale client, combat, or disconnect', () => {
  const region = new Region({ area: 'shore', limit: 2, saved: null }, () => {});
  const h = hero();
  region.handle({ op: 'join', seats: [{ id: 'a', hero: h, receipt: '', place: initial(), epoch: '1', connected: true }] });
  const p = region.zone.people.get('a')!;
  const walk = () =>
    region.handle({
      op: 'action',
      id: 'a',
      request: { op: 'action', epoch: '1', arg: 'walk:forge', id: 'walk', seq: 1, version: 0 },
    });
  walk();
  region.step();
  expect(distance(p, origin)).toBeGreaterThan(0);
  expect(distance(p, places.forge)).toBeGreaterThan(5);
  region.handle({ op: 'input', id: 'a', seq: 2, data: { x: 1, z: 0, keys: 0 } });
  expect(p.walk).toBeUndefined();
  walk();
  for (let i = 0; i < 80; i++) region.step();
  expect(p.walk).toBeUndefined();
  walk();
  p.combat = region.zone.t + 10;
  region.step();
  expect(p.walk).toBeUndefined();
  p.combat = 0;
  walk();
  expect(p.walk).toBeTruthy();
  region.handle({ op: 'presence', id: 'a', epoch: '1', connected: false });
  expect(p.walk).toBeUndefined();
});
