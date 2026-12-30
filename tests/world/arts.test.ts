import { it, expect } from 'vitest';
import { enabled, features, requested, unlock, journeyCommand, type Feature } from '../../src/world/journey';
import {
  aim,
  applyShown,
  artLoot,
  artOn,
  compare,
  drills,
  equippedArt,
  paths,
  placeWard,
  proven,
  reason,
  reverse,
  switches,
  tier,
  tried,
  wantsShown,
  type Art,
} from '../../src/world/arts';
import type { Calling } from '../../src/world/callings';
import { freshHero, craft, families, resolveHero, type Area, type Hero, type Root } from '../../src/world/build';
import { camps, distance, marks, offset, places, pt, type Point } from '../../src/world/shore';
import { Zone, clearArt, equip } from '../../src/world/zone';
import { HZ, key, neutral, type Frame } from '../../src/world/protocol';
import { localActions } from '../../src/ui/WorldPanels';
import { Region, type RegionEvent } from '../../server/world/region';
import { initial } from '../../server/world/store';
import { textOf } from '../../src/world/say';
import { shown, spoken } from './spoken';
/** Without callings every specialty is open to every fighter. */
const shared = features.filter((f) => f !== 'classes');
const dummy = { ...places.dummy, area: 'shore' as const },
  forge = { ...places.forge, area: 'shore' as const };
