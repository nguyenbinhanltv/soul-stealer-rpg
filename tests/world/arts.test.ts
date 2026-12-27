import { it, expect } from 'vitest';
import { features, unlock, journeyCommand } from '../../src/world/journey';
import { aim, artLoot, drills, equippedArt, paths, placeWard, reverse, tier, type Art } from '../../src/world/arts';
import { freshHero, craft } from '../../src/world/build';
import { places, pt } from '../../src/world/shore';
import { Zone, equip } from '../../src/world/zone';
import { HZ, key } from '../../src/world/protocol';
const dummy = { ...places.dummy, area: 'shore' as const },
  forge = { ...places.forge, area: 'shore' as const };
function setup(n = 20315) {
  const h = freshHero('Bạch');
  h.xp = n;
  h.rootKnown = true;
  unlock(h, [...features], n);
  const go = (s: string, at = forge) => journeyCommand(h, at, 'art:' + s, 0);
  const train = (a: Art) => drills[a].forEach((step, i) => go('study:' + a + ':' + i + ':' + step[3], dummy));
  return { h, go, train, b: h.journey!.arts! };
}
it('checks actual doors, location and the lesson cursor before equipping a specialty', () => {
  const { go, h, b, train } = setup();
  expect(tier(h)).toBe(5);
  h.journey!.book.passed = 0;
  expect(() => train('body')).toThrow();
  h.journey!.book.passed = 1;
  expect(() => go('study:body:0:0')).toThrow();
  go('study:body:0:1', dummy);
  expect(b.lessons.body).toBe(0);
  train('body');
  expect(() => train('body')).toThrow();
  go('set:body:0');
  expect(equippedArt(h)?.art).toBe('body');
  expect(() => go('set:body:1')).toThrow();
  craft(h, 'preset-1');
  expect(equippedArt(h)).toBeUndefined();
  craft(h, 'preset-0');
  go('set:none:0');
  expect(equippedArt(h)).toBeUndefined();
});
it('keeps bonds at 239, 240, 959 and 960 distinct from the carried pair, and needs one credited trip', () => {
  const { go, h, train } = setup();
  train('breath');
  h.quests.push('test-slash');
  h.mastery.slash = 239;
  expect(() => go('vow:slash')).toThrow();
  h.mastery.slash = 240;
  go('vow:slash');
  artLoot(h, { kind: 'lesson', source: 'fake', family: 'slash' });
  expect(() => go('bind:slash')).toThrow();
  artLoot(h, { kind: 'mob', source: 'field', family: 'slash' });
  go('bind:slash');
  go('set:breath:0');
  for (const n of [240, 959, 960]) {
    h.mastery.slash = n;
    expect(equippedArt(h)?.bond).toBe('slash');
  }
  craft(h, 'pair-pierce-crush');
  expect(equippedArt(h)).toBeUndefined();
  craft(h, 'pair-slash-crush');
  expect(equippedArt(h)?.art).toBe('breath');
  unlock(h, ['realm'], 0);
  expect(equippedArt(h)).toBeUndefined();
});
it('keeps two legal targets, never splits without a second, forgets expired enemies and honors the post radius', () => {
  const home = pt(0, 0),
    targets = [
      { ...pt(1, 0), id: 'a' },
      { ...pt(-4, 0), id: 'b' },
      { ...pt(5, 0), id: 'c' },
    ];
  const [a, b, c] = targets,
    ward = { ...pt(5, 0), post: 'camp0', until: 100 };
  const paint = { art: 'ward' as const, alternate: false },
    chase = { art: 'breath' as const, alternate: false };
  expect(aim(targets, true, chase, home, 'c')).toEqual([c, c]);
  expect(aim(targets, true, { ...chase, alternate: true }, home, 'c')).toEqual([a, c]);
  expect(aim(targets, true, chase, home, 'dead')).toEqual([a, b]);
  expect(aim(targets, true, paint, home, '', ward)).toEqual([a, c]);
  expect(aim(targets, true, paint, pt(-2, 0), '', ward)).toEqual([a, b]);
  expect(aim([a], false, paint, home, '', ward)).toEqual([a, a]);
});
it('uses a timed post and discards it across loadout switches and unsupported locations', () => {
  const { go, h, train } = setup(48000);
  h.mastery.slash = 240;
  for (const a of paths) {
    train(a);
    go('reverse:' + a + ':' + drills[a].length + ':' + reverse[a][3], dummy);
  }
  go('set:ward:1');
  const z = new Zone('shore', 'art'),
    p = z.join('u', h);
  expect(() => placeWard(h, dummy, 'gate', 0, HZ)).toThrow();
  p.artState.ward = placeWard(h, dummy, 'dummy', 0, HZ);
  expect(p.artState.ward.until).toBe(30 * HZ);
  const swapped = structuredClone(h);
  craft(swapped, 'preset-1');
  equip(p, swapped);
  expect(p.artState.ward).toBeUndefined();
});
it('directs a single manual third cut after a parry without creating a fourth strike', () => {
  for (const alt of [0, 1]) {
    const { go, h, train } = setup(48000);
    train('body');
    if (alt) go('reverse:body:3:' + reverse.body[3], dummy);
    go('set:body:' + alt);
    const z = new Zone('shore', 'abc'),
      p = z.join('u', h);
    p.artState.turn = 240;
    p.artState.angle = Math.PI;
    p.combo = 2;
    p.comboUntil = 100;
    p.input = { x: 1, z: 0, keys: key.slash };
    p.lastInput = 0;
    z.step();
    expect(p.combo).toBe(3);
    expect(p.attackFace).toBeCloseTo(alt ? Math.PI : Math.PI / 2);
    expect(p.artState.turn).toBe(-1);
  }
});
