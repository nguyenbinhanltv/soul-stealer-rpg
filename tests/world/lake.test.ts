import { expect, it } from 'vitest';
import { craft, freshHero, grant } from '../../src/world/build';
import { constrain, lakePlaces, pt } from '../../src/world/shore';
import { Zone } from '../../src/world/zone';

it('a brute opens the winter crossing, the eastern stone bridge needs no slam', () => {
  const lake = new Zone('lake', 'fixture');
  const visitor = lake.join('visitor', freshHero('Lan'), lakePlaces.ice);
  const blocked = pt(-35, -10);
  constrain(blocked, 'lake', true, lake.iceOpen);
  expect(blocked.z).toBe(-9);
  const brute = [...lake.mobs.values()].find((m) => m.kind === 'brute' && m.home.z === -3)!;
  Object.assign(brute, { z: -7, warn: 1, radius: 3.5, face: Math.PI });
  lake.step();
  expect(lake.iceOpen).toBe(true);
  expect(visitor.hp).toBeLessThan(visitor.max);
  const open = pt(-35, -10);
  constrain(open, 'lake', true, lake.iceOpen);
  expect(open.z).toBe(-10);
  lake.t = lake.iceUntil;
  expect(lake.iceOpen).toBe(false);
  const bridge = pt(30, -10);
  constrain(bridge, 'lake', false, false);
  expect(bridge.z).toBe(-10);
});

it('both lanterns are required for the solo route and a tutorial cannot create XP', () => {
  const h = freshHero('Lan');
  h.quests.push('bamboo');
  for (let i = 0; i < 8; i++) grant(h, { source: 'a' + i, kind: 'mob', watch: 'east' });
  expect(h.quests).not.toContain('gate');
  for (let i = 0; i < 4; i++) grant(h, { source: 'b' + i, kind: 'mob', watch: 'north' });
  expect(h.quests).toContain('gate');
  h.mastery.slash = 48;
  grant(h, { kind: 'lesson', source: 'lesson', family: 'slash' });
  expect(h.quests).toContain('test-slash');
  expect(() => craft(h, 'style-master-slash')).toThrow();
  h.mastery.slash = 960;
  grant(h, { kind: 'lesson', source: 'master', family: 'slash' });
  craft(h, 'style-master-slash');
  expect(h.style).toBe('master-slash');
  expect(h.xp).toBe(12);
});
