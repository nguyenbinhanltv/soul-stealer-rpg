import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { WorldWorkshop } from '../../src/ui/WorldWorkshop';
import { forPin, localActions } from '../../src/ui/WorldPanels';
import { drills, wishFor } from '../../src/ui/trial';
import { isSaved } from '../../src/ui/pending';
import { craft, freshHero, resolveHero, type Hero } from '../../src/world/build';
import { applyField, features, journeyCommand, unlock, wantsField, type FieldEvent } from '../../src/world/journey';
import { applied, syncBench, tried, untested } from '../../src/world/workshop';
import { HZ, key, neutral } from '../../src/world/protocol';
import { offset, places, toward } from '../../src/world/shore';
import { Region, type RegionEvent } from '../../server/world/region';
import { drillTime, pureRow } from '../../server/world/drill';
import { initial } from '../../server/world/store';
import { isolated } from './isolated';
import { spoken } from './spoken';
import { say } from '../../src/world/say';

afterEach(() => wishFor());

function armed(level = 6, name = 'Uyển') {
  const hero = freshHero(name);
  unlock(hero, [...features], 0);
  hero.xp = 73200;
  hero.ash = 1000;
  hero.owned.push('sun', 'coal', 'link', 'anchor', 'form');
  for (const p of hero.presets) Object.assign(p, { weapon: 'sun', charm: 'coal', sweep: true });
  syncBench(hero);
  const b = hero.journey!.bench!;
  b.learned = true;
  for (const it of b.items) Object.assign(it, { level, lines: ['plain', 'plain'] });
  return hero;
}
function yard(...heroes: Hero[]) {
  const events: RegionEvent[] = [];
  const region = new Region({ area: 'shore', saved: null, limit: 4 }, (e) => events.push(e));
  heroes.forEach((hero, i) => {
    const place = { ...initial(), ...offset(places.dummy, i * 3, 2) };
    region.handle({ op: 'join', seats: [{ id: 'abc'[i], hero, place, receipt: '', epoch: 'e', connected: true }] });
  });
  let seq = 0;
  const z = region.zone;
  const act = (arg: string, id = 'a') => {
    events.length = 0;
    const request = { op: 'action' as const, arg, id: 'k' + ++seq, epoch: 'e', seq, version: 0 };
    region.handle({ op: 'action', id, request });
    return said();
  };
  const said = () => events.flatMap((e) => (e.op === 'notice' ? [e.message] : []));
  /** `keys` answers each tick of the dummy with what is pressed. */
  const step = (n: number, keys: (left: number) => number = () => 0) => {
    const dummy = [...z.mobs.values()].find((m) => m.kind === 'dummy')!;
    for (let i = 0; i < n; i++) {
      for (const p of z.people.values()) {
        p.input = { ...neutral(), keys: keys(dummy.warn - z.t - 1) };
        p.face = toward(p, dummy);
        p.lastInput = z.t;
      }
      region.step();
      for (const e of events) if (e.op === 'persist' && e.blocking) region.handle({ op: 'settled' });
    }
  };
  return { region, z, events, act, said, step, person: (id = 'a') => z.people.get(id)! };
}
const wide = 'train:weapon:wide',
  light = 'train:charm:light';

it('lends an engraving for one training and writes it nowhere', () => {
  const hero = armed(),
    before = structuredClone(hero),
    { act, step, person, events, said } = yard(hero);
  const p = person(),
    plain = structuredClone(p.stats);
  expect(plain.gear).toMatchObject({ wide: false, light: false });
  expect(act(wide)[0]).toContain('Đang thử Lưỡi rộng · 30 giây');
  expect(p.stats).toEqual({ ...plain, gear: { ...plain.gear, wide: true } });
  // Duels and dungeons are set up from the hero, and he knows nothing of it.
  expect(p.hero).toBe(hero);
  expect(applied(hero).wide).toBe(false);
  expect(act(light)[0]).toContain('Đang thử Nhẹ chân');
  // One at a time, with its price in health as well.
  expect(p.stats.gear).toMatchObject({ wide: false, light: true });
  expect(p.max).toBe(plain.max - 5);
  step(drillTime - 5);
  expect(p.stats.gear.light).toBe(true);
  step(10);
  expect(said()).toContain('Hết lượt thử · Kiếm và bùa trở lại như cũ');
  expect(p.stats).toEqual(plain);
  expect(p.max).toBe(plain.max);
  expect(hero).toEqual(before);
  // Nothing of it is a command or a settlement for the database.
  expect(events.some((e) => e.op === 'command' || (e.op === 'persist' && e.events.length))).toBe(false);
});

