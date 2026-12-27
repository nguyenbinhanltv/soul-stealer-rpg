import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { WorldWorkshop } from '../../src/ui/WorldWorkshop';
import { freshHero, craft, resolveHero, grant, type Hero } from '../../src/world/build';
import { features, unlock, journeyCommand, applyField } from '../../src/world/journey';
import {
  applied,
  credit,
  deposits,
  linePrice,
  nodesAt,
  restLeft,
  tariff,
  syncBench,
  upgrade,
  lot,
  add,
  usedBy,
  capacity,
  total,
  techniques,
  wideHelps,
  work,
  type Material,
} from '../../src/world/workshop';
import { HZ, key } from '../../src/world/protocol';
import { constrain, distance, lakePlaces, marks, offset, places, pt } from '../../src/world/shore';
import { Zone, equip } from '../../src/world/zone';
import { Region, type RegionEvent } from '../../server/world/region';
import { WorldStore, initial } from '../../server/world/store';
import { isolated } from './isolated';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
const forge = { ...places.forge, area: 'shore' as const };
function seed(h: Hero, xp = 73200) {
  h.xp = xp;
  h.ash = 10000;
  h.owned.push('sun', 'coal', 'link');
  for (const p of h.presets) {
    p.weapon = 'sun';
    p.charm = 'coal';
  }
  syncBench(h);
  return 'fixture';
}
function setup(xp = 73200) {
  const h = freshHero('Uyển');
  unlock(h, [...features], 0);
  seed(h, xp);
  const b = h.journey!.bench!;
  const run = (arg: string) => journeyCommand(h, forge, 'shop:' + arg, 100);
  const next = (k: string, op = 'raise', tail = '') =>
    run(op + ':' + k + ':' + b.items.find((x) => x.id === k)!.revision + tail);
  return { h, b, run, next };
}
it('pays only previously unissued stone thresholds, across toggles and combat grants', () => {
  const { h, b } = setup(20315);
  expect(b.issued).toBe(191);
  b.spent = 120;
  unlock(h, [], 0);
  h.xp = 20599;
  unlock(h, [...features], 0);
  expect(b.issued - b.spent).toBe(73);
  grant(h, { kind: 'mob', source: 'kill' });
  expect(b.issued - b.spent).toBe(74);
  expect([0, 1200, 1299, 1300, 73200].map(credit)).toEqual([0, 0, 0, 1, 720]);
});
it('uses the nine published prices, independent of the realm cap, with no HP exploit or compound growth', () => {
  const { h, b, next, run } = setup();
  const base = resolveHero(h);
  const p = new Zone('shore', 'abc').join('u', structuredClone(h));
  const hp = p.hp;
  for (let i = 0; i < 4; i++) run('buy:blank:10');
  run('buy:blank:5');
  for (const id of ['sun', 'coal']) {
    for (let n = 1; n <= 9; n++) {
      if (n === 3 && !b.learned) {
        expect(() => next(id)).toThrow(/Học/);
        run('lesson:blank');
      }
      if (n === 9 && !b.proof) {
        expect(() => next(id)).toThrow(/hình nhân/);
        applyField(h, { kind: 'temper', id: 'u', source: 'lesson' });
      }
      next(id);
      expect(b.items.find((i) => i.id === id)!.level).toBe(n);
    }
    expect(() => next(id)).toThrow();
  }
  expect(b.spent).toBe(720);
  expect(h.ash).toBe(10000 - 8640 - 675);
  expect(total(b, 'blank')).toBe(3);
  expect(resolveHero(h).power).toBeCloseTo(base.power * 1.045);
  expect(resolveHero(h).max).toBe(Math.round(base.max * 1.09));
  expect(usedBy(b, 'sun')).toEqual([0, 1, 2]);
  equip(p, h);
  expect(p.hp).toBe(hp);
  for (let t = 0; t < 10; t++) syncBench(h);
  expect(b.items).toHaveLength(2);
  expect(resolveHero(h).power).toBeCloseTo(base.power * 1.045);
  next('sun', 'line', ':1:wide');
  next('sun', 'switch', ':1');
  expect(applied(h).wide).toBe(true);
  craft(h, 'preset-1');
  expect(applied(h).wide).toBe(false);
  unlock(h, ['realm'], 0);
  expect(resolveHero(h)).toEqual(base);
  unlock(h, [...features], 0);
  expect(applied(h).weapon).toBe(9);
});
it('binds stock per output, charges only full batches and never gives tradeable bought ore', () => {
  const { h, b, run } = setup();
  add(b, 'ore', 13, false);
  add(b, 'ore', 7, true);
  add(b, 'reed', 8, false);
  add(b, 'reed', 2, true);
  const clone = structuredClone(h);
  run('make:8:10');
  for (let i = 0; i < 10; i++) work(clone, forge, 'make:8:1', 0);
  expect(clone.journey!.bench).toEqual(b);
  expect(lot(b, 'blank')).toEqual({ free: 6, bound: 4 });
  expect(() => run('make:8:1')).toThrow();
  expect(b.skill[2]).toBe(10);
  run('buy:ore:10');
  expect(lot(b, 'ore')).toEqual({ free: 0, bound: 10 });
  expect(techniques).toHaveLength(12);
  for (const [i, t] of techniques.entries())
    for (const mat of Object.keys(t.cost)) expect(techniques.findIndex((a) => a.id === mat)).toBeLessThan(i);
  expect(() => run('make:8:0')).toThrow();
  expect(() => run('make:8:11')).toThrow();
});
it('uses independent node cooldowns and rejects foreign positions, locked recipes, moved items and protected duplicates', () => {
  const { b, next, h, run } = setup(),
    other = setup();
  const gather = (h: Hero, t: number) => work(h, { ...places.shrine, area: 'shore' }, 'gather:5', t);
  gather(h, 1000);
  gather(other.h, 1000);
  expect(() => gather(h, 2000)).toThrow();
  expect(() => run('gather:5')).toThrow();
  gather(h, 301000);
  expect(b.skill[1]).toBe(2);
  expect(() => run('learn:1:1')).toThrow();
  expect(() => run('make:5:1')).toThrow();
  run('buy:blank:10');
  next('sun', 'copy');
  next('r1', 'equip');
  expect(() => next('r1', 'melt')).toThrow();
  next('sun', 'equip');
  next('r1', 'protect');
  expect(() => next('r1', 'melt')).toThrow();
  next('r1', 'protect');
  next('r1', 'melt');
  expect(total(b, 'blank')).toBe(8);
  expect(() => run('melt:r1:4')).toThrow();
  expect(() => next('sun', 'melt')).toThrow();
  expect(() => run('raise:sun:0')).toThrow();
  expect(upgrade(h, b.items[0]).crystals).toBe(2);
});
it('puts the same copy and engraving back on when a weapon or charm is changed and changed back', () => {
  const { h, b, next, run } = setup();
  add(b, 'blank', 100, false);
  b.learned = true;
  next('sun', 'copy');
  for (let i = 0; i < 6; i++) next('r1');
  next('r1', 'equip');
  next('r1', 'line', ':1:wide');
  next('r1', 'switch', ':1');
  craft(h, 'mist');
  expect(b.refs[0].weapon).toEqual({ id: 'mist', line: 0 });
  craft(h, 'sun');
  expect(b.refs[0].weapon).toEqual({ id: 'r1', line: 1 });
  expect(applied(h)).toMatchObject({ weapon: 6, wide: true });
  // The other sets keep their own choice, and two pieces of one model keep an engraving each.
  expect(b.refs.slice(1).map((r) => r.weapon?.id)).toEqual(['sun', 'sun']);
  next('sun', 'equip');
  expect(applied(h).weapon).toBe(0);
  next('r1', 'equip');
  expect(applied(h).wide).toBe(true);
  // A saved page takes the piece off as well.
  journeyCommand(h, forge, 'merit:spare:save', 0);
  craft(h, 'mist');
  journeyCommand(h, forge, 'merit:spare:swap', 0);
  next('r1', 'switch', ':0');
  journeyCommand(h, forge, 'merit:spare:swap', 0);
  craft(h, 'sun');
  expect(b.refs[0].weapon).toEqual({ id: 'r1', line: 0 });
  // A save from before the list existed gets its best piece, and a melted one is forgotten.
  craft(h, 'mist');
  const old = structuredClone(h);
  delete old.journey!.bench!.past;
  craft(old, 'sun');
  expect(applied(old).weapon).toBe(6);
  next('r1', 'melt');
  craft(h, 'sun');
  expect(b.refs[0].weapon).toEqual({ id: 'sun', line: 0 });
  expect(() => run('raise:r1:9')).toThrow();
});
it('widens and softens nothing but the sweep of Đột phá II, and the forge says so beside the offer', () => {
  const armed = (wide: boolean, form: boolean, sweep: boolean) => {
    const { h, b } = setup();
    h.owned.push('anchor');
    if (form) h.owned.push('form');
    h.presets[0].sweep = sweep;
    Object.assign(b.items.find((i) => i.id === 'sun')!, { level: 3, lines: [wide ? 'wide' : 'plain'] });
    expect(applied(h).wide).toBe(wide);
    return h;
  };
  /** What the brute loses to one cut of the combo at this distance, straight ahead or behind. */
  const cut = (h: Hero, combo: number, d: number, angle = 0) => {
    const z = new Zone('shore', 'edge');
    z.mobs.clear();
    z.t = 1000;
    const p = z.join('u', h, pt(-30, -10));
    Object.assign(p, { auto: false, combo: combo - 1, comboUntil: z.t + 60, face: 0 });
    p.input.keys = key.slash;
    const m = z.spawn('brute', offset(p, angle, d));
    m.next = Infinity;
    for (let i = 0; i < HZ; i++) {
      // It stays where it is, and is out of reach of the hand that would turn the cut towards it.
      Object.assign(m, offset(p, i > 2 ? angle : 0, i > 2 ? d : 6));
      p.lastInput = z.t;
      z.step();
    }
    expect(p.combo).toBe(combo);
    return m.max - m.hp;
  };
  const plain = armed(false, true, true),
    wide = armed(true, true, true),
    full = 15 * 1.65 * (resolveHero(wide).power / 100);
  expect([cut(plain, 3, 2), cut(wide, 3, 2)]).toEqual([Math.round(full), Math.round(full * 0.95)]);
  expect(cut(wide, 3, 2)).toBeLessThan(cut(plain, 3, 2));
  for (const angle of [0, Math.PI]) {
    expect([3, 3.05, 3.2, 3.3].map((d) => cut(plain, 3, d, angle) > 0)).toEqual([true, false, false, false]);
    expect([3, 3.05, 3.2, 3.3].map((d) => cut(wide, 3, d, angle) > 0)).toEqual([true, true, true, false]);
  }
  const page = (h: Hero) => {
    const self = { ...places.forge },
      frame = { area: 'shore', combat: false, dead: 0 };
    return renderToStaticMarkup(createElement(WorldWorkshop, { hero: h, frame, self, track() {}, send() {} } as never));
  };
  const useless = 'Chưa có tác dụng với bộ này';
  for (const form of [false, true])
    for (const sweep of [false, true]) {
      const [a, b] = [false, true].map((on) => armed(on, form, sweep));
      const rows = (h: Hero) =>
        [1, 2, 3].flatMap((n) => [2, 3.2, 3.8].flatMap((d) => [0, Math.PI].map((angle) => cut(h, n, d, angle))));
      const changes = JSON.stringify(rows(a)) !== JSON.stringify(rows(b));
      expect(changes).toBe(form && sweep);
      expect(wideHelps(b)).toBe(changes);
      for (const h of [a, b]) {
        expect(page(h)).toContain('Lưỡi rộng chỉ đổi nhát quét của Đột phá II.');
        expect(page(h).includes(useless)).toBe(!changes);
      }
    }
});
it('gives the first engraving of each slot, takes one off for nothing and charges for later ones', () => {
  const { h, b, next } = setup();
  add(b, 'blank', 100, false);
  add(b, 'inscription', 1, false);
  b.learned = true;
  for (let i = 0; i < 6; i++) next('coal');
  const sun = b.items.find((i) => i.id === 'sun')!,
    coal = b.items.find((i) => i.id === 'coal')!;
  h.ash = 0;
  expect(linePrice(b, coal, 0, 'light')).toBe('free');
  next('coal', 'line', ':0:light');
  next('coal', 'line', ':0:plain');
  next('coal', 'line', ':1:light');
  expect(total(b, 'inscription')).toBe(1);
  expect(linePrice(b, coal, 0, 'light')).toBe('paper');
  next('coal', 'line', ':0:light');
  expect(total(b, 'inscription')).toBe(0);
  next('coal', 'line', ':0:plain');
  expect(() => next('coal', 'line', ':0:light')).toThrow('Cần một bản khắc hoặc 30 tro');
  h.ash = 30;
  next('coal', 'line', ':0:light');
  expect(h.ash).toBe(0);
  expect(coal.lines).toEqual(['light', 'light']);
  // Engraved before the first one was free. It counts as used, but it was paid for, so taking it off costs nothing.
  Object.assign(sun, { level: 3, lines: ['wide'] });
  next('sun', 'line', ':0:plain');
  expect(linePrice(b, sun, 0, 'wide')).toBe('ash');
});

