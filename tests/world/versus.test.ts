import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import * as net from '../../src/net/world';
import * as hooks from '../../src/ui/hooks';
import { WorldVersus } from '../../src/ui/WorldVersus';
import { freshHero, recipes, resolveHero, type Recipe } from '../../src/world/build';
import { features, unlock } from '../../src/world/journey';
import { HZ, key, neutral, type Frame } from '../../src/world/protocol';
import { equippedArt, paths } from '../../src/world/arts';
import { syncBench } from '../../src/world/workshop';
import { expeditions } from '../../src/world/runs';
import { distance, offset, origin, places } from '../../src/world/shore';
import { Zone } from '../../src/world/zone';
import type { Fighter } from '../../src/world/hits';
import { battleReceipt, ringCenter, truce, warTimes, type Banner, type Match } from '../../src/world/versus';
import { Region } from '../../server/world/region';
import { initial } from '../../server/world/store';
import { Versus } from '../../server/world/versus';
import { Interest } from '../../server/world/interest';
import { Spar } from '../../server/world/spar';
import { isolated } from './isolated';
import { textOf } from '../../src/world/say';
/** Without callings every specialty is open to every fighter. */
const shared = features.filter((f) => f !== 'classes');
const ids = ['a', 'b', 'c', 'd'];
const hero = (id: string) => {
  const h = freshHero(id);
  h.linked = true;
  unlock(h, shared, 0);
  return h;
};
const banner = (): Banner => ({
  id: randomUUID(),
  at: Date.now() - 5000,
  confirmed: true,
  names: ['A', 'B'],
  guilds: ['a', 'b'],
  squads: [
    ['a', 'b'],
    ['c', 'd'],
  ],
});
const spar = (w?: Banner) =>
  new Spar(
    randomUUID(),
    ids.slice(0, w ? 4 : 2).map((id) => ({ id, name: id, auto: false, session: true, blade: 'slash' })),
    0,
    w,
  );
