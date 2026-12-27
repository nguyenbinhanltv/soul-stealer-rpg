import { expect, it } from 'vitest';
import { craft, freshHero, grant } from '../../src/world/build';
import { key } from '../../src/world/protocol';
import { camps, distance, origin, places, type Point } from '../../src/world/shore';
import { equip, Zone } from '../../src/world/zone';

it('takes a fresh swordsman from the dock through 180 real kills to the first forged technique', () => {
  const h = freshHero('Mai'),
    z = new Zone('shore', 'run'),
    p = z.join('Mai', h);
  let index = 0;
  let dest: Point = camps[index];
  let defeats = 0;
  for (let tick = 1; tick <= 72000; tick++) {
    if (p.dead) {
      if (z.respawn(p, false)) defeats++;
    } else if (tick % 3 === 1) {
      const foes = [...z.mobs.values()]
        .filter((m) => m.kind !== 'dummy' && z.visible(m) && distance(m, p) < 11)
        .sort((a, b) => distance(a, p) - distance(b, p));
      const threat = foes.find((m) => m.warn > z.t && m.warn <= z.t + 6);
      const nearby = foes[0];
      const done = h.xp >= 180 && h.ash >= 36;
      if (done) dest = origin;
      else if (!nearby && distance(p, dest) < 5) dest = camps[++index % 6];
      const goal = done || !nearby ? dest : nearby;
      const scale = Math.max(1, distance(p, goal));
      p.input = {
        x: (goal.x - p.x) / scale,
        z: (goal.z - p.z) / scale,
        keys: threat ? key.slash : nearby && p.cast <= z.t ? key.cast : key.slash,
      };
      p.lastInput = z.t;
      if (done && distance(p, origin) < 3 && p.combat <= z.t) break;
    }
    z.step();
    for (const s of z.settlements.splice(0)) {
      if (s.grants[p.id]) grant(h, s.grants[p.id], () => 1);
      if (h.xp >= 40 && !h.rootKnown) craft(h, 'focus');
      equip(p, h);
    }
    z.events.length = 0;
  }
  console.log('First forge fixture', { seconds: z.t / 60, xp: h.xp, ash: h.ash, defeats });
  expect(h.xp).toBeGreaterThanOrEqual(180);
  expect(distance(p, origin)).toBeLessThan(4);
  craft(h, 'link');
  equip(p, h);
  expect(p.stats.skills).toEqual(['focus', 'riposte']);
  expect(p.souls).toBe(0);
  expect(places.forge.x).toBeLessThan(origin.x);
}, 30000);