it('takes the engraving back the moment the training is over in any other way', () => {
  const ends: Record<string, (y: ReturnType<typeof yard>) => void> = {
    'plain training': (y) => y.act('train'),
    'the other test': (y) => y.act('train:pure'),
    'a real fight': (y) => (y.person().combat = y.z.t + 5 * HZ),
    'a walk away': (y) => (y.person().x += 7),
    death: (y) => (y.person().dead = y.z.t + 9 * HZ),
    'another set': ({ region, person }) => {
      const next = structuredClone(person().hero);
      craft(next, 'preset-1');
      next.version++;
      region.handle({ op: 'update', id: 'a', hero: next });
    },
    'a lost connection': ({ region }) => region.handle({ op: 'presence', id: 'a', epoch: 'f', connected: false }),
    'another device': ({ region }) => region.handle({ op: 'presence', id: 'a', epoch: 'f', connected: true }),
  };
  for (const [name, end] of Object.entries(ends)) {
    const hero = armed();
    hero.journey!.bench!.items.find((i) => i.id === 'coal')!.level = 9;
    const y = yard(hero),
      p = y.person();
    y.act(wide);
    expect(p.stats.gear.wide, name).toBe(true);
    end(y);
    y.step(1);
    expect(p.stats, name).toEqual(resolveHero(p.hero));
    expect(p.stats.gear.wide, name).toBe(false);
  }
  // Leaving the region: whoever still holds this fighter finds the plain sword.
  const y = yard(armed()),
    p = y.person();
  y.act(wide);
  y.region.handle({ op: 'remove', id: 'a' });
  expect(p.stats.gear.wide).toBe(false);
  // A region that starts again begins from the hero.
  const again = yard(p.hero).person();
  expect([again.stats.gear.wide, again.train]).toEqual([false, 0]);
});

it('keeps the trial through a save of something else, and ends it when the engraving is bought', () => {
  const hero = armed(),
    { region, act, person } = yard(hero);
  act(wide);
  const more = structuredClone(hero);
  more.ash += 5;
  more.version++;
  region.handle({ op: 'update', id: 'a', hero: more });
  expect(person().hero).toBe(more);
  expect(person().stats.gear.wide).toBe(true);
  const bought = structuredClone(more);
  journeyCommand(bought, { ...places.forge, area: 'shore' }, 'shop:line:sun:0:0:wide', 0);
  bought.version++;
  region.handle({ op: 'update', id: 'a', hero: bought });
  expect(person().stats).toEqual(resolveHero(bought));
  expect(person().stats.gear.wide).toBe(true);
});

it('refuses a trial that means nothing or comes from nowhere', () => {
  const { act, person } = yard(armed());
  for (const arg of ['train:weapon:light', 'train:charm:wide'])
    expect(act(arg)).toEqual(['Đeo món từ +3 còn nét trống rồi thử']);
  for (const arg of ['train:', 'train:weapon', 'train:weapon:wide:1', 'train:ring:wide', 'train:pure:9'])
    expect(act(arg), arg).toEqual(['Bài tập không hợp lệ']);
  expect(person().train).toBe(0);
  person().x += 9;
  expect(act(wide)).toEqual(['Đến gần hình nhân']);
  expect(yard(armed(2)).act(wide)).toEqual(['Đeo món từ +3 còn nét trống rồi thử']);
  const engraved = armed();
  engraved.journey!.bench!.items.find((i) => i.id === 'sun')!.lines = ['wide', 'plain'];
  expect(tried(engraved, 'weapon', 'wide')).toBeUndefined();
  // Closed features leave only the training there always was.
  const closed = armed();
  unlock(closed, [], 0);
  const y = yard(closed);
  expect(y.act(wide)).toEqual(['Đeo món từ +3 còn nét trống rồi thử']);
  expect(y.act('train:pure')).toEqual(['Đeo món +9 chưa qua bài này']);
  expect(y.act('train')).toEqual(['Tập 30 giây · chém khi vòng đỏ khép lại']);
});

const guard = (left: number) => (left === 3 ? key.slash : 0);
const passed = (events: RegionEvent[]) =>
  events
    .flatMap((e) => (e.op === 'persist' ? e.events.flatMap((s) => s.field ?? []) : []))
    .filter((e) => e.kind === 'pure');

it('gives the mark of the +9 piece for a row of blows without a hit, and counts again after one', () => {
  const hero = armed(9),
    { act, step, person, events, said } = yard(hero),
    p = person();
  // Plain training never counts.
  act('train');
  step(20 * HZ, guard);
  expect(passed(events)).toEqual([]);
  step(12 * HZ);
  p.hp = p.max;
  expect(act('train:pure')[0]).toContain('Đáp ' + pureRow + ' đòn liền');
  const until = (text: string, keys: (left: number) => number) => {
    for (let i = 0; i < 15 * HZ && !said().includes(text); i++) step(1, keys);
    expect(said()).toContain(text);
  };
  until('Không trúng đòn · 2/5', guard);
  until('Trúng đòn · Đếm lại từ đầu', () => 0);
  events.length = 0;
  until('Không trúng đòn · 4/5', guard);
  const row = said().filter((s) => s.startsWith('Không trúng'));
  expect(row).toEqual([1, 2, 3, 4].map((n) => 'Không trúng đòn · ' + n + '/5'));
  expect(passed(events)).toEqual([]);
  for (let i = 0; i < 4 * HZ && !passed(events).length; i++) step(1, guard);
  const [won] = passed(events);
  expect(won).toMatchObject({ id: 'a', kind: 'pure' });

  const old = structuredClone(hero);
  expect(spoken(applyField(hero, won))).toContain('Nhật kiếm, Bùa lửa nhận huy hiệu Kiếm vô trần');
  expect(hero.journey!.bench).toEqual({ ...old.journey!.bench, pure: ['sun', 'coal'] });
  expect(resolveHero(hero)).toEqual(resolveHero(old));
  expect(wantsField(hero, won)).toBe(false);
  expect(() => applyField(hero, won)).toThrow();
});

