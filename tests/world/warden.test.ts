import { expect, it } from 'vitest';
import { Region, type RegionEvent } from '../../server/world/region';
import { initial } from '../../server/world/store';
import { freshHero, grant, type Area } from '../../src/world/build';
import { greetingClip, HZ, key, wardenLimit } from '../../src/world/protocol';
import { bellRoad, lakePlaces, origin, places, pt, type Point } from '../../src/world/shore';
import { Zone } from '../../src/world/zone';
import { spoken } from './spoken';

function playing(area: Area, at: Point) {
  const events: RegionEvent[] = [];
  const region = new Region({ area, limit: 2, saved: null }, (m) => events.push(m));
  region.handle({
    op: 'join',
    seats: [
      {
        id: 'a',
        hero: freshHero('An'),
        place: { ...initial(), area, x: at.x, z: at.z },
        receipt: '',
        epoch: 'a',
        connected: true,
      },
    ],
  });
  const p = region.zone.people.get('a')!;
  let seq = 0;
  const use = (arg: string) => {
    region.handle({
      op: 'action',
      id: 'a',
      request: { op: 'action', id: 'act' + ++seq, seq, arg, epoch: 'a', version: p.hero.version },
    });
    const last = events.at(-1);
    return last?.op === 'notice' ? last.message : '';
  };
  return { p, use, z: region.zone, events };
}

it('unlocks both ends of the bell road only for its owner and never dispatches a ferry or a reward', () => {
  const { p, use, z, events } = playing('lake', lakePlaces.shrine);
  expect(use('bell-dock')).toContain('Gióng chuông');
  p.hero.quests.push('lake');
  expect(bellRoad('shore', p, p.hero.quests)).toBeUndefined();
  expect(bellRoad('lake', lakePlaces.ferry, p.hero.quests)).toBeUndefined();
  expect(bellRoad('lake', pt(4.01, origin.z), p.hero.quests)).toBeUndefined();
  p.combat = z.t + 1;
  expect(use('bell-dock')).toContain('giao tranh');
  p.combat = 0;
  expect(use('bell-dock')).toContain('Bến tuyết');
  expect(p).toMatchObject(origin);
  use('bell-dock');
  expect(p).toMatchObject(origin);
  expect(use('bell-shrine')).toContain('Miếu cổ');
  expect(p.z).toBe(lakePlaces.shrine.z);
  expect(events.some((e) => e.op === 'command')).toBe(false);
  expect(z.settlements).toHaveLength(0);
  expect(p.hero.version).toBe(0);
});

it('a level-eight greeting is cosmetic, requires peace and yields immediately to movement', () => {
  const { p, use, z } = playing('shore', origin);
  p.hero.xp = 11999;
  expect(use('salute')).toContain('cấp 8');
  p.hero.xp++;
  p.combat = 2;
  expect(use('salute')).toContain('giao tranh');
  p.combat = 0;
  const before = structuredClone(p.hero);
  use('salute');
  z.step();
  expect(p.anim).toBe(greetingClip);
  p.input.x = 1;
  p.lastInput = z.t;
  z.step();
  expect(p.anim).toBe('run');
  expect(use('salute')).toContain('một nhịp');
  expect(p.hero).toEqual(before);
  expect(z.settlements).toHaveLength(0);
});

it('the Warden admits twenty and keeps the caller, protects spectators and fills a vacancy without granting the challenge', () => {
  const z = new Zone('shore', 'A');
  const heroes = Array.from({ length: wardenLimit + 1 }, (_, i) => {
    const p = z.join('id' + i, freshHero('An'), pt(places.boss.x, places.boss.z + 1 + i / 10));
    p.auto = false;
    return p;
  });
  const caller = heroes[wardenLimit],
    watcher = heroes[wardenLimit - 1];
  expect(z.summon(caller.id)).toBe(true);
  expect(z.summon()).toBe(false);
  expect(z.wardenInfo(caller.id)).toEqual({ count: wardenLimit, joined: true, untouched: true });
  expect(z.wardenInfo(watcher.id)).toMatchObject({ joined: false, untouched: false });
  const w = [...z.mobs.values()].find((m) => m.kind === 'warden')!;
  Object.assign(w, { warn: 1, radius: 5, face: 0 });
  z.step();
  expect(watcher.hp).toBe(watcher.max);
  expect(caller.hp).toBeLessThan(caller.max);
  expect(z.wardenInfo(caller.id)).toMatchObject({ untouched: false });
  watcher.input.keys = key.slash;
  watcher.lastInput = z.t;
  for (let i = 0; i < 28; i++) z.step();
  expect(w.hp).toBe(w.max);
  Object.assign(heroes[0], origin);
  z.step();
  expect(z.wardenInfo(watcher.id)).toEqual({ count: wardenLimit, joined: true, untouched: false });
  const restored = Zone.resume(z.snapshot(), z.t);
  expect(restored.summon()).toBe(false);
  expect(restored.wardenInfo(caller.id)).toMatchObject({ joined: true, untouched: false });
});

it('records a clean fight on the same receipt as the kill and persists the five-minute bell cooldown', () => {
  const z = new Zone('shore', 'B');
  const p = z.join('a', freshHero('An'), pt(places.boss.x, places.boss.z + 1));
  z.summon(p.id);
  const w = [...z.mobs.values()].find((m) => m.kind === 'warden')!;
  w.hp = w.max = 10;
  p.input.keys = key.slash;
  p.lastInput = z.t;
  for (let i = 0; i < 30; i++) z.step();
  expect(z.settlements).toHaveLength(1);
  const reward = z.settlements[0].grants.a;
  expect(reward).toMatchObject({ kind: 'boss', untouched: true });
  expect(spoken(grant(p.hero, reward, () => 0.9))).toContain('Không trúng đòn');
  expect(p.hero.quests).toEqual(['warden', 'warden-clean']);
  expect([p.hero.xp, p.hero.ash]).toEqual([60, 12]);
  const restored = Zone.resume(z.snapshot(), z.t);
  expect(restored.wardenInfo('a')).toEqual({ wait: 300 });
  expect(restored.summon()).toBe(false);
  restored.t += 300 * HZ;
  expect(restored.wardenInfo('a')).toBeUndefined();
  expect(restored.summon()).toBe(true);
});