function setup(n = 20315) {
  const h = freshHero('Bạch');
  h.xp = n;
  h.rootKnown = true;
  unlock(h, shared, n);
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
  const { go, h, b, train } = setup(48000);
  h.mastery.slash = 240;
  b.used = [...paths];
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
    const { go, h, b, train } = setup(48000);
    b.used = [...paths];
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
/** A hero who has learnt everything and wears one art, alone in an empty clearing without bamboo. */
const meadow = pt(-30, -10);
function master(art: Art, alternate = false, root: Root = 'focus', change: (h: Hero) => void = () => {}) {
  const { h } = setup(48000);
  h.owned.push('link', 'anchor', 'form');
  Object.assign(h.presets[0], { root });
  h.mastery = { slash: 960, pierce: 960, crush: 960 };
  h.quests.push('test-slash');
  h.journey!.book.passed = 3;
  Object.assign(h.journey!.arts!, {
    lessons: { body: 3, breath: 5, ward: 3 },
    alternate: [...paths],
    bonds: ['slash'],
  });
  h.journey!.arts!.kits[0] = { art, alternate, bond: 'slash' };
  change(h);
  return h;
}
function clearing(h: Hero, ...foes: [Parameters<Zone['spawn']>[0], number, number][]) {
  const z = new Zone('shore', 'clearing');
  z.mobs.clear();
  z.t = 1000;
  const p = z.join('u', h, meadow);
  Object.assign(p, { auto: false, session: true, lastActive: z.t });
  const mobs = foes.map(([kind, x, dz]) => {
    const m = z.spawn(kind, pt(meadow.x + x, meadow.z + dz));
    m.next = Infinity;
    return m;
  });
  const tick = (keys = 0, x = 0, dz = 0) => {
    p.input = { x, z: dz, keys };
    p.lastInput = z.t;
    z.step();
  };
  return { z, p, mobs, tick };
}
it.each(
  (['focus', 'pursuit'] as const).flatMap((root) => [false, true].map((alternate) => [root, alternate] as const)),
)('answers one real blow with exactly three cuts next to it, root %s, variant %s', (root, alternate) => {
  const { z, p, mobs, tick } = clearing(master('body', alternate, root), ['brute', 0, -2]);
  const [m] = mobs;
  m.next = 0;
  m.max = m.hp = 5000;
  const events: string[] = [];
  const hits: number[] = [];
  let guarded = 0,
    cuts = 0;
  for (let i = 0; i < 200; i++) {
    const before = m.hp;
    let keys = 0;
    if (!guarded) keys = m.warn - z.t === 4 ? key.slash : 0;
    else if (cuts < 3 && z.t >= p.until + 5) {
      keys = key.slash;
      cuts++;
    }
    // Steer the third cut back at the brute. The variant has kept the side from which the blow came.
    tick(keys, 0, keys && cuts === 3 ? -1 : 0);
    for (const e of z.events.splice(0)) {
      if (e.type === 'parry') {
        expect(e.amount).toBe(1);
        guarded = z.t;
        m.next = Infinity;
        hits.push(-1);
        expect(p.artState.turn).toBe(z.t + 4 * HZ);
      }
      if (e.type === 'swing') {
        events.push('swing' + e.amount);
        expect(cuts).toBe(e.amount);
      }
    }
    if (guarded && guarded !== z.t && m.hp < before) hits.push(before - m.hp);
  }
  expect(events).toEqual(['swing1', 'swing2', 'swing3']);
  expect(hits).toHaveLength(4);
  expect(p.artState.turn).toBe(-1);
  expect(p.hp).toBe(p.max);
});
it('turns the third cut without lending the reach or the circle of Đột phá II', () => {
  // How far and how wide the third cut lands, as the distance and the angle away from where it is steered.
  const lands = (art: Art | 'none', alternate: boolean, form: boolean, d: number, angle: number, sweep = false) => {
    const h = master('body', alternate, 'focus', (h) => {
      h.journey!.arts!.kits[0].art = art;
      h.presets[0].sweep = sweep;
      if (!form) h.owned = ['link', 'anchor'];
    });
    const { z, p, mobs, tick } = clearing(h, ['brute', Math.sin(angle) * d, Math.cos(angle) * d]);
    Object.assign(p, { combo: 2, comboUntil: z.t + 60, face: 0 });
    Object.assign(p.artState, { turn: z.t + 100, angle: 0 });
    // Pushing sideways has to leave the variant where the guard left it.
    tick(key.slash, alternate ? 1 : 0, alternate ? 0 : 1);
    if (art === 'none') p.attackFace = 0;
    expect(p.combo).toBe(3);
    for (let i = 0; i < 40; i++) tick();
    return mobs[0].hp < mobs[0].max;
  };
  for (const form of [false, true]) {
    // Steered: narrow, and only as long as the thrust one has learnt.
    expect(lands('body', false, form, 2.8, 0)).toBe(true);
    expect(lands('body', false, form, 3.6, 0)).toBe(form);
    expect(lands('body', false, form, 2.8, 1)).toBe(false);
    // The variant keeps the common arc in front, and the circle only for those who own it.
    expect(lands('body', true, form, 2.8, 1)).toBe(true);
    expect(lands('body', true, form, 2.8, Math.PI)).toBe(form);
    expect(lands('body', true, form, 3.4, 0)).toBe(false);
  }
  // Nothing changes for a third cut without the art.
  expect(lands('none', false, false, 2.8, 1)).toBe(true);
  expect(lands('none', false, true, 3.6, 0)).toBe(true);
  expect(lands('none', false, true, 2.8, Math.PI, true)).toBe(true);
});
it('loses the swords and nothing else when their target falls while they are in the air', () => {
  for (const alternate of [false, true])
    for (const gone of [false, true]) {
      const h = master('breath', alternate);
      const { z, p, mobs, tick } = clearing(h, ['brute', 0, 9], ['husk', 0, 4]);
      const [m, near] = mobs;
      Object.assign(p.artState, { target: m.id, chase: z.t + 100 });
      tick(key.cast);
      const aimed = z.flying.map((b) => b.target);
      expect(aimed).toEqual([alternate ? near.id : m.id, m.id]);
      tick();
      if (gone) z.mobs.delete(m.id);
      else Object.assign(m, { hp: 0, respawn: z.t + 9999 });
      for (let i = 0; i < 90; i++) tick();
      expect(z.flying).toHaveLength(0);
      expect(m.hp).toBe(gone ? m.max : 0);
      expect(z.settlements.flatMap((s) => Object.keys(s.grants))).toEqual([]);
      expect(near.hp < near.max).toBe(alternate);
      // The window went with the first volley. The next one follows the ordinary rule.
      Object.assign(near, { hp: near.max });
      p.cast = 0;
      tick(key.cast);
      expect(z.flying.map((b) => b.target)).toEqual([near.id, near.id]);
    }
});
it('forgets the ward at death, and does not bring it back with the next life', () => {
  const { z, p, mobs, tick } = clearing(master('ward'), ['brute', 0, -2]);
  const ward = () => ({ ...meadow, until: z.t + 30 * HZ, post: 'camp0' });
  p.artState.ward = ward();
  tick();
  expect(p.artState.ward).toBeDefined();
  p.hp = 1;
  mobs[0].next = 0;
  for (let i = 0; i < 60 && !p.dead; i++) tick();
  expect(p.dead).toBeGreaterThan(z.t);
  expect(p.artState.ward).toBeUndefined();
  z.t = p.dead;
  expect(z.respawn(p, false)).toBe(true);
  expect(p.artState).toMatchObject({ ward: undefined, turn: -1, chase: -1, since: -1 });
});
it('removes a ward that is standing when the arts are switched off, and keeps every lesson and choice', () => {
  for (const art of paths) {
    const h = master(art, true),
      b = h.journey!.arts!;
    b.situations.body = 2;
    const before = structuredClone(b),
      kit = equippedArt(h);
    expect(kit?.art).toBe(art);
    const { p } = clearing(h);
    p.artState.ward = { ...meadow, until: 9999, post: 'camp0' };
    const off = structuredClone(h);
    unlock(off, ['realm'], 48000);
    equip(p, off);
    expect(p.artState.ward).toBeUndefined();
    expect(equippedArt(off)).toBeUndefined();
    expect(off.journey!.arts).toEqual(before);
    unlock(off, shared, 48000);
    expect(off.journey!.arts).toEqual(before);
    expect(equippedArt(off)).toEqual(kit);
  }
});
it('takes away one art alone, with its ward and its window, and keeps what was learnt and chosen for it', () => {
  for (const off of paths) {
    const flags = ['realm', 'stature', ...paths.filter((a) => a !== off).map((a) => switches[a])] as Feature[];
    for (const art of paths) {
      const h = master(art, true),
        b = h.journey!.arts!,
        before = structuredClone(b);
      const { p } = clearing(h);
      p.artState.ward = { ...meadow, until: 9999, post: 'camp0' };
      p.artState.turn = p.artState.chase = 9999;
      const now = structuredClone(h);
      unlock(now, flags, 48000);
      expect(enabled(now, 'arts')).toBe(true);
      equip(p, now);
      const works = art !== off;
      expect(equippedArt(now)?.art).toBe(works ? art : undefined);
      expect(!!p.artState.ward).toBe(works);
      expect([p.artState.turn, p.artState.chase]).toEqual(works ? [9999, 9999] : [-1, -1]);
      expect(resolveHero(now)).toEqual(resolveHero(h));
      expect(now.journey!.arts).toEqual(before);
      // The page says why. It can be put away, but nothing can be learnt or chosen for it.
      const go = (s: string, at = forge) => journeyCommand(now, at, 'art:' + s, 0);
      if (!works) {
        expect(spoken(reason(now, art, 'slash'))).toBe('Môn này đang tạm nghỉ');
        for (const [s, at] of [
          ['set:' + art + ':0', forge],
          ['save:' + art + ':0', dummy],
          ['study:' + art + ':0:0', dummy],
        ] as const)
          expect(() => go(s, at)).toThrow('Môn này đang tạm nghỉ');
        if (art === 'breath') expect(() => go('bond:slash')).toThrow('Môn này đang tạm nghỉ');
      }
      go('set:none:0');
      unlock(now, [...features], 48000);
      expect(now.journey!.arts!.lessons).toEqual(before.lessons);
    }
  }
});
it('returns the ordinary third cut, volley and targets while an art rests', () => {
  const without = (art: Art) => {
    const h = master(art);
    unlock(h, ['realm', ...paths.filter((a) => a !== art).map((a) => switches[a])], 48000);
    return h;
  };
  const body = clearing(without('body'), ['brute', 0, -2]);
  Object.assign(body.p, { combo: 2, comboUntil: body.z.t + 60, face: 0 });
  Object.assign(body.p.artState, { turn: body.z.t + 100, angle: 0 });
  body.tick(key.slash, 1, 0);
  // Towards the brute as always, not where the stick points.
  expect(Math.cos(body.p.attackFace)).toBeLessThan(-0.99);
  expect(body.p.artState.cut).toBe('');
  const breath = clearing(without('breath'), ['brute', 0, 9], ['husk', 0, 4]);
  Object.assign(breath.p.artState, { target: breath.mobs[0].id, chase: breath.z.t + 100 });
  breath.tick(key.cast);
  expect(breath.z.flying.map((s) => s.target)).toEqual([breath.mobs[1].id, breath.mobs[1].id]);
  const h = without('ward');
  expect(() => placeWard(h, { ...camps[0], area: 'shore' }, 'camp0', 0, HZ)).toThrow();
});
it('reads arts as all three switches, and brings it along with any one of them', () => {
  const three = Object.values(switches);
  const arts = (modes: string) =>
    requested(modes)
      .filter((f) => f === 'arts' || (three as string[]).includes(f))
      .sort();
  const all = ['arts', ...three].sort();
  expect(arts('all')).toEqual(all);
  expect(arts('realm, arts')).toEqual(all);
  expect(arts('arts,body_art')).toEqual(all);
  expect(arts('realm,body_art')).toEqual(['arts', 'body_art']);
  expect(arts('realm,story')).toEqual([]);
  expect(requested('')).toEqual([]);
  expect(requested('all')).toEqual([...features]);
  expect(requested('realm,unknown')).toEqual(['realm']);
  // A save names what was on. Read again, or by a page whose server knows only 'arts', it means the same.
  const { h } = setup();
  unlock(h, ['realm', 'formations'], 0);
  expect(h.journey!.features).toEqual(['realm', 'formations', 'arts']);
  unlock(h, h.journey!.features, 0);
  expect(paths.map((a) => artOn(h, a))).toEqual([false, false, true]);
  h.journey!.features = ['realm', 'arts'];
  expect(paths.map((a) => artOn(h, a))).toEqual([true, true, true]);
  h.journey!.features = ['realm'];
  expect(paths.map((a) => artOn(h, a))).toEqual([false, false, false]);
});
it('learns the ward from thợ Lâm at his forge, alone and without an order for him', () => {
  const { go, b } = setup();
  for (const [i, step] of drills.ward.entries()) go('study:ward:' + i + ':' + step[3], forge);
  expect(b.lessons).toEqual({ body: 0, breath: 0, ward: 3 });
  expect(() => go('study:body:0:0', forge)).toThrow('Đến hình nhân để thực hành');
  expect(() => go('study:ward:0:0', { ...dummy, x: 40 })).toThrow('Đến lò rèn để thực hành');
});
function region(hero = master('ward'), area: Area = 'shore') {
  const events: RegionEvent[] = [];
  const r = new Region({ area, limit: 4, saved: null }, (e) => events.push(e));
  const at = { ...initial(), area, x: camps[0].x, z: camps[0].z };
  r.handle({
    op: 'join',
    seats: [{ id: 'a', hero, receipt: '', place: at, epoch: 'a', connected: true }],
  });
  const act = (arg: string) =>
    r.handle({ op: 'action', id: 'a', request: { op: 'action', id: 'x', arg, version: 0, seq: 1, epoch: 'a' } });
  const notes = () => events.flatMap((e) => (e.op === 'notice' ? [e.message] : []));
  return { r, act, notes, events, p: () => r.zone.people.get('a')! };
}
const pairs = families.flatMap((a) => families.filter((b) => b !== a).map((b) => [a, b] as const));
const wardrobe = (['focus', 'pursuit'] as const).flatMap((root) =>
  pairs.flatMap((pair) => [0, 1, 2].map((set) => [root, ...pair, set] as const)),
);
it.each(wardrobe)(
  'follows the same conditions and gives no strength with root %s and the pair %s, %s in set %i',
  (root, first, second, set) => {
    const wear = (art: Art | 'none', change: (h: Hero) => void) =>
      master('body', false, root, (h) => {
        const { kits } = h.journey!.arts!;
        // The two other sets hold another art and another pair, which must not reach into this one.
        for (const i of [0, 1, 2])
          Object.assign(h.presets[i], i === set ? { root, pair: [first, second] } : { pair: ['slash', 'pierce'] });
        for (const i of [0, 1, 2]) kits[i] = { art: i === set ? art : 'body', alternate: false, bond: 'slash' };
        h.active = set;
        change(h);
      });
    for (const strong of families) {
      const only = (h: Hero) => (h.mastery = { slash: 0, pierce: 0, crush: 0, [strong]: 240 });
      const bare = resolveHero(wear('none', only));
      // Bonded with slash alone. The ward takes whichever sword of the pair has 240.
      const works = {
        none: false,
        body: true,
        breath: strong === 'slash' && [first, second].includes('slash'),
        ward: [first, second].includes(strong),
      };
      for (const art of [...paths, 'none'] as const) {
        const h = wear(art, only);
        expect(equippedArt(h)?.art, art + ' with ' + strong).toBe(works[art] ? art : undefined);
        expect(resolveHero(h)).toEqual(bare);
        const green = wear(art, (h) => {
          only(h);
          if (art !== 'none') h.journey!.arts!.lessons[art]--;
        });
        expect(equippedArt(green)).toBeUndefined();
        expect(resolveHero(green)).toEqual(bare);
      }
    }
  },
);
it('sends both swords after the attacker of a real dodge, and after the nearest once the window is over', () => {
  for (const alternate of [false, true])
    for (const late of [false, true]) {
      const { z, p, mobs, tick } = clearing(master('breath', alternate), ['brute', 0, -2.5], ['husk', 1, 0]);
      const [m, near] = mobs;
      m.next = 0;
      for (let i = 0; i < 120 && !p.cool; i++) {
        // Straight through the blow. Dashing back would leave its reach and dodge nothing.
        tick(m.warn - z.t === 4 ? key.dash : 0, 0, m.warn - z.t === 4 ? -1 : 0);
        if (m.warn) m.next = Infinity;
      }
      expect(p.hp).toBe(p.max);
      expect(p.artState).toMatchObject({ target: m.id, chase: z.t + 4 * HZ });
      for (let i = 0; i < (late ? 4 * HZ : 0); i++) tick();
      for (let i = 0; i < 20 && !z.flying.length; i++) {
        Object.assign(m, offset(p, 0, 6));
        Object.assign(near, offset(p, 1, 3));
        tick(key.cast);
      }
      const aimed = late ? [near.id, near.id] : [alternate ? near.id : m.id, m.id];
      expect(z.flying.map((b) => b.target)).toEqual(aimed);
    }
});
it('splits the volley by itself while a ward stands within 6 m, for 30 seconds, and only between two enemies', () => {
  const h = master('ward', false, 'focus', (h) => (h.mastery = { slash: 240, pierce: 0, crush: 0 }));
  expect(h.presets[0].spread).toBe(false);
  const { z, p, mobs, tick } = clearing(h, ['brute', 0, 3], ['brute', 5, 0], ['brute', -7, 0]);
  const [a, b, c] = mobs;
  const post = camps[0],
    set = () => (p.artState.ward = placeWard(h, { ...post, area: 'shore' }, 'camp0', z.t, HZ));
  /** Where the two swords fly with the hero this far from the ward, and the third enemy right beside it. */
  const volley = (away: number) => {
    Object.assign(p, { x: post.x + away, z: post.z, cast: 0, until: 0 });
    Object.assign(a, offset(p, 0, 3));
    Object.assign(b, offset(p, 0.5, 5));
    Object.assign(c, { x: post.x, z: post.z - 5 });
    for (const m of mobs) Object.assign(m, { hp: m.hp && m.max, target: '' });
    z.flying.length = 0;
    tick(key.cast);
    return z.flying.map((s) => mobs.findIndex((m) => m.id === s.target));
  };
  expect(volley(5.9)).toEqual([0, 0]);
  const { until } = set();
  expect(until).toBe(z.t + 30 * HZ);
  expect(volley(5.9)).toEqual([0, 2]);
  expect(volley(6.1)).toEqual([0, 0]);
  // The ward guides the second sword. Somebody who splits anyway keeps the ordinary second target outside.
  h.presets[0].spread = true;
  expect(volley(5.9)).toEqual([0, 2]);
  expect(volley(6.1)).toEqual([0, 1]);
  h.presets[0].spread = false;
  for (const m of [b, c]) m.hp = 0;
  expect(volley(5.9)).toEqual([0, 0]);
  for (const m of [b, c]) m.hp = m.max;
  while (z.t < until - 2) tick();
  expect(volley(5.9)).toEqual([0, 2]);
  expect(volley(5.9)).toEqual([0, 0]);
});
it('takes the ward away with a pair in which no sword has 240, and does not bring it back', () => {
  const h = master('ward', false, 'focus', (h) => (h.mastery = { slash: 240, pierce: 239, crush: 0 }));
  const { z, p, mobs, tick } = clearing(h, ['brute', 0, 3], ['brute', 5, 0]);
  p.artState.ward = { ...meadow, until: z.t + 30 * HZ, post: 'camp0' };
  const swap = (pair: string) => {
    const next = structuredClone(p.hero);
    craft(next, 'pair-' + pair);
    equip(p, next);
  };
  swap('crush-slash');
  expect(p.artState.ward).toBeDefined();
  swap('pierce-crush');
  expect(equippedArt(p.hero)).toBeUndefined();
  expect(p.artState.ward).toBeUndefined();
  tick(key.cast);
  expect(z.flying.map((b) => b.target)).toEqual([mobs[0].id, mobs[0].id]);
  swap('slash-crush');
  expect(equippedArt(p.hero)?.art).toBe('ward');
  expect(p.artState.ward).toBeUndefined();
});
it.each(['shore', 'lake'] as const)('lets the variant choose which end to guard at every post of the %s', (area) => {
  const variant = region(master('ward', true), area),
    plain = region(master('ward'), area);
  const posts = Object.entries(marks(area));
  for (const [id, post] of posts) {
    const narrow = ['ice', 'crossing'].includes(id) && area === 'lake';
    for (const { act, notes, events, p } of [variant, plain]) {
      const self = p(),
        two = self.hero.journey!.arts!.kits[0].alternate;
      // Another post may be nearer than six metres. Then the first of the two is the one on offer.
      Object.assign(self, { x: post.x, z: post.z, combat: 0 });
      const nearby = localActions({ hero: self.hero, frame: { area } as Frame, self }),
        offers = nearby.filter(([cmd]) => cmd.startsWith('ward:')).map(([cmd, said]) => [cmd, shown(said)]);
      const at = offers[0][0].split(':')[1];
      expect(offers).toEqual(
        two
          ? [
              ['ward:' + at + ':north', 'Trấn Lộ · Đầu bắc'],
              ['ward:' + at + ':south', 'Trấn Lộ · Đầu nam'],
            ]
          : [['ward:' + at, 'Đặt Trấn Lộ']],
      );
      const place = (cmd: string) => {
        self.artState.ward = undefined;
        events.length = 0;
        act(cmd);
        const ward = self.artState.ward as Point | undefined;
        return ward ? [ward.x - post.x, ward.z - post.z] : notes().join();
      };
      const refused = 'Chọn cọc xa cửa hẹp';
      // The command of a page from before the choice goes on putting it where it always did.
      expect(place('ward:' + id)).toEqual(narrow ? refused : [0, two ? (post.z > 0 ? -4 : 4) : 0]);
      for (const [end, z] of [
        ['north', -4],
        ['south', 4],
      ] as const)
        expect(place('ward:' + id + ':' + end)).toEqual(
          narrow ? refused : two ? [0, z] : 'Cần biến thể Trấn Lộ để chọn đầu canh',
        );
      if (!narrow) expect(place('ward:' + id + ':east')).toBe('Cần biến thể Trấn Lộ để chọn đầu canh');
    }
  }
});
it('measures the 6 m to the post itself, whichever end is guarded', () => {
  const { act, notes, p } = region(master('ward', true));
  const ward = () => p().artState.ward;
  for (const [end, z] of [
    ['north', -4],
    ['south', 4],
  ] as const)
    for (const side of [-1, 1]) {
      Object.assign(p(), { x: camps[0].x, z: camps[0].z + side * 5.99 });
      act('ward:camp0:' + end);
      expect(ward()).toMatchObject({ x: camps[0].x, z: camps[0].z + z, post: 'camp0' });
      p().artState.ward = undefined;
      p().z = camps[0].z + side * 6.01;
      act('ward:camp0:' + end);
      expect(ward()).toBeUndefined();
      expect(notes().pop()).toBe('Cần Trấn Lộ và một cọc ở gần');
    }
  p().z = camps[0].z;
  p().combat = 9999;
  act('ward:camp0:north');
  expect(ward()).toBeUndefined();
  expect(notes().pop()).toBe('Hãy thoát giao tranh trước');
});
it('leaves the ward behind when its owner crosses to the other area', () => {
  const { r, act, p } = region();
  act('ward:camp0');
  expect(p().artState.ward).toMatchObject({ post: 'camp0' });
  const { hero } = p();
  Object.assign(p(), places.ferry);
  hero.quests.push('ferry');
  const [[, place]] = r.ask({ op: 'freeze', ids: ['a'], ticket: 'trip' });
  expect(JSON.stringify(place)).not.toContain('ward');
  r.handle({ op: 'release', ticket: 'trip', committed: true });
  const lake = new Region({ area: 'lake', limit: 4, saved: null }, () => {});
  lake.handle({
    op: 'join',
    seats: [{ id: 'a', hero, receipt: '', place: { ...place, area: 'lake' }, epoch: 'b', connected: true }],
  });
  expect(lake.zone.people.get('a')!.artState.ward).toBeUndefined();
});
it('ends the ward and the open window when a dungeon begins', () => {
  const { r, act, notes, p } = region();
  const outside = p();
  Object.assign(outside, places.dock);
  outside.hero.quests.push('warden');
  act('ward:dock');
  Object.assign(outside.artState, { turn: 9999, chase: 9999, target: 'm1' });
  expect(outside.artState.ward).toBeDefined();
  act('run:kiln:0:solo:blade:vi');
  expect(r.rooms.occupied('a'), notes().join()).toBe(true);
  expect(r.zone.people.has('a')).toBe(false);
  expect(outside.artState).toMatchObject({ ward: undefined, turn: -1, chase: -1, target: '' });
});
it('refuses to change the art in the middle of a fight', () => {
  const { r, act, notes, events, p } = region();
  Object.assign(p(), places.forge);
  p().combat = r.zone.t + 60;
  act('path:art:set:none:0');
  expect(notes()).toEqual(['Hãy thoát giao tranh trước']);
  expect(events.some((e) => e.op === 'command')).toBe(false);
  p().combat = 0;
  act('path:art:set:none:0');
  expect(events.some((e) => e.op === 'command')).toBe(true);
});
/** Clear a camp by hand, one enemy after the other, and collect what the zone writes down. */
function clearCamp(at: number, art: Art | 'none', skip = 0, wait = 0) {
  const h = master('body', false, 'focus', (h) => (h.journey!.arts!.kits[0].art = art));
  const z = new Zone('shore', 'camp'),
    p = z.join('u', h, camps[at]);
  Object.assign(p, { session: true, auto: false, lastActive: 0 });
  const mobs = [...z.mobs.values()].filter((m) => distance(m.home, camps[at]) < 8 && !m.extras);
  expect(mobs).toHaveLength(4);
  for (const m of z.mobs.values()) m.next = Infinity;
  const reach = (q: Point) => Object.assign(p, offset(q, 0, 1.5), { hp: p.max });
  for (const [i, m] of mobs.entries()) {
    if (i < skip) {
      Object.assign(m, { hp: 0, respawn: 99999 });
      continue;
    }
    if (i === 2) for (let k = 0; k < wait; k++) z.step();
    while (m.hp) {
      reach(m);
      p.input = { ...neutral(), keys: key.slash };
      p.lastInput = p.lastActive = z.t;
      z.step();
    }
  }
  return { h, z, p, studies: z.settlements.flatMap((s) => (s.grants.u?.study ? [s.grants.u] : [])) };
}
it('writes down one way through a whole camp and keeps the fastest of each kind', () => {
  const { h, z, p, studies } = clearCamp(0, 'body');
  expect(studies).toHaveLength(1);
  expect(studies[0].study).toMatchObject({ camp: 0, kills: 4, art: 'body', hits: 0 });
  expect(studies[0].study!.ticks).toBeLessThanOrEqual(z.t);
  expect(studies[0].study!.ticks).toBeGreaterThan(z.t - 60);
  expect(p.artState).toMatchObject({ since: -1, kills: 0 });
  expect(clearCamp(0, 'none').studies[0].study!.art).toBe('none');
  // Somebody who joins for the rest of a camp, or walks away in the middle, has not passed it.
  expect(clearCamp(0, 'body', 1).studies).toEqual([]);
  expect(clearCamp(0, 'body', 0, 11 * HZ).studies).toEqual([]);
  const b = h.journey!.arts!,
    note = (ticks: number, art: Art | 'none' = 'body') =>
      artLoot(h, { kind: 'mob', source: 's', study: { camp: 0, ticks, hits: 1, kills: 4, art } });
  // A note from before tells of a single enemy, so it gives way to the first whole camp.
  b.studies['0/body'] = { camp: 0, ticks: 9, hits: 0, art: 'body' };
  for (const ticks of [900, 700, 800]) note(ticks);
  note(1000, 'none');
  expect(b.studies).toMatchObject({ '0/body': { ticks: 700 }, '0/none': { ticks: 1000 } });
});
it('starts the count of a camp again after death', () => {
  const { p } = clearCamp(0, 'body', 2);
  expect(p.artState.kills).toBe(2);
  clearArt(p);
  expect(p.artState).toMatchObject({ since: -1, camp: -1, kills: 0, hits: 0 });
});
/** Learnt a moment ago, nothing worn, both swords ready to split. */
function learnt(change: (h: Hero) => void = () => {}) {
  const s = setup(20315);
  s.h.owned.push('link', 'anchor');
  s.h.mastery = { slash: 240, pierce: 240, crush: 240 };
  for (const a of paths) s.train(a);
  change(s.h);
  return s;
}
const uses = (z: Zone) => z.settlements.splice(0).flatMap((s) => (s.shown ? [s.shown] : []));
/** A third cut within the window after a guard, steered north. */
function steer(h: Hero, prepare: (w: ReturnType<typeof clearing>) => void = () => {}) {
  const w = clearing(h, ['husk', 0, -2]);
  Object.assign(w.p, { combo: 2, comboUntil: w.z.t + 60 });
  Object.assign(w.p.artState, { turn: w.z.t + 100, angle: Math.PI });
  prepare(w);
  w.tick(key.slash, 0, -1);
  for (let i = 0; i < 40; i++) w.tick();
  return w;
}
it('lends an art to the set for a trial, and saves it only after one real use on the road', () => {
  const { h, b, go } = learnt();
  expect(proven(b, 'body')).toBe(false);
  expect(spoken(go('set:body:0'))).toBe('Mang Tá Lực đi thử · Bộ 1');
  // The release before this one finds an empty slot, which it can read and play.
  expect(b.kits).toEqual([0, 1, 2].map(() => ({ art: 'none', alternate: false })));
  expect([tried(h), equippedArt(h)?.art]).toEqual(['body', 'body']);
  expect(() => go('set:body:0')).toThrow('Dùng Tá Lực một lần ngoài đường rồi về lưu');
  // It belongs to this one set.
  craft(h, 'preset-1');
  expect([tried(h), equippedArt(h)]).toEqual([undefined, undefined]);
  craft(h, 'preset-0');
  const { z } = steer(h),
    [shown, ...more] = uses(z);
  expect(shown).toMatchObject({ id: 'u', art: 'body', used: true });
  expect(more).toEqual([]);
  expect(spoken(applyShown(h, shown))).toBe('Đã dùng Tá Lực ngoài đường · Về lò để lưu vào bộ');
  expect(b.used).toEqual(['body']);
  expect(wantsShown(h, shown)).toBe(false);
  expect(uses(steer(h).z)).toEqual([]);
  // It stays with him until it is saved, and any choice for this set ends the trial.
  expect(equippedArt(h)?.art).toBe('body');
  expect(spoken(go('set:body:0'))).toBe('Tá Lực · Bộ 1');
  expect(b.kits[0].art).toBe('body');
  expect(b.trial).toBeUndefined();
  go('set:none:0');
  go('set:body:0');
  expect(b.kits[0].art).toBe('body');
  expect(spoken(go('set:ward:0'))).toContain('đi thử');
  expect([b.kits[0].art, equippedArt(h)?.art]).toEqual(['body', 'ward']);
  go('set:none:0');
  expect([b.kits[0].art, b.trial, equippedArt(h)]).toEqual(['none', undefined, undefined]);
  expect(JSON.stringify(h)).not.toContain('undefined');
});
it('counts no cut at nobody, at the dummy, on a trip that plays itself, in a room or without the trial', () => {
  const trial = () => {
    const { h, go } = learnt();
    go('set:body:0');
    return h;
  };
  expect(uses(steer(trial()).z)).toHaveLength(1);
  const none: [string, Hero, (w: ReturnType<typeof clearing>) => void][] = [
    ['nobody', trial(), ({ z }) => z.mobs.clear()],
    ['no guard before it', trial(), ({ p }) => (p.artState.turn = -1)],
    [
      'a room',
      trial(),
      ({ z }) => (z.challenge = { step() {}, strike() {}, chief: () => false, damage: () => 1, view: () => ({}) as never }),
    ],
    ['no trial', learnt().h, () => {}],
    [
      'the dummy',
      trial(),
      ({ z, p }) => {
        z.mobs.clear();
        z.spawn('dummy', pt(meadow.x, meadow.z - 2));
        p.train = z.t + 999;
      },
    ],
  ];
  for (const [name, h, prepare] of none) expect(uses(steer(h, prepare).z), name).toEqual([]);
});
it('counts a volley that the ward split, and none that it did not', () => {
  const volley = (foes: Parameters<typeof clearing>[1][], ward = true, art: Art = 'ward') => {
    const { h, go } = learnt();
    go('set:' + art + ':0');
    const { z, p, tick } = clearing(h, ...foes);
    if (ward) p.artState.ward = { ...meadow, until: z.t + 999, post: 'camp0' };
    tick(key.cast);
    return uses(z);
  };
  expect(volley([['husk', 0, -6], ['husk', 2, -7]])).toMatchObject([{ art: 'ward', used: true }]);
  expect(volley([['husk', 0, -6]])).toEqual([]);
  expect(volley([['husk', 0, -6], ['husk', 2, -7]], false)).toEqual([]);
  expect(volley([['husk', 0, -6], ['husk', 2, -7]], true, 'body')).toEqual([]);
});
it('counts the use of whoever the art belongs to, by the way he fights', () => {
  const trial = (calling: Calling, art: Art) => {
    const { h, go } = learnt((h) => {
      h.calling = calling;
      unlock(h, [...features], h.xp);
      h.mastery = { slash: 240, pierce: 240, crush: 240 };
    });
    go('set:' + art + ':0', forge);
    return h;
  };
  // Fists: the third blow that the guard has turned.
  const { p, z } = steer(trial('fist', 'body'));
  expect([p.calling, p.artState.cut]).toEqual(['fist', 'thrust']);
  expect(uses(z)).toMatchObject([{ art: 'body', used: true }]);
  // Out of the reach of a fist, though not of a sword.
  const far = ({ mobs }: ReturnType<typeof clearing>) => void (mobs[0].z = meadow.z - 3.4);
  const { h: before, go } = learnt();
  go('set:body:0');
  expect([before, trial('fist', 'body')].map((h) => uses(steer(h, far).z).length)).toEqual([1, 0]);
  const dummy = (w: ReturnType<typeof clearing>) => {
    w.z.mobs.clear();
    w.z.spawn('dummy', pt(meadow.x, meadow.z - 2));
    w.p.train = w.z.t + 999;
  };
  expect(uses(steer(trial('fist', 'body'), dummy).z)).toEqual([]);
  // The brush: two circles at once next to a mark, and no blade in the air.
  const circles = (kinds: ('husk' | 'dummy')[], ward = true) => {
    const foes = kinds.map((k, i) => [k, i * 5, -6] as [typeof k, number, number]),
      { z, p, tick } = clearing(trial('seal', 'ward'), ...foes);
    p.train = z.t + 999;
    if (ward) p.artState.ward = { ...meadow, until: z.t + 999, post: 'camp0' };
    tick(key.cast);
    expect(z.flying).toEqual([]);
    return [z.rings.length, uses(z).map((s) => s.art)];
  };
  expect(circles(['husk', 'husk'])).toEqual([2, ['ward']]);
  expect(circles(['husk', 'husk'], false)).toEqual([1, []]);
  expect(circles(['husk'])).toEqual([1, []]);
  expect(circles(['husk', 'dummy'])).toEqual([2, []]);
  // Nobody borrows it for a trial, and a trial begun before waits for its owner.
  expect(() => trial('sword', 'body')).toThrow('Sở trường của Võ phu');
  const h = trial('fist', 'body');
  h.calling = 'seal';
  unlock(h, [...features], h.xp);
  expect([tried(h), h.journey!.arts!.trial]).toEqual([undefined, { art: 'body', set: 0 }]);
  expect(uses(steer(h).z)).toEqual([]);
  h.calling = 'fist';
  unlock(h, [...features], h.xp);
  expect(tried(h)).toBe('body');
});
it('takes every calling from the last lesson to a saved art by a road of its own', () => {
  const own: Record<Calling, [Art, (h: Hero, go: (s: string) => unknown) => Zone]> = {
    // The answer after a dodge comes with the bond, so the hunt with that family is what it asks for.
    sword: [
      'breath',
      (h, go) => {
        h.quests.push('test-slash');
        expect(() => go('set:breath:0')).toThrow('Kết duyên');
        go('vow:slash');
        const { z, p, mobs, tick } = clearing(h, ['husk', 0, -6]);
        for (let i = 0; i < 900 && mobs[0].hp; i++) tick(p.cast <= z.t ? key.cast : 0);
        const { u } = z.settlements.find((s) => s.grants.u)!.grants;
        expect(u).toMatchObject({ kind: 'mob', family: 'slash' });
        artLoot(h, u);
        go('bind:slash');
        const next = clearing(h, ['brute', 0, -6], ['brute', 5, -4]);
        go('set:breath:0');
        Object.assign(next.p.artState, { chase: next.z.t + 99, target: next.mobs[1].id });
        next.tick(key.cast);
        expect(next.z.flying.map((b) => b.target)).toEqual([next.mobs[1].id, next.mobs[1].id]);
        return next.z;
      },
    ],
    fist: ['body', (h) => steer(h).z],
    seal: [
      'ward',
      (h) => {
        const { z, p, tick } = clearing(h, ['husk', 0, -6], ['husk', 5, -6]);
        p.artState.ward = { ...meadow, until: z.t + 999, post: 'camp0' };
        tick(key.cast);
        return z;
      },
    ],
  };
  for (const [calling, [art, road]] of Object.entries(own) as [Calling, (typeof own)[Calling]][]) {
    const { h, b, go } = learnt((h) => {
      h.calling = calling;
      unlock(h, [...features], h.xp);
      h.mastery = { slash: 240, pierce: 240, crush: 240 };
    });
    expect(proven(b, art), calling).toBe(false);
    if (art !== 'breath') go('set:' + art + ':0');
    expect(b.kits[0].art, calling).toBe('none');
    for (const shown of uses(road(h, go))) expect(textOf(applyShown(h, shown))).toContain('ngoài đường');
    // The breath counts no use of its own.
    expect(b.used, calling).toEqual(art === 'breath' ? [] : [art]);
    if (art !== 'breath') go('set:' + art + ':0');
    expect(proven(b, art), calling).toBe(true);
    expect([b.kits[0].art, b.trial, equippedArt(h)?.art], calling).toEqual([art, undefined, art]);
  }
});
it('takes a whole camp cleared by hand with the art for its use as well', () => {
  const { h, b, go } = learnt();
  go('set:body:0');
  artLoot(h, { kind: 'mob', source: 's', study: { camp: 0, ticks: 9, hits: 0, kills: 4, art: 'none' } });
  expect(proven(b, 'body')).toBe(false);
  artLoot(h, { kind: 'mob', source: 's', study: { camp: 0, ticks: 9, hits: 0, kills: 4, art: 'body' } });
  go('set:body:0');
  expect(b.kits[0].art).toBe('body');
});
it('asks nothing new of whoever learnt or saved an art in the release before', () => {
  // Learnt through, never worn.
  const { b, go } = learnt((h) => delete h.journey!.arts!.used);
  go('set:body:0');
  expect(b.kits[0].art).toBe('body');
  // Learnt one art, and the next one only now.
  const later = setup(20315);
  later.train('body');
  delete later.b.used;
  later.h.mastery.slash = 240;
  later.train('ward');
  expect(later.b.used).toEqual(['body']);
  later.go('set:body:0');
  expect(later.b.kits[0].art).toBe('body');
  later.go('set:ward:0');
  expect(later.b).toMatchObject({ kits: [{ art: 'body' }, {}, {}], trial: { art: 'ward', set: 0 } });
  // Worn once under the older release after a roll back.
  const back = learnt((h) => (h.journey!.arts!.kits[1].art = 'ward'));
  back.go('set:ward:0');
  expect(back.b.kits[0].art).toBe('ward');
  // The bond has its own hunt, so the breath asks for no second one.
  const bond = learnt((h) => {
    h.journey!.arts!.bonds = ['slash'];
    h.quests.push('test-slash');
  });
  bond.go('bond:slash');
  bond.go('set:breath:0');
  expect(bond.b.kits[0].art).toBe('breath');
});
it('puts the ways through a camp and with the lantern side by side, with the art and without it', () => {
  const { b } = setup();
  expect(compare(b, 'body')).toEqual({ camps: [], lantern: [undefined, undefined] });
  const way = (camp: number, art: Art | 'none', kills?: number) =>
    (b.studies[camp + '/' + art] = { camp, art, ticks: 60 * (camp + 1), hits: 1, kills });
  way(5, 'none', 4);
  way(5, 'body', 4);
  way(1, 'body', 4);
  way(2, 'ward', 4);
  // Older notes tell of a single enemy.
  way(3, 'none');
  const home = { ticks: 600, hits: 0, home: true },
    dark = { ticks: 300, hits: 4, home: false };
  b.lanterns = { none: dark, body: home, breath: home };
  expect(compare(b, 'body')).toEqual({
    camps: [
      { camp: 1, tries: [b.studies['1/body'], undefined] },
      { camp: 5, tries: [b.studies['5/body'], b.studies['5/none']] },
    ],
    lantern: [home, dark],
  });
  expect(compare(b, 'ward').lantern).toEqual([undefined, dark]);
});
