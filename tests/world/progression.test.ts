import { describe, expect, it } from 'vitest';
import {
  craft,
  freshHero,
  grant,
  canGuide,
  rewardGuide,
  level,
  monstersPerCredit,
  recipes,
  resolveHero,
  thresholds,
  type Recipe,
} from '../../src/world/build';
import { HZ, key } from '../../src/world/protocol';
import { camps, distance, offset, origin } from '../../src/world/shore';
import { Zone } from '../../src/world/zone';
import { spoken } from './spoken';

it('splits a volley when either equipped sword has 240 points, with a single target fallback', () => {
  const hero = freshHero('Liên');
  function volley(count = 2) {
    const zone = new Zone('shore', 'volley');
    const player = zone.join('a', hero);
    const mobs = [...zone.mobs.values()].filter((m) => m.kind === 'husk' && !m.extras).slice(0, count);
    zone.mobs.clear();
    for (const [i, m] of mobs.entries()) {
      const pos = { x: player.x + 8 + 3 * i, z: player.z };
      Object.assign(m, pos, { home: pos });
      zone.mobs.set(m.id, m);
    }
    player.lastInput = zone.t;
    player.input.keys = key.cast;
    zone.step();
    return zone.flying.map((b) => mobs.findIndex((m) => m.id === b.target));
  }
  hero.mastery.slash = 239;
  expect(() => craft(hero, 'spread')).toThrow();
  hero.mastery.slash++;
  expect(volley()).toEqual([0, 0]);
  craft(hero, 'spread');
  expect(volley()).toEqual([0, 1]);
  expect(volley(1)).toEqual([0, 0]);
  craft(hero, 'pair-crush-slash');
  expect(volley()).toEqual([0, 1]);
  craft(hero, 'pair-crush-pierce');
  expect(hero.presets[0].spread).toBe(false);
  expect(volley()).toEqual([0, 0]);
  expect(() => craft(hero, 'spread')).toThrow();
  hero.presets[0].spread = true; // A saved loadout from before split targeting was checked at equip time.
  expect(volley()).toEqual([0, 0]);
});

it('records the chosen path, slot order and actual forge cost in the player journal', () => {
  const hero = freshHero('Lam');
  Object.assign(hero, { xp: 480, ash: 156 });
  expect(spoken(craft(hero, 'focus'))).toContain('Phản Kiếm');
  expect(spoken(craft(hero, 'pair-pierce-crush'))).toBe('I · Kinh Lôi\u2003II · Phá Sơn');
  expect(spoken(craft(hero, 'link'))).toContain('−36 tro');
  expect(spoken(craft(hero, 'mist'))).toContain('−60 tro');
  expect(spoken(craft(hero, 'sun'))).toContain('−60 tro');
  expect(spoken(craft(hero, 'mist'))).toBe('Đã trang bị Vũ kiếm');
  expect(hero.ash).toBe(0);
});

it('opens two local packs after 30s of activity in one camp, with no refills from leaving and returning', () => {
  const z = new Zone('shore', 'crowds');
  const camp = 2;
  const party = Array.from({ length: 6 }, (_, i) => z.join('h' + i, freshHero('An ' + i), origin));
  const visit = (seconds: number) => {
    for (let t = 0; t < seconds * HZ; t++) {
      for (const p of party) {
        p.lastActive = z.t;
        p.immune = z.t + 30;
        p.auto = false;
      }
      z.step();
    }
  };
  const reserves = () => [...z.mobs.values()].filter((m) => m.extras && z.visible(m));
  visit(31);
  expect(reserves()).toHaveLength(0);
  party.forEach((p) => Object.assign(p, camps[camp]));
  visit(29);
  expect(reserves()).toHaveLength(0);
  party[0].session = false;
  visit(1);
  party[0].session = true;
  visit(30);
  expect(reserves()).toHaveLength(0);
  visit(1);
  const pack = reserves();
  expect(pack).toHaveLength(8);
  expect(pack.every((m) => distance(m.home, camps[camp]) < 8)).toBe(true);
  pack[0].hp = 0;
  pack[0].respawn = z.t + 75 * HZ;
  party.forEach((p) => Object.assign(p, origin));
  visit(2);
  expect(reserves()).toHaveLength(0);
  party.forEach((p) => Object.assign(p, camps[camp]));
  visit(31);
  expect(reserves()).toHaveLength(7);
  const resumed = Zone.resume(z.snapshot(), z.t);
  expect([...resumed.mobs.values()].filter((m) => m.reserveFor === camp)).toHaveLength(8);
  expect(resumed.mobs.get(pack[0].id)?.respawn).toBe(pack[0].respawn);
});