it('counts a dodge like a guard, and lets nobody start behind a shield of time', () => {
  const y = yard(armed(9)),
    p = y.person();
  p.immune = y.z.t + 60;
  expect(y.act('train:pure')).toEqual(['Hãy đợi một nhịp']);
  p.immune = 0;
  y.act('train:pure');
  y.step(4 * HZ, (left) => {
    if (left === 1) p.immune = y.z.t + 5;
    return 0;
  });
  expect(y.said()).toContain('Không trúng đòn · 1/5');
});

it('leaves the pieces that were not worn, and the badges, as they were', () => {
  const hero = armed(9),
    b = hero.journey!.bench!;
  b.badges.push('sun');
  b.items.find((i) => i.id === 'coal')!.level = 8;
  b.items.push({ ...b.items[0], id: 'r1' });
  expect(untested(hero).map((i) => i.id)).toEqual(['sun']);
  const e: FieldEvent = { id: 'a', kind: 'pure', source: 'x' };
  applyField(hero, e);
  expect([b.pure, b.badges]).toEqual([['sun'], ['sun']]);
  expect(applied(hero).weapon).toBe(9);
});

it('offers at the dummy what was chosen at the forge, first and only while it can be tried', () => {
  const hero = armed(),
    self = { ...places.dummy, id: 'a' },
    frame = { area: 'shore', combat: false, dead: 0, gate: {}, camps: [] };
  const at = { hero, frame, self } as unknown as Parameters<typeof localActions>[0];
  const ids = () => localActions(at).map(([id]) => id);
  expect(ids()[0]).toBe('train');
  wishFor('weapon');
  expect(localActions(at)[0]).toEqual([wide, say('field.tryEngraving', { engraving: say('lessons.wide') })]);
  expect(forPin(localActions(at), 'dummy', at)[0][0]).toBe(wide);
  expect(ids()).toContain('train');
  hero.journey!.bench!.items.find((i) => i.id === 'sun')!.lines = ['wide', 'plain'];
  expect(ids()[0]).toBe('train');
  hero.journey!.bench!.items.find((i) => i.id === 'coal')!.level = 9;
  expect(ids()).toContain('train:pure');
  unlock(hero, [], 0);
  expect(drills(hero)).toEqual({ first: [], last: [] });
  // None of them waits for a save, so none of them locks the pages.
  expect([wide, light, 'train:pure', 'train'].some(isSaved)).toBe(false);

  const page = (level: number, pure?: string[], charmFirst = false) => {
    const hero = armed(level);
    if (charmFirst) {
      hero.journey!.bench!.items.reverse();
      hero.presets[hero.active].weapon = 'reed';
      syncBench(hero);
    }
    hero.journey!.bench!.pure = pure;
    const at = { hero, self: { ...places.forge }, frame, track() {}, send() {} };
    return renderToStaticMarkup(h(WorldWorkshop, at as never));
  };
  expect(page(3)).toContain('Thử Lưỡi rộng ở hình nhân');
  expect(page(3)).toContain('Chưa khắc, không tốn gì');
  const charm = page(3, [], true);
  expect(charm).toContain('Thử Nhẹ chân ở hình nhân');
  expect(charm).toContain('Chuyên né, không tăng khả năng đỡ đòn');
  expect(charm).toContain('0,15 giây');
  expect(charm).toContain('−5 HP tối đa');
  expect(page(2)).not.toContain('ở hình nhân');
  expect(page(9)).toContain('chọn Thử không trúng đòn tại hình nhân');
  expect(page(9, ['sun'])).toContain('Huy hiệu · Kiếm vô trần');
});

it.skipIf(!process.env.WORLD_TEST_DB)('writes the mark once, however often the test is told to the database', () =>
  isolated(async (store, reopen) => {
    const token = await store().create('Sương'),
      { id } = await store().lookup(token);
    await store().command(id, 's', 'seed', 0, (hero) => {
      const { name, version } = hero;
      Object.assign(hero, armed(9), { name, version });
      return 'fixture';
    });
    const zone = (await store().lookup(token)).hero;
    const event = { grants: {}, field: [{ id, kind: 'pure' as const, source: randomUUID() }] };
    for (let i = 0; i < 2; i++) {
      await store().persist([event], 1, []);
      await reopen();
    }
    const { hero } = await store().lookup(token);
    expect(hero.journey!.bench).toEqual({ ...zone.journey!.bench, pure: ['sun', 'coal'] });
    expect(hero.version).toBe(zone.version + 1);
  }),
);