/** One command on a hero who can do anything, and what it took and gave. */
function rich() {
  const { h, b, run } = setup();
  h.ash = 100000;
  b.learned = b.proof = true;
  b.skill = [200, 200, 200];
  for (const { id } of techniques) b.supply[id] = { free: 40, bound: 40 };
  Object.assign(b.items.find((i) => i.id === 'coal')!, { level: 9, lines: ['plain', 'plain'], carved: [0] });
  b.waiting.push({ id: 'w', model: 'sun', level: 0, revision: 0, guarded: false, bound: true, lines: ['plain'] });
  run('copy:sun:0');
  b.issued = 100000;
  return { h, b, run };
}
type Prepared = [command: string, prepare?: (b: ReturnType<typeof rich>['b']) => void];
const commands: Prepared[] = [
  ...['ore', 'reed', 'blank'].flatMap((k) => [1, 5, 10].map((n): Prepared => ['buy:' + k + ':' + n])),
  ...techniques.flatMap(({ cost }, i) =>
    Object.keys(cost).length
      ? [1, 5, 10].map((n): Prepared => ['make:' + i + ':' + n, (b) => (b.grades = [3, 3, 3])])
      : [],
  ),
  ...[0, 1, 2].flatMap((job) =>
    [1, 2, 3].map((g): Prepared => ['learn:' + job + ':' + g, (b) => (b.grades = [g - 1, g - 1, g - 1])]),
  ),
  ...[0, 1, 2].map((job): Prepared => ['order:' + job + ':0']),
  ...Array.from({ length: 9 }, (_, n): Prepared => [
    'raise:sun:0',
    (b) => (b.items.find((i) => i.id === 'sun')!.level = n),
  ]),
  ['exchange'],
  ['copy:sun:0'],
  ['melt:r1:0'],
  ['take:w'],
  ['protect:r1:0'],
  ['equip:r1:0'],
  ['line:coal:0:1:light'],
  ['line:coal:0:0:light'],
  ['line:coal:0:0:light', (b) => (b.supply.inscription = { free: 0, bound: 0 })],
];
const purse = ({ h, b }: ReturnType<typeof rich>) => ({
  ash: h.ash,
  stones: b.issued - b.spent,
  pieces: b.items.length + b.waiting.length,
  ...Object.fromEntries(techniques.map(({ id }) => [id, total(b, id)])),
});
function bill([command, prepare]: Prepared) {
  const hero = rich();
  prepare?.(hero.b);
  const before: Record<string, number> = purse(hero);
  hero.run(command);
  return Object.entries(purse(hero))
    .filter(([k, n]) => n !== before[k])
    .map(([k, n]) => (n > before[k] ? '+' : '') + (n - before[k]) + ' ' + k)
    .join(' ');
}
it('refuses an order from a page with other prices, and no price changes without a new list', () => {
  // Prices of one piece, one lesson, one step from +0 to +9 and so on. A new line here needs a higher number there.
  const lists: Record<number, string> = {
    1: `-5 ash +1 ore|-5 ash +1 reed|-15 ash +1 blank
      -3 reed +1 reins|-4 reed -1 reins +1 frame|-2 reins -1 frame +1 seat
      -3 ore +1 silver|-2 ore -1 silver +1 gem|-1 silver -1 gem +1 chime
      -1 reed -2 ore +1 blank|-1 ore -1 blank +1 spare|-1 gem -1 spare +1 inscription|-1 frame -1 inscription +1 mold
      -1 reed|-1 reins|-1 frame|-1 ore|-1 silver|-1 gem|-1 blank|-1 spare|-1 inscription|-3 reed|-3 ore|-3 blank
      -24 ash -2 stones -1 blank|-48 ash -4 stones -1 blank|-72 ash -6 stones -1 blank
      -144 ash -12 stones -2 blank|-240 ash -20 stones -2 blank|-336 ash -28 stones -2 blank
      -576 ash -48 stones -4 blank|-1152 ash -96 stones -4 blank|-1728 ash -144 stones -4 blank
      -10 stones +1 blank|-90 ash +1 pieces -3 blank|-1 pieces +1 blank|||||-1 inscription|-30 ash`,
  };
  const single = commands.filter(([command]) => !/^(buy|make).*:(5|10)$/.test(command));
  expect(single.map(bill)).toEqual(lists[tariff].split(/\||\n +/));
  const { h, b, run } = setup();
  const before = structuredClone(h);
  for (const order of ['buy:ore:1', 'copy:sun:0', 'raise:sun:0', 'line:sun:0:0:wide', 'exchange', 'make:8:1'])
    expect(() => run(order + '@' + (tariff + 1))).toThrow('Giá vừa đổi, hãy xem lại');
  expect(h).toEqual(before);
  // What costs nothing still works from there, and so does the page that knows this list.
  run('protect:sun:0@' + (tariff + 1));
  run('buy:ore:1@' + tariff);
  expect(total(b, 'ore')).toBe(1);
});
it('has no chain of purchases, crafting, orders and melting that ends with more than it began', () => {
  const price = (k: Material) => Number(/-(\d+) ash/.exec(bill(['buy:' + k + ':1']))![1]);
  const value = {} as Record<Material, number>;
  for (const { id, cost } of techniques) {
    const ways = ['ore', 'reed', 'blank'].includes(id) ? [price(id)] : [];
    const parts = Object.entries(cost) as [Material, number][];
    if (parts.length) ways.push(parts.reduce((sum, [k, n]) => sum + value[k] * n, 0));
    value[id] = Math.min(...ways);
  }
  // A copy is worth the blank it melts into. Ten stones are worth the blank the smith gives for them.
  const worth = ({ h, b }: ReturnType<typeof rich>) => {
    const sum = (part: 'free' | 'bound') => techniques.reduce((n, { id }) => n + value[id] * lot(b, id)[part], 0);
    const copies = [...b.items, ...b.waiting].filter((i) => i.id !== i.model).length;
    return {
      free: sum('free'),
      all: h.ash + ((b.issued - b.spent + 10 * copies) * value.blank) / 10 + sum('free') + sum('bound'),
    };
  };
  for (const [command, prepare] of commands) {
    const hero = rich();
    prepare?.(hero.b);
    const before = worth(hero);
    hero.run(command);
    const after = worth(hero);
    expect(after.all, command).toBeLessThanOrEqual(before.all);
    expect(after.free, command + ' for sale').toBeLessThanOrEqual(before.free);
  }
});
it('pays an order of practice with skill, once', () => {
  const { b, run } = setup();
  add(b, 'ore', 4, false);
  expect(run('order:1:0')).toContain('+3 công');
  expect(b.skill).toEqual([0, 3, 0]);
  expect(() => run('order:1:0')).toThrow('Đã giao đơn này');
  expect(() => run('order:1:1')).toThrow();
  expect([total(b, 'ore'), b.skill[1], b.orders[1]]).toEqual([1, 3, 1]);
});
it('makes the first blank from three points and raises the first piece with it', () => {
  const { h, b, run } = setup(1400);
  h.ash = 24;
  for (const i of [5, 3, 0]) work(h, { ...marks('shore')[deposits[i].id], area: 'shore' }, 'gather:' + i, 1000);
  run('make:8:1');
  expect(lot(b, 'blank')).toEqual({ free: 1, bound: 0 });
  run('raise:sun:0');
  expect(applied(h).weapon).toBe(1);
  expect([h.ash, b.spent, total(b, 'blank'), total(b, 'ore'), total(b, 'reed')]).toEqual([0, 2, 0, 0, 0]);
  expect(b.skill).toEqual([1, 2, 1]);
});
it('gives both gathering jobs two points in each region, each found alone in both seasons', () => {
  // Waits and open orders are kept by index, so the list only grows at its end.
  expect(deposits.slice(0, 8).map((d) => d.area[0] + d.job + d.id)).toEqual(
    ['s0grove', 's0bridge', 's0camp0', 's1camp6', 's1camp7', 's1shrine', 'l1shrine', 'l1ferry'],
  );
  for (const area of ['shore', 'lake'] as const)
    for (const job of [0, 1])
      expect(deposits.filter((d) => d.area === area && d.job === job).length).toBeGreaterThan(1);
  deposits.forEach((d, i) => {
    const point = marks(d.area)[d.id];
    for (const other of deposits)
      if (other !== d && other.area === d.area)
        expect(distance(point, marks(d.area)[other.id])).toBeGreaterThan(16);
    if (d.area === 'lake') expect(distance(point, lakePlaces.contest)).toBeGreaterThan(24);
    for (const winter of [true, false]) {
      const p = { x: point.x + 1, z: point.z, area: d.area };
      constrain(p, d.area, winter, false);
      expect(nodesAt(p), d.id + winter).toBe(i);
    }
  });
  const { h, b } = setup();
  work(h, { ...lakePlaces.ice, area: 'lake' }, 'gather:8', 1000);
  expect(total(b, 'reed')).toBe(1);
  expect([restLeft(b, 8, 1000), restLeft(b, 8, 55500), restLeft(b, 8, 300001), restLeft(b, 8, 301000)]).toEqual([
    'Còn 5:00',
    'Còn 4:06',
    'Còn 0:01',
    '',
  ]);
  expect(restLeft(b, 9, 1000)).toBe('');
});
it('gathers nothing while fallen, in a fight or out of reach', () => {
  const { h, b } = setup();
  const events: RegionEvent[] = [];
  const region = new Region({ area: 'shore', saved: null, limit: 2 }, (e) => events.push(e));
  const place = { ...initial(), ...places.shrine },
    seat = { id: 'u', hero: h, place, receipt: '', epoch: 'e', connected: true };
  region.handle({ op: 'join', seats: [seat] });
  const p = region.zone.people.get('u')!,
    t = region.zone.t;
  const gather = () => {
    events.length = 0;
    const request = { op: 'action' as const, arg: 'path:shop:gather:5', id: 'k', epoch: 'e', seq: 1, version: 0 };
    region.handle({ op: 'action', id: 'u', request });
    return events.map((e) => (e.op === 'notice' ? e.message : e.op));
  };
  p.dead = t + 60;
  expect(gather()).toEqual(['Hãy hồi sinh trước']);
  p.dead = 0;
  p.combat = t + 60;
  expect(gather()).toEqual(['Hãy thoát giao tranh trước']);
  p.combat = t;
  p.x += 9;
  // The region vouches for the place. The rule is checked with the save, where the wait is kept.
  expect(gather()).toEqual(['command']);
  const far = events[0] as Extract<RegionEvent, { op: 'command' }>;
  expect(() => journeyCommand(h, far.site!, 'shop:gather:5', 1000)).toThrow('Đến gần điểm thu hoạch');
  expect([b.supply, b.skill, b.due]).toEqual([{}, [0, 0, 0], {}]);
  p.x -= 9;
  expect(gather()).toEqual(['command']);
  const near = events[0] as Extract<RegionEvent, { op: 'command' }>;
  journeyCommand(h, near.site!, 'shop:gather:5', 1000);
  expect(total(b, 'ore')).toBe(1);
});
it('retains overflow and allows a single claim', () => {
  const { b, next, run } = setup();
  add(b, 'blank', 100, false);
  for (let i = 0; i < capacity - 1; i++) next('sun', 'copy');
  const id = b.waiting[0].id;
  expect(() => run('take:' + id)).toThrow();
  next('r1', 'melt');
  run('take:' + id);
  expect(b.items).toHaveLength(capacity);
  expect(() => run('take:' + id)).toThrow();
});
const url = process.env.WORLD_TEST_DB;
it.skipIf(!url)('one revision, one item debit and one receipt even across restart and stale devices', async () => {
  const suffix = 'forge_' + randomUUID().replaceAll('-', '');
  const admin = new pg.Client({ connectionString: url });
  await admin.connect();
  await admin.query('CREATE SCHEMA ' + suffix);
  const dsn = new URL(url!);
  dsn.searchParams.set('options', '-c search_path=' + suffix);
  const make = () =>
    new WorldStore(
      dsn.href,
      (e) => {
        throw e;
      },
      'all',
    );
  let db = make();
  try {
    await db.open();
    const token = await db.create('Mưa'),
      id = (await db.lookup(token)).id;
    await db.command(id, 's', 'seed', 0, (h) => seed(h));
    const buy = (req: string) => db.command(id, req, 'path:shop:buy:blank:1', 1, (h) => work(h, forge, 'buy:blank:1', 0));
    const [ok, stale] = await Promise.allSettled([buy('buy'), buy('other')]);
    expect(ok.status).toBe('fulfilled');
    expect(stale.status).toBe('rejected');
    const raise = () => db.command(id, 'r', 'path:shop:raise:sun:0', 2, (h) => work(h, forge, 'raise:sun:0', 0));
    const result = await raise();
    await db.close();
    db = make();
    await db.open();
    const replay = await raise();
    expect(replay.hero).toEqual(result.hero);
    const latest = (await db.lookup(token)).hero;
    expect(latest.ash).toBe(9961);
    expect(latest.journey!.bench!.spent).toBe(2);
    const log = await admin.query('SELECT inventory FROM ' + suffix + '.world_receipt WHERE revision=3');
    expect(log.rows).toHaveLength(1);
    expect(log.rows[0].inventory.items[0].level).toBe(1);
    await expect(
      db.command(id, 'fail', 'x', 3, (h) => {
        work(h, forge, 'buy:blank:1', 0);
        throw Error('lost');
      }),
    ).rejects.toThrow();
    expect((await db.lookup(token)).hero).toEqual(latest);
  } finally {
    await db.close();
    await admin.query('DROP SCHEMA ' + suffix + ' CASCADE');
    await admin.end();
  }
});
it.skipIf(!url)('keeps a harvest cut before or after the save to one piece and one wait, on any later session', () =>
  isolated(async (store, reopen) => {
    const token = await store().create('Trúc'),
      { id } = await store().lookup(token),
      grove = { ...places.grove, area: 'shore' as const };
    await store().command(id, 's', 'seed', 0, (h) => seed(h));
    const gather = (request: string, version: number, now: number, lost = false) =>
      store().command(id, request, 'path:shop:gather:0', version, (h) => {
        const message = journeyCommand(h, grove, 'shop:gather:0', now);
        if (lost) throw Error('lost');
        return message;
      });
    const read = async () => {
      const { hero } = await store().lookup(token),
        b = hero.journey!.bench!;
      return [hero.version, total(b, 'reed'), b.skill[0], b.due[0]];
    };
    await expect(gather('a', 1, 1000, true)).rejects.toThrow('lost');
    expect(await read()).toEqual([1, 0, 0, undefined]);
    const first = await gather('a', 1, 1000);
    await reopen();
    expect((await gather('a', 1, 2000)).message).toBe(first.message);
    await expect(gather('b', 2, 2000)).rejects.toThrow('Chưa đến lượt thu tiếp');
    expect(await read()).toEqual([2, 1, 1, 301000]);
    await gather('b', 2, 301000);
    expect(await read()).toEqual([3, 2, 2, 601000]);
  }),
);
it.skipIf(!url)('claims a waiting piece and melts one only once when each request is sent again after a restart', () =>
  isolated(async (store, reopen) => {
    const token = await store().create('Đá'),
      { id } = await store().lookup(token);
    await store().command(id, 's', 'seed', 0, (h) => {
      seed(h);
      const b = h.journey!.bench!;
      add(b, 'blank', 100, false);
      for (let i = 0; i < capacity - 1; i++) work(h, forge, 'copy:sun:' + b.items[0].revision, 0);
      return 'full';
    });
    const act = (request: string, version: number, arg: string) =>
      store().command(id, request, 'path:shop:' + arg, version, (h) => journeyCommand(h, forge, 'shop:' + arg, 0));
    const read = async () => {
      const b = (await store().lookup(token)).hero.journey!.bench!,
        ids = [...b.items, ...b.waiting].map((i) => i.id);
      expect(new Set(ids).size).toBe(ids.length);
      return [b.items.length, b.waiting.length, lot(b, 'blank').bound];
    };
    expect(await read()).toEqual([capacity, 1, 0]);
    for (const [request, version, arg, after] of [
      ['m', 1, 'melt:r1:0', [capacity - 1, 1, 1]],
      ['t', 2, 'take:r' + (capacity - 1), [capacity, 0, 1]],
    ] as const) {
      const first = await act(request, version, arg);
      expect(await read()).toEqual(after);
      await reopen();
      expect((await act(request, version, arg)).hero.journey!.bench).toEqual(first.hero.journey!.bench);
      await expect(act(request + '2', version + 1, arg)).rejects.toThrow();
      expect(await read()).toEqual(after);
    }
  }),
);