it('opens a single pack after a local kill, delays an occupied spawn and preserves every reserve slot', () => {
  const camp = 2,
    center = camps[camp];
  let z = new Zone('shore', 'rush');
  const fighters = Array.from({ length: 6 }, (_, i) => z.join('h' + i, freshHero('Ngọc ' + i), center));
  const reserves = () => [...z.mobs.values()].filter((m) => m.reserveFor === camp);
  const tick = (count: number) => {
    for (let i = 0; i < count; i++) {
      for (const p of fighters) {
        p.lastActive = z.t;
        p.immune = z.t + 30;
        p.auto = false;
      }
      z.step();
    }
  };
  const regular = [...z.mobs.values()].find((m) => !m.extras && distance(m.home, center) < 5)!;
  regular.hp = 0;
  regular.respawn = 75 * HZ;
  Object.assign(fighters[0], offset(center, 0, 7));
  tick(HZ);
  expect(reserves()).toHaveLength(0);
  tick(1);
  expect(reserves()).toHaveLength(4);
  expect(reserves().filter((m) => z.visible(m))).toHaveLength(3);
  const blocked = reserves().find((m) => m.reserveSlot === 0)!;
  expect(blocked.hp).toBe(0);
  Object.assign(fighters[0], center);
  tick(HZ);
  expect(blocked.anim).toBe('spawn');
  expect(blocked.until - z.t).toBe(120);
  expect(reserves().filter((m) => z.visible(m))).toHaveLength(4);
  tick(28 * HZ);
  expect(reserves()).toHaveLength(8);
  const ids = reserves().map((m) => m.id);
  const snapshot = z.snapshot();
  // The old checkpoint format did not number slots. A later visit must reuse them.
  snapshot.mobs.forEach((m) => delete m.reserveSlot);
  z = Zone.resume(snapshot, z.t);
  for (const p of fighters) z.people.set(p.id, p);
  tick(31 * HZ);
  expect(reserves().map((m) => m.id)).toEqual(ids);
  expect(
    reserves()
      .map((m) => m.reserveSlot)
      .sort(),
  ).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  expect(regular.respawn).toBe(75 * HZ);
});

// The plan uses five-XP credits. Run each scenario through actual mob grants and purchases at the lower bound.
const scenarios = [
  ['forest', 48, 0, 240, 1],
  ['bell', 36, 1, 240, 1],
  ['fast forest', 62, 0, 310, 1],
  ['fast bell', 46, 1, 290, 1],
  ['crowded forest', 36, 0, 180, 1],
  ['crowded bell', 27, 1, 195, 1],
  ['missed gate', 36, 0, 180, 1],
  ['crowded and missed', 27, 0, 135, 2],
] as const;
describe('60 trips with no bonus ash', () => {
  it.each(scenarios)('%s', (_, credits, gates, perTrip, firstForge) => {
    const hero = freshHero('Bình');
    const route: Recipe[] = ['link', 'sun', 'coal', 'anchor', 'form', 'ink'];
    const unlocked = new Map<Recipe, number>();
    const noDrops = () => 1;
    for (let trip = 1; trip <= 60; trip++) {
      for (let i = 0; i < credits * monstersPerCredit; i++) grant(hero, { kind: 'mob', source: trip + '-' + i }, noDrops);
      if (gates) grant(hero, { kind: 'gate', source: 'g' + trip }, noDrops);
      if (!hero.rootKnown) craft(hero, 'focus');
      for (const id of route) {
        const [xp, price] = recipes[id];
        if (unlocked.has(id) || hero.xp < xp || hero.ash < price) continue;
        craft(hero, id);
        unlocked.set(id, trip);
      }
      expect(hero.xp).toBe(trip * perTrip);
      expect(level(hero.xp)).toBe(thresholds.filter((x) => hero.xp >= x).length);
      const spent = hero.owned.reduce((n, id) => n + recipes[id][1], 0);
      expect(hero.ash + spent).toBe(trip * (credits + 12 * gates));
    }
    expect(unlocked.get('link')).toBe(firstForge);
    for (const id of route) {
      const earliest = Math.ceil(recipes[id][0] / perTrip);
      expect(unlocked.get(id)).toBe(earliest <= 60 ? earliest : undefined);
    }
  });
});

it('grants one weekly guide seal without adding a combat stat and lets a solo player earn the same pattern', () => {
  const mentor = freshHero('An'),
    solo = freshHero('Bình');
  expect(canGuide(mentor, 1)).toBe(false);
  mentor.quests.push('lake', 'warden');
  for (const week of [1, 1, 2]) if (canGuide(mentor, week)) rewardGuide(mentor, week);
  expect(mentor.xp).toBe(0);
  expect(mentor.seals).toBe(2);
  grant(solo, { kind: 'boss', source: 'solo' }, () => 0);
  const before = resolveHero(mentor);
  craft(mentor, 'seal');
  craft(solo, 'seal');
  expect(mentor.style).toBe(solo.style);
  expect(resolveHero(mentor)).toEqual(before);
});