const advance = (r: Spar, t: number) => {
  while (r.z.t < t && !r.aborted && !r.result) r.step();
};
const fight = (areaPreview = false) => {
  const z = new Zone('lake', 'duel', areaPreview);
  const seats = new Map(
    ids.map((id) => {
      const p = z.join(id, hero(id), ringCenter);
      p.session = true;
      return [id, { p, parked: undefined as Fighter | undefined, interest: new Interest(), frozen: '' }];
    }),
  );
  const vs = new Versus(z, seats, () => {});
  const act = (id: string, cmd: string, party: string[] = []) => vs.action(id, 'vs:' + cmd, party);
  const tick = (n = 1) => {
    while (n--) {
      z.t++;
      vs.step();
    }
  };
  return { z, seats, vs, act, tick };
};
it.each([true, false])('carries the region switch into a duel (%s)', (preview) => {
  const { act, vs } = fight(preview);
  act('a', 'invite:slash:b');
  act('b', 'accept:crush:a');
  expect(vs.zone('a')!.areaPreview).toBe(preview);
});
it('requires mutual intent, isolates spectators and restores the actual player on cancellation or disable', () => {
  const { z, seats, vs, act, tick } = fight();
  const a = seats.get('a')!.p;
  a.hp = 73;
  expect(() => act('b', 'accept:crush:a')).toThrow();
  expect(() => act('a', 'invite:slash:b', ['a', 'b'])).toThrow();
  act('a', 'invite:slash:b');
  expect(z.people.size).toBe(4);
  act('b', 'accept:crush:a');
  expect(z.people.size).toBe(2);
  expect(z.spectators.size).toBe(2);
  expect(vs.zone('a')!.people.size).toBe(2);
  expect(vs.zone('a')!.people.get('a')!.hp).toBe(300);
  tick(12);
  act('a', 'leave');
  expect(seats.get('a')!.p).toBe(a);
  expect(a.hp).toBe(73);
  expect(z.settlements).toHaveLength(0);
  for (const id of ['a', 'b']) {
    Object.assign(seats.get(id)!.p, ringCenter);
    act(id, 'open:slash');
  }
  tick(5 * HZ);
  const p = seats.get('a')!.p;
  p.lastInput = z.t;
  p.input.keys = key.cast;
  tick(40);
  expect(p.warn).toBe(z.t + 1);
  a.hero.journey!.active = false;
  tick();
  expect(p.hp).toBe(300);
  // Switched off in the middle of a match, both stand at the dock.
  for (const id of ['a', 'b']) expect(distance(seats.get(id)!.p, origin)).toBeCloseTo(2);
  expect(z.people.size).toBe(4);
  expect(z.spectators.size).toBe(0);
  expect(z.settlements).toHaveLength(0);
});
it('leaves whoever has fought alone for a while, and nobody whose match was over before a blow had met', () => {
  /** How long both are left alone after a match that `end` brings to its end. */
  const after = (blows: boolean, end: (y: ReturnType<typeof fight>) => void) => {
    const y = fight(),
      { z, seats, act, tick } = y;
    act('a', 'open:slash');
    act('b', 'open:slash');
    tick(5 * HZ);
    const [p, q] = ['a', 'b'].map((id) => seats.get(id)!.p);
    if (blows) Object.assign(q, { x: p.x + 2, z: p.z });
    for (const f of [p, q]) Object.assign(f, { lastInput: z.t, input: { ...neutral(), keys: key.slash } });
    tick();
    for (let i = 0; i < 45; i++) tick();
    end(y);
    tick();
    return ['a', 'b'].map((id) => Math.max(0, seats.get(id)!.p.truce - z.t));
  };
  const leave = (y: ReturnType<typeof fight>) => y.act('b', 'leave');
  expect(after(false, leave)).toEqual([0, 0]);
  expect(after(true, leave)).toEqual([truce - 1, truce - 1]);
  // Nobody has won or lost a match that the region has broken off.
  expect(after(true, (y) => y.vs.close())).toEqual([0, 0]);
  expect(after(true, (y) => (y.seats.get('b')!.p.hp = 0))).toEqual([truce, truce]);
});
it('fights without any art, ends the ward and the open window outside, and gives the art back', () => {
  const { seats, act, tick } = fight();
  const a = seats.get('a')!.p,
    h = a.hero;
  h.xp = 20000;
  h.journey!.book.passed = 1;
  h.journey!.arts!.lessons.body = 3;
  h.journey!.arts!.kits[0].art = 'body';
  expect(equippedArt(h)?.art).toBe('body');
  const ward = { ...ringCenter, until: 99999, post: 'contest' };
  Object.assign(a.artState, { ward, turn: 9999, chase: 9999, target: 'm1' });
  act('a', 'open:slash');
  act('b', 'open:pierce');
  const inside = seats.get('a')!.p;
  expect(inside).not.toBe(a);
  expect(equippedArt(inside.hero)).toBeUndefined();
  expect(inside.artState).toMatchObject({ ward: undefined, turn: -1, chase: -1 });
  tick(3);
  act('a', 'leave');
  expect(seats.get('a')!.p).toBe(a);
  expect(equippedArt(a.hero)?.art).toBe('body');
  expect(a.artState).toMatchObject({ ward: undefined, turn: -1, chase: -1, target: '' });
});
it('gives a hero with everything the health and the damage of a starter, and nothing to take home', () => {
  const { z, seats, vs, act, tick } = fight();
  const rich = seats.get('a')!.p.hero,
    poor = seats.get('b')!.p.hero;
  Object.assign(rich, { xp: 108000, ash: 5000, seals: 9, rootKnown: true });
  rich.mastery = { slash: 5000, pierce: 5000, crush: 5000 };
  rich.owned = Object.keys(recipes) as Recipe[];
  Object.assign(rich.presets[0], { weapon: 'sun', charm: 'pearl', sweep: true, spread: true });
  syncBench(rich);
  for (const it of rich.journey!.bench!.items) Object.assign(it, { level: 9, lines: ['plain', 'plain'] });
  rich.journey!.book.passed = 3;
  Object.assign(rich.journey!.arts!, { lessons: { body: 3, breath: 5, ward: 3 }, alternate: [...paths] });
  rich.journey!.arts!.kits[0] = { art: 'ward', alternate: true };
  expect(equippedArt(rich)?.art).toBe('ward');
  const [strong, weak] = [rich, poor].map(resolveHero);
  expect(strong.max).toBeGreaterThan(weak.max * 1.15);
  expect(strong.power).toBeGreaterThan(weak.power * 1.1);
  // Far below three hundred on the shore, exactly three hundred in the ring.
  for (const id of ['a', 'b']) {
    const { p } = seats.get(id)!;
    Object.assign(p, { stats: resolveHero(p.hero), max: resolveHero(p.hero).max });
    p.hp = p.max;
  }
  const before = [rich, poor].map((h) => structuredClone(h));
  act('a', 'open:pierce');
  act('b', 'open:pierce');
  tick(5 * HZ);
  const ring = ['a', 'b'].map((id) => seats.get(id)!.p);
  expect(ring.map((p) => [p.hp, p.max])).toEqual([
    [300, 300],
    [300, 300],
  ]);
  expect(ring[0].stats).toEqual(ring[1].stats);
  /** Both ask for the same blow at once. What each of them loses, and how many ticks it took. */
  const trade = (keys: number, apart: number) => {
    const hp = ring.map((p) => p.hp);
    ring.forEach((p, i) => {
      Object.assign(p, ringCenter, { until: 0, cast: 0, lastInput: z.t });
      p.x += (i ? apart : -apart) / 2;
      p.input = { ...neutral(), keys };
    });
    tick();
    expect(ring[0].warn).toBe(ring[1].warn);
    expect(ring[0].warn).toBeGreaterThan(z.t);
    tick(ring[0].warn - z.t);
    return ring.map((p, i) => hp[i] - p.hp);
  };
  expect(trade(key.cast, 8)).toEqual([24, 24]);
  expect(trade(key.slash, 3)).toEqual([11, 11]);
  ring[1].hp = 11;
  Object.assign(ring[0], { immune: z.t + 9 * HZ });
  trade(key.slash, 3);
  expect(vs.playing('a')).toBe(false);
  expect(z.settlements).toHaveLength(1);
  const { grants, match, ...rest } = z.settlements[0];
  expect([grants, rest]).toEqual([{}, {}]);
  expect(match!.forfeited).toBeUndefined();
  expect(match!.members[match!.winner!].id).toBe('a');
  expect([rich, poor]).toEqual(before);
  // The result adds a badge and a line in the list, and touches nothing that makes anybody stronger.
  [rich, poor].forEach((h, i) => {
    battleReceipt(h, ids[i], match!, 1000);
    expect(h.journey!.record).toMatchObject({ count: 1, medals: 1 });
    h.journey!.record = before[i].journey!.record;
    expect(h).toEqual(before[i]);
  });
});
it('writes the blades and the devices into the result, and nothing for a client that does not say', () => {
  const record = (first: string, second: string) => {
    const { z, act, tick } = fight();
    act('a', first);
    act('b', second);
    tick(6 * HZ);
    act('a', 'leave');
    return z.settlements[0].match!;
  };
  expect(record('open:slash:touch', 'open:crush:desk')).toMatchObject({
    members: [{ id: 'b' }, { id: 'a' }],
    blades: ['crush', 'slash'],
    touch: [false, true],
  });
  expect(record('invite:pierce:b:desk', 'accept:slash:a')).toMatchObject({
    members: [{ id: 'a' }, { id: 'b' }],
    blades: ['pierce', 'slash'],
    touch: [false, null],
  });
  const { act } = fight();
  expect(() => act('a', 'open:slash:phone')).toThrow('Chọn họ kiếm');
});
it('counts the wait before the next duel in the time of the server, not of a phone that is minutes off', () => {
  const h = hero('a');
  h.journey!.record!.protection = Date.now() + 9500;
  const pointer = vi.spyOn(hooks, 'useMediaQuery').mockReturnValue(false);
  const page = (ahead: number) => {
    const clock = vi.spyOn(net, 'serverNow').mockReturnValue(Date.now() + ahead);
    const props = { hero: h, self: { ...ringCenter, id: 'a' }, frame: { area: 'lake' }, send() {}, track() {} };
    const html = renderToStaticMarkup(createElement(WorldVersus, props as never));
    clock.mockRestore();
    return /Có thể đăng ký sau (\d+) giây/.exec(html)?.[1] ?? html.includes('Bật cờ');
  };
  expect(page(0)).toBe('10');
  expect(page(5000)).toBe('5');
  expect(page(300000)).toBe(true);
  pointer.mockRestore();
});
it('names who is still missing at the appointed time', () => {
  const z = new Zone('shore', 'war'),
    w = banner();
  const seats = new Map(
    ids.slice(0, 3).map((id) => {
      const p = z.join(id, hero(id), origin);
      p.session = true;
      p.hero.journey!.record!.banner = w;
      p.hero.journey!.friends!.guild = { id: w.guilds[w.squads[0].includes(id) ? 0 : 1], rank: 1, since: 0 };
      return [id, { p, parked: undefined as Fighter | undefined, interest: new Interest(), frozen: '' }];
    }),
  );
  const vs = new Versus(z, seats, () => {});
  const seen = () => vs.view('a', {} as Frame).challenge;
  expect(seen()).toMatchObject({ ready: 0, waiting: ['a', 'b', 'c'], away: 1 });
  vs.action('a', 'vs:war:slash:touch', []);
  expect(seen()).toMatchObject({ ready: 1, waiting: ['b', 'c'], away: 1, flag: true });
  seats.get('c')!.p.session = false;
  expect(seen()).toMatchObject({ ready: 1, waiting: ['b'], away: 2 });
  delete seats.get('a')!.p.hero.journey!.record!.banner;
  z.people.get('a')!.x = 0;
  expect(vs.view('a', {} as Frame).challenge).toBeUndefined();
});
it('resolves parries, evasion and the boundary before damage, with no PvE grants', () => {
  for (const defend of [key.slash, key.dash, 0, -1]) {
    const r = spar(),
      a = r.z.people.get('a')!,
      b = r.z.people.get('b')!;
    advance(r, r.begins);
    a.input.keys = key.cast;
    a.lastInput = r.z.t;
    r.step();
    const hit = a.warn;
    advance(r, hit - 1);
    b.lastInput = r.z.t;
    b.input = { ...neutral(), keys: Math.max(0, defend) };
    if (defend < 0) b.x = ringCenter.x + 12.01;
    r.step();
    expect(b.hp).toBe(defend === 0 ? 278 : 300);
    expect(r.z.settlements).toHaveLength(0);
    if (defend === -1) expect(r.result?.forfeited).toBe('b');
  }
});
it('allows reconnect, ends a prolonged absence exactly once and issues no medals', () => {
  const { z, seats, act, tick } = fight();
  act('a', 'open:slash');
  act('b', 'open:pierce');
  tick(6 * HZ);
  const p = seats.get('b')!.p;
  p.session = false;
  tick(12 * HZ);
  p.session = true;
  tick();
  expect(z.settlements).toHaveLength(0);
  p.session = false;
  tick(31 * HZ);
  expect(z.settlements).toHaveLength(1);
  const m = z.settlements[0].match!;
  expect(m.forfeited).toBe('b');
  const h = hero('a');
  battleReceipt(h, 'a', m, 123);
  expect(h.journey?.record?.medals).toBe(0);
  expect(h.xp).toBe(0);
});
it('counts uncontested lights once per ten seconds, then uses one central light for a tied match', () => {
  const r = spar(banner());
  advance(r, r.begins);
  const a = r.z.people.get('a')!,
    c = r.z.people.get('c')!;
  Object.assign(a, r.view('a').lights[0]);
  Object.assign(c, r.view('c').lights[1]);
  advance(r, r.begins + 10 * HZ);
  expect(r.score).toEqual([1, 1]);
  Object.assign(c, { x: a.x, z: a.z });
  advance(r, r.end);
  expect(r.extra).toBe(true);
  expect(r.view('a').lights).toHaveLength(1);
  Object.assign(a, r.center);
  advance(r, r.end);
  expect(r.result?.winner).toBe(0);
  expect(r.score).toEqual([7, 1]);
  expect(r.result?.duration).toBe(660);
});
it('gives a conceded war to the side that stayed, and the medal to everyone but the one who left', () => {
  const early = spar(banner());
  early.retire('c');
  expect(early.aborted).toBe(true);
  const r = spar(banner());
  advance(r, r.begins + 60);
  r.score[0] = 40;
  r.score[1] = 10;
  r.retire('c');
  expect(r.aborted).toBe(false);
  expect(r.result).toMatchObject({ winner: 0, forfeited: 'c', score: [40, 10] });
  const medals = ids.map((id) => {
    const h = hero(id);
    const text = textOf(battleReceipt(h, id, r.result!, 1000));
    return [h.journey!.record!.medals, h.journey!.record!.count, text.split(' · ')[1]];
  });
  expect(medals).toEqual([
    [1, 1, 'Thắng'],
    [1, 1, 'Thắng'],
    [0, 0, 'Rút lui'],
    [1, 1, 'Thua'],
  ]);
});
it.each(['a', 'b'])('treats blocking by %s in the middle of a match as leaving it', (id) => {
  const { z, seats, act, tick } = fight();
  act('a', 'open:slash');
  act('b', 'open:pierce');
  tick(6 * HZ);
  const other = id === 'a' ? 'b' : 'a';
  seats.get(id)!.parked!.hero.journey!.friends!.blocks.push({ id: other, name: other });
  tick(2);
  expect(z.settlements).toHaveLength(1);
  expect(z.settlements[0].match).toMatchObject({ members: [{ id: 'b' }, { id: 'a' }], winner: id === 'b' ? 1 : 0, forfeited: id });
});
it('does not give either side a win when both block in the same tick', () => {
  const { z, seats, act, tick, vs } = fight();
  act('a', 'open:slash');
  act('b', 'open:pierce');
  tick(6 * HZ);
  for (const [id, other] of [['a','b'], ['b','a']])
    seats.get(id)!.parked!.hero.journey!.friends!.blocks.push({ id: other, name: other });
  tick();
  expect(vs.busy).toBe(false);
  expect(z.settlements).toHaveLength(0);
});
it('lands blows on a war fighter who stands at the edge of the field', () => {
  const r = spar(banner()),
    [a, b, c] = ids.map((id) => r.z.people.get(id)!);
  advance(r, r.begins);
  const spots = [];
  for (let k = 0; k < 24; k++) {
    // Walk out in a different direction each time, then stay where the edge holds.
    const angle = (k * Math.PI) / 12;
    for (let n = 0; n < 240; n++) {
      Object.assign(b, {
        hp: 300,
        dead: 0,
        input: { ...neutral(), x: Math.sin(angle), z: Math.cos(angle) },
        lastInput: r.z.t,
      });
      r.step();
    }
    const d = Math.hypot(r.center.x - b.x, r.center.z - b.z);
    Object.assign(a, { x: 2 * r.center.x - b.x, z: 2 * r.center.z - b.z });
    Object.assign(c, { x: b.x + ((r.center.x - b.x) * 2) / d, z: b.z + ((r.center.z - b.z) * 2) / d, cast: 0, until: 0 });
    Object.assign(c, { input: { ...neutral(), keys: key.cast }, lastInput: r.z.t });
    r.step();
    const hit = c.warn;
    expect(hit).toBeGreaterThan(r.z.t);
    advance(r, hit);
    spots.push(b.hp);
  }
  expect(spots).toEqual(Array(24).fill(278));
});
it('counts a clean win over somebody who fought back, and voids one over somebody who never moved', () => {
  for (const active of [true, false]) {
    const r = spar(),
      a = r.z.people.get('a')!,
      b = r.z.people.get('b')!;
    advance(r, r.begins);
    if (active) {
      Object.assign(b, { input: { ...neutral(), keys: key.cast }, lastInput: r.z.t });
      r.step();
      advance(r, b.warn - 5);
      Object.assign(a, { input: { ...neutral(), keys: key.slash }, lastInput: r.z.t });
      advance(r, r.z.t + 30);
      expect(a.hp).toBe(300);
    }
    b.hp = 22;
    Object.assign(a, { input: { ...neutral(), keys: key.cast }, lastInput: r.z.t, until: 0 });
    r.step();
    advance(r, a.warn);
    expect(b.hp).toBe(0);
    expect(r.aborted).toBe(!active);
    expect(r.result?.winner).toBe(active ? 0 : undefined);
  }
});
it('lets somebody who closed invitations still use their own, and drops one after a block', () => {
  for (const flags of [false, true]) {
    const { seats, vs, act } = fight();
    seats.get('a')!.p.hero.journey!.friends!.quiet = true;
    expect(() => act('b', 'invite:slash:a')).toThrow('Không thể giao đấu');
    act('a', flags ? 'open:slash' : 'invite:slash:b');
    act('b', flags ? 'open:pierce' : 'accept:crush:a');
    expect(vs.playing('a') && vs.playing('b')).toBe(true);
  }
  const { seats, vs, act, tick } = fight();
  act('a', 'invite:slash:b');
  seats.get('b')!.p.hero.journey!.friends!.blocks.push({ id: 'a', name: 'a' });
  tick();
  expect(vs.view('b', {} as Frame).challenge?.from).toBeUndefined();
  act('c', 'invite:slash:b');
  expect(vs.view('b', {} as Frame).challenge?.from?.id).toBe('c');
  expect(() => act('c', 'invite:slash:d', ['c', 'd'])).toThrow('Cùng tổ');
});
it('gives a war medal once a day for the same rivals and none when no lamp was held', () => {
  const h = hero('a'),
    day = 86400000;
  const war = (score: [number, number]): Match => ({
    id: randomUUID(),
    war: true,
    members: ids.map((id) => ({ id, name: id })),
    winner: score[0] === score[1] ? null : 0,
    score,
    objectives: score,
    duration: 600,
  });
  const medals = (m: Match, now: number) => {
    battleReceipt(h, 'a', m, now);
    return h.journey!.record!.medals;
  };
  expect(medals(war([0, 0]), day)).toBe(0);
  expect(medals(war([3, 1]), day + 1)).toBe(1);
  expect(medals(war([3, 1]), day + 3600000)).toBe(1);
  expect(h.journey!.record!.count).toBe(3);
  expect(medals(war([3, 1]), 2 * day + 7200000)).toBe(2);
});
/** A guild war on the shore between a, b and c, d, with the substitutes `e` and `f` unless the list is an old one. */
const war = (subs: Banner['subs'] | null = ['e', 'f'], ready = ids) => {
  const z = new Zone('shore', 'war'),
    w = banner();
  if (subs) w.subs = subs;
  const seats = new Map(
    [...ids, 'e', 'f'].map((id) => {
      const p = z.join(id, hero(id), origin);
      p.session = true;
      const side = 'abe'.includes(id) ? 0 : 1;
      if (ids.includes(id)) p.hero.journey!.record!.banner = w;
      p.hero.journey!.friends!.guild = { id: w.guilds[side], rank: 1, since: 0 };
      return [id, { p, parked: undefined as Fighter | undefined, interest: new Interest(), frozen: '' }];
    }),
  );
  const said: string[] = [];
  const vs = new Versus(z, seats, (id, note) => said.push(id + ': ' + textOf(note)));
  const act = (id: string, cmd: string) => vs.action(id, 'vs:' + cmd, []);
  const tick = (n = 1) => {
    while (n--) {
      z.t++;
      vs.step();
    }
  };
  const see = (id: string) => vs.view(id, {} as Frame);
  for (const id of ready) act(id, 'war:slash:desk');
  /** To a second of the match. The first half ends at 300, the second begins at 330. */
  const until = (second: number) => tick((5 + second) * HZ - (z.t - start));
  const start = z.t;
  const match = () => z.settlements[0]?.match;
  return { z, seats, vs, act, tick, see, said, until, match, w };
};
it('rechecks membership at the final confirmation, even after the demoted starter readied up', () => {
  const { seats, vs, act, tick, z } = war(null, ids.slice(0, 3));
  const guild = seats.get('b')!.p.hero.journey!.friends!.guild!;
  Object.assign(guild, { rank: 0, trial: Date.now() + 86400000 });
  expect(() => act('d', 'war:slash')).toThrow();
  expect(vs.busy).toBe(false);
  expect(z.settlements).toHaveLength(0);
  tick();
  Object.assign(guild, { rank: 1, since: Date.now() });
  expect(() => act('b', 'war:slash')).toThrow();
  guild.since -= 72 * 3600000;
  act('b', 'war:slash');
  if (!vs.busy) act('d', 'war:slash');
  expect(vs.busy).toBe(true);
});
it('rechecks the standing of a substitute after joining the bench', () => {
  const { seats, vs, act, until, tick, see } = war();
  act('e', 'sub:pierce');
  const guild = seats.get('e')!.p.hero.journey!.friends!.guild!;
  Object.assign(guild, { rank: 0, trial: Date.now() + 86400000 });
  tick();
  expect(see('e').challenge?.sub?.ready).not.toBe(true);
  expect(() => act('e', 'sub:pierce')).toThrow();
  until(301);
  expect(() => act('a', 'yield')).toThrow();
  expect(vs.playing('e')).toBe(false);
});
it('plays two halves with a break in between, where the score stays and nothing counts', () => {
  const r = spar(banner()),
    [a, , c] = ids.map((id) => r.z.people.get(id)!),
    lamp = r.view('a').lights[0];
  const { from, until } = r.pause!;
  expect([from - r.begins, until - from, r.end - until].map((t) => t / HZ)).toEqual([
    warTimes.half,
    warTimes.rest,
    warTimes.half,
  ]);
  expect(r.view('a')).toMatchObject({ count: 5, left: 605 });
  advance(r, r.begins);
  const keep = () => Object.assign(a, { x: lamp.x, z: lamp.z });
  keep();
  advance(r, from - 1);
  c.hp = 40;
  expect([r.score, r.view('a').left]).toEqual([[29, 0], 301]);
  advance(r, from + 1);
  // The last ten seconds count, then all stand where they began, whole again.
  expect(r.score).toEqual([30, 0]);
  expect(c.hp).toBe(300);
  expect(a.x).toBe(r.center.x - 9);
  expect(r.view('a')).toMatchObject({ count: 30, left: 300, rest: {} });
  keep();
  a.input = { ...neutral(), x: 1, keys: key.cast };
  a.lastInput = r.z.t;
  advance(r, until - 1);
  expect(r.score).toEqual([30, 0]);
  expect([a.x, a.warn]).toEqual([lamp.x, 0]);
  advance(r, until + 1);
  expect(r.view('a')).toMatchObject({ count: 0, left: 300, rest: undefined });
  advance(r, until + 10 * HZ);
  expect(r.score).toEqual([31, 0]);
  advance(r, r.end);
  expect(r.result).toMatchObject({ winner: 0, duration: 600 });
  expect(r.result).not.toHaveProperty('subs');
  expect(r.result).not.toHaveProperty('lost');
});
it('goes on when somebody is gone and lets the substitute take the place in the break only', () => {
  const { z, seats, vs, act, tick, see, said, until, match } = war();
  expect(see('e').challenge).toMatchObject({ sub: { ready: false, left: 305 } });
  expect(said.filter((s) => s.includes('đứng chờ')).map((s) => s[0])).toEqual(['e', 'f']);
  act('e', 'sub:pierce:touch');
  expect(see('e').challenge).toMatchObject({ sub: { ready: true } });
  until(20);
  expect(() => act('a', 'yield')).toThrow('nghỉ giữa hiệp');
  seats.get('b')!.p.session = false;
  tick(31 * HZ);
  // Gone, and nobody comes in before the break.
  expect([vs.playing('b'), vs.playing('e'), vs.playing('a')]).toEqual([false, false, true]);
  expect(said).toContain('a: Đội thiếu một người · Người thay vào khi nghỉ giữa hiệp');
  expect(match()).toBeUndefined();
  until(299);
  expect(vs.playing('e')).toBe(false);
  until(301);
  expect(vs.playing('e')).toBe(true);
  expect(see('a').duel!.opponents).toEqual(['c', 'd']);
  expect(see('c').duel!.opponents).toEqual(['a', 'e']);
  expect(vs.zone('e')!.people.get('e')).toMatchObject({ hp: 300, x: vs.zone('e')!.people.get('a')!.x });
  expect(z.people.has('e')).toBe(false);
  // Whoever is gone cannot come back.
  seats.get('b')!.p.session = true;
  expect(() => act('b', 'sub:slash')).toThrow();
  until(631);
  expect(match()).toBeUndefined();
  act('c', 'leave');
  const m = match()!;
  expect(m).toMatchObject({
    members: ids.map((id) => ({ id })),
    subs: [{ id: 'e', name: 'e', side: 0 }],
    lost: ['b'],
    forfeited: 'c',
    winner: 0,
  });
  m.score = [9, 2];
  const receipts = [...ids, 'e'].map((id) => {
    const h = hero(id),
      text = textOf(battleReceipt(h, id, m, 1000)),
      { medals, count, last } = h.journey!.record!;
    const met = [last[0].opponent, ...(last[0].others ?? [])];
    return [text.split(' · ')[1], medals, count, met.map((p) => p.id).join('')];
  });
  expect(receipts).toEqual([
    ['Thắng', 1, 1, 'cd'],
    ['Rút lui', 0, 0, 'cd'],
    ['Rút lui', 0, 0, 'abe'],
    ['Thua', 1, 1, 'abe'],
    ['Thắng', 1, 1, 'cd'],
  ]);
  expect(z.people.size).toBe(6);
});
it('changes a tired fighter for the substitute, or one without a connection at the end of the break', () => {
  const { z, seats, vs, act, see, until, match } = war();
  Object.assign(seats.get('e')!.p, { calling: 'fist', weapon: 'sun' });
  act('e', 'sub:slash');
  act('f', 'sub:crush');
  until(301);
  seats.get('d')!.p.session = false;
  expect(see('a').duel!.rest).toEqual({ bench: 'e', gone: undefined });
  const seat = seats.get('b')!.parked!;
  act('b', 'yield');
  expect(seats.get('b')!.p).toBe(seat);
  expect([vs.playing('b'), vs.playing('e')]).toEqual([false, true]);
  // In the calling and with the weapon of the world outside.
  expect(seats.get('e')!.p).toMatchObject({ calling: 'fist', weapon: 'sun', max: 300 });
  // One substitute for each side, and nobody leaves twice.
  expect(see('a').duel!.rest!.bench).toBeUndefined();
  expect(() => act('a', 'yield')).toThrow();
  // d still has the break to come back.
  expect(vs.playing('f')).toBe(false);
  until(330);
  expect([vs.playing('d'), vs.playing('f')]).toEqual([false, true]);
  act('f', 'leave');
  // Not a loss of the ones who made room.
  expect(match()).toMatchObject({ forfeited: 'f', winner: 0, subs: [{ id: 'e', calling: 'fist' }, { id: 'f' }] });
  expect(match()).not.toHaveProperty('lost');
  expect(z.people.size).toBe(6);
});
it('brings a substitute of every calling in as they are, and gives them back the same', () => {
  for (const [calling, weapon, does, lands] of [
    ['sword', 'mist', 'cast', 'cast'],
    ['fist', 'sun', 'rush', 'palm'],
    ['seal', 'pearl', 'inscribe', 'pulse'],
  ] as const) {
    const { z, seats, vs, act, see, until, match } = war(),
      outside = seats.get('e')!.p;
    Object.assign(outside, { calling, weapon });
    act('e', 'sub:slash');
    until(301);
    act('b', 'yield');
    const e = seats.get('e')!.p;
    expect(e, calling).not.toBe(outside);
    expect(e, calling).toMatchObject({ calling, weapon, hp: 300, max: 300 });
    until(331);
    // The second button is their own as well.
    const c = seats.get('c')!.p,
      field = vs.zone('e')!;
    Object.assign(c, { x: e.x + 4, z: e.z });
    Object.assign(e, { input: { ...neutral(), keys: key.cast }, lastInput: field.t });
    const done = new Set<string>();
    for (let i = 0; i < 45; i++) {
      until(331 + (i + 1) / HZ);
      done.add(e.anim);
    }
    expect([...done], calling).toContain(does);
    expect(field.events.map((x) => x.type), calling).toContain(lands);
    expect(c.hp, calling).toBeLessThan(300);
    act('e', 'leave');
    expect(match()!.subs, calling).toEqual([
      { id: 'e', name: 'e', side: 0, ...(calling !== 'sword' && { calling }) },
    ]);
    expect(seats.get('e')!.p).toBe(outside);
    expect(z.people.get('e')).toMatchObject({ calling, weapon });
    expect(see('e').duel).toBeUndefined();
  }
});
it('ends a war whose empty place nobody took: the short side concedes, and if both are short nobody wins', () => {
  const one = war();
  one.until(20);
  one.seats.get('b')!.p.session = false;
  one.until(329);
  expect(one.match()).toBeUndefined();
  one.until(331);
  expect(one.match()).toMatchObject({ winner: 1, forfeited: 'b', lost: ['b'] });
  const both = war();
  both.until(20);
  for (const id of ['b', 'd']) both.seats.get(id)!.p.session = false;
  both.until(331);
  expect(both.vs.busy).toBe(false);
  expect(both.match()).toBeUndefined();
  expect(both.said).toContain('a: Trận đã hủy · Không tính kết quả');
  // The second one of a side is more than a substitute can make up for.
  const two = war();
  two.until(20);
  two.seats.get('b')!.p.session = false;
  two.until(60);
  two.seats.get('a')!.p.session = false;
  two.until(120);
  expect(two.match()).toMatchObject({ winner: 1, forfeited: 'a', lost: ['b'] });
});
it('plays an appointment of the release before as it was: whoever is gone for thirty seconds has conceded', () => {
  const { seats, act, until, match } = war(null);
  expect(() => act('e', 'sub:slash')).toThrow('chưa mở');
  until(20);
  seats.get('b')!.p.session = false;
  until(51);
  expect(match()).toMatchObject({ winner: 1, forfeited: 'b' });
  expect(match()).not.toHaveProperty('lost');
});
it('keeps a substitute out who has a block with somebody on the field, plays elsewhere or is in another guild', () => {
  const { seats, act, vs, until } = war();
  const e = seats.get('e')!.p,
    guild = e.hero.journey!.friends!.guild!;
  e.hero.journey!.friends!.blocks.push({ id: 'c', name: 'c' });
  expect(() => act('e', 'sub:slash')).toThrow('Không thể vào');
  e.hero.journey!.friends!.blocks = [];
  guild.id = 'other';
  expect(() => act('e', 'sub:slash')).toThrow('Không thể vào');
  guild.id = 'a';
  expect(() => act('f', 'sub:kick')).toThrow('Chọn họ kiếm');
  act('e', 'sub:slash');
  // A block that comes later.
  seats.get('d')!.parked!.hero.journey!.friends!.blocks.push({ id: 'e', name: 'e' });
  until(301);
  expect(() => act('b', 'yield')).toThrow();
  expect([vs.playing('b'), vs.playing('e')]).toEqual([true, false]);
  // Walking away from the dock ends the wait.
  seats.get('d')!.parked!.hero.journey!.friends!.blocks = [];
  Object.assign(e, { x: 0, z: 0 });
  until(302);
  expect(() => act('b', 'yield')).toThrow();
});
it('leaves a substitute on the bench who has begun something else since the last tick, also behind a save', () => {
  const w: Banner = { ...banner(), subs: ['e', null] };
  const said: string[] = [];
  const region = new Region({ area: 'shore', limit: 5, saved: null }, (e) => {
    if (e.op === 'notice') said.push(e.id + ': ' + e.message);
  });
  const seats = [...ids, 'e'].map((id) => {
    const h = hero(id);
    h.quests.push(expeditions.kiln.need);
    if (id !== 'e') h.journey!.record!.banner = w;
    h.journey!.friends!.guild = { id: w.guilds['abe'.includes(id) ? 0 : 1], rank: 1, since: 0 };
    // Within reach of the dummy and of the dock.
    const place = { ...initial(), ...(id === 'e' ? offset(places.dummy, 0, 2) : origin) };
    return { id, hero: h, receipt: '', place, epoch: 'e', connected: true };
  });
  region.handle({ op: 'join', seats });
  const { versus, dojo, rooms, zone } = region;
  const act = (id: string, arg: string) =>
    region.handle({ op: 'action', id, request: { op: 'action', arg, id: arg, epoch: 'e', seq: 1, version: 0 } });
  const step = (n: number) => {
    while (n--) {
      region.step();
      region.handle({ op: 'settled' });
    }
  };
  for (const id of ids) act(id, 'vs:war:slash');
  step((5 + warTimes.half) * HZ + 2);
  const e = zone.people.get('e')!;
  const busy = {
    'study:0': () => !!dojo.active('e'),
    'run:kiln:0:solo:blade:vi': () => rooms.occupied('e'),
  };
  for (const [arg, on] of Object.entries(busy))
    for (const saving of [false, true]) {
      act('e', 'vs:sub:slash');
      step(1);
      expect(versus.view('a', {} as Frame).duel!.rest!.bench).toBe('e');
      if (saving) {
        // Asked for while a win is being written, both are answered at once when it is done.
        zone.settlements.push({ grants: {}, passage: {} as never });
        region.step();
      }
      act('e', arg);
      act('b', 'vs:yield');
      expect(on()).toBe(!saving);
      region.handle({ op: 'settled' });
      expect([on(), versus.playing('b'), versus.playing('e')]).toEqual([true, true, false]);
      expect(said.at(-1)).toContain('b: Chỉ nhường chỗ');
      act('e', arg.startsWith('study') ? 'study:stop' : 'run:leave');
      expect(zone.people.get('e')).toBe(e);
      step(1);
    }
  // Without a connection there is nobody to bring in either.
  act('e', 'vs:sub:slash');
  region.handle({ op: 'presence', id: 'e', epoch: 'e', connected: false });
  act('b', 'vs:yield');
  region.handle({ op: 'presence', id: 'e', epoch: 'e', connected: true });
  expect([versus.playing('b'), versus.playing('e')]).toEqual([true, false]);
  act('e', 'vs:sub:slash');
  act('b', 'vs:yield');
  expect([versus.playing('b'), versus.playing('e')]).toEqual([false, true]);
  region.ask({ op: 'flush' });
  expect(zone.people.get('e')).toBe(e);
});
it('stops every match without a result when the region closes, and brings everybody to the dock', () => {
  const { z, seats, vs, act, until } = war();
  act('e', 'sub:slash');
  until(100);
  vs.close();
  expect(vs.busy).toBe(false);
  expect(z.settlements).toHaveLength(0);
  for (const id of ids) {
    expect(seats.get(id)!.parked).toBeUndefined();
    expect(distance(seats.get(id)!.p, origin)).toBeCloseTo(2);
    expect(z.people.get(id)).toBe(seats.get(id)!.p);
  }
  const duel = fight();
  duel.act('a', 'open:slash');
  duel.act('b', 'open:slash');
  duel.tick(10 * HZ);
  duel.vs.close();
  expect(duel.z.settlements).toHaveLength(0);
  expect(distance(duel.seats.get('a')!.p, origin)).toBeCloseTo(2);
});
it.skipIf(!process.env.WORLD_TEST_DB)(
  'stores one match and grants one cosmetic credit per pair per day across restarts',
  () =>
    isolated(async (current, reopen, admin) => {
      const players = await Promise.all(
        ['Vân', 'Lâm'].map(async (name) => {
          const token = await current().create(name);
          return { token, name, id: (await current().lookup(token)).id };
        }),
      );
      const match: Match = {
        id: randomUUID(),
        members: players.map(({ name, id }) => ({ name, id })),
        winner: 1,
        war: false,
        score: [200, 270],
        objectives: [0, 0],
        duration: 120,
      };
      const settle = () => current().settle({ grants: {}, match }, 1000);
      await settle();
      await reopen();
      await settle();
      expect((await admin.query('SELECT * FROM world_match')).rows).toHaveLength(1);
      match.id = randomUUID();
      await settle();
      for (const p of players) {
        const h = (await current().lookup(p.token)).hero;
        expect(h.journey!.record).toMatchObject({ medals: 1, count: 2 });
        expect(h.xp).toBe(0);
      }
    }),
);
it.skipIf(!process.env.WORLD_TEST_DB)('locks two signed rosters, refuses young members and counts a flag only once', () =>
  isolated(async (current, reopen, admin) => {
    const party = await Promise.all(
      ['Thành', 'Lam', 'Lan', 'Mộc'].map(async (name) => {
        const token = await current().create(name),
          { id } = await current().lookup(token);
        await current().command(id, 'link', 'link', 0, (h) => {
          h.linked = true;
          h.quests.push('lake');
          return '';
        });
        return { token, id, name };
      }),
    );
    async function call(i: number, cmd: string) {
      const p = party[i];
      return current().hall({
        id: p.id,
        cmd,
        dock: [p.id],
        near: [],
        key: randomUUID(),
        version: (await current().lookup(p.token)).hero.version,
      });
    }
    const [a, b] = await Promise.all([call(0, 'guild:create:0:Mưa Thu'), call(2, 'guild:create:1:Mưa Xuân')]);
    const g = a.view!.guild!.id,
      k = b.view!.guild!.id;
    await call(1, 'guild:apply:' + g);
    await call(3, 'guild:apply:' + k);
    await call(0, 'guild:accept:' + party[1].id);
    await call(2, 'guild:accept:' + party[3].id);
    const first = (await call(0, 'war:invite:' + k + ':5')).view!.war!;
    await call(2, 'war:accept:' + first.id);
    await expect(call(0, 'war:sign:' + first.id)).rejects.toThrow();
    const data = (await admin.query('select state from world_hall')).rows[0].state;
    for (const x of data.guilds)
      for (const member of x.members)
        for (const at of ['since', 'trial']) if (member[at]) member[at] -= 86400000 * 4;
    await admin.query('update world_hall set state=$1', [data]);
    const banners = async () => {
      const heroes = await Promise.all(party.map(async (p) => (await current().lookup(p.token)).hero));
      return heroes.map((h) => h.journey?.record?.banner?.squads.flat());
    };
    const names = party.map((p) => p.id);
    for (let i = 0; i < 4; i++) await call(i, 'war:sign:' + first.id);
    expect(await banners()).toEqual([names, names, names, names]);
    // Whoever takes the name back is gone from everybody's banner, and may sign again.
    await call(1, 'war:withdraw:' + first.id);
    const rest = names.filter((id) => id !== party[1].id);
    expect(await banners()).toEqual([rest, undefined, rest, rest]);
    await expect(call(1, 'war:withdraw:' + first.id)).rejects.toThrow('Chưa đăng ký');
    await call(1, 'war:sign:' + first.id);
    // Only a deputy may call it off, and then nobody stays signed to it.
    await expect(call(1, 'war:cancel:' + first.id)).rejects.toThrow('Trận đã chốt');
    await call(2, 'war:cancel:' + first.id);
    expect(await banners()).toEqual([undefined, undefined, undefined, undefined]);
    await expect(call(0, 'war:sign:' + first.id)).rejects.toThrow('Lịch đấu đã thay đổi');
    const w = (await call(0, 'war:invite:' + k + ':5')).view!.war!;
    await call(2, 'war:accept:' + w.id);
    for (let i = 0; i < 4; i++) await call(i, 'war:sign:' + w.id);
    await expect(call(0, 'guild:expel:' + party[1].id)).rejects.toThrow();
    for (const p of party)
      expect((await current().lookup(p.token)).hero.journey?.record?.banner?.squads.flat()).toEqual(party.map((a) => a.id));
    const m: Match = {
      id: w.id,
      war: true,
      guilds: w.guilds,
      score: [1, 4],
      objectives: [1, 4],
      members: party.map(({ id, name }) => ({ id, name })),
      winner: 1,
      duration: 600,
    };
    await current().settle({ grants: {}, match: m }, 40000);
    await reopen();
    await current().settle({ grants: {}, match: m }, 40000);
    const state = (await admin.query('select state from world_hall')).rows[0].state;
    expect(state.guilds.find((g: { id: string }) => g.id === k).flags).toBe(1);
    expect(state.wars).toEqual([]);
    for (const p of party) expect((await current().lookup(p.token)).hero.journey?.record?.banner).toBeUndefined();
  }),
);
