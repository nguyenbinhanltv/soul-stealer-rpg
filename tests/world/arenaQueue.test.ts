import { randomUUID } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import { machineFor, shadowId, shadowOf } from '../../server/world/shadow';
import { numbers, numbersOf, own } from '../../src/world/bouts';
import { families, type Hero } from '../../src/world/build';
import { callings, craftsmen } from '../../src/world/callings';
import { newFriends } from '../../src/world/community';
import { features } from '../../src/world/journey';
import { HZ, key } from '../../src/world/protocol';
import { ringCenter, rival, searching } from '../../src/world/versus';
import { isolated } from './isolated';
import { arenaTest, change, falls, fighter, fights, warmed, type World } from './gateway';

/** Somebody whose one set is this much stronger than that of a new fighter. */
const strong = (id: string) => {
  const h = fighter(id);
  h.xp = 6000;
  h.owned.push('sun');
  h.presets[0].weapon = 'sun';
  return h;
};
const guild = (id: string, of = 'g', more = {}) => {
  const h = fighter(id);
  h.journey!.friends = { ...newFriends(), guild: { id: of, rank: 0, since: 0 }, ...more };
  return h;
};
const inside = (w: World, ...ids: string[]) => ids.map((id) => w.join(id, { arena: true }));
const seconds = (w: World, n: number) => w.step(n * HZ);
/** The gateway looks after everybody once a second. */
const told = async (w: World) => {
  w.clock.mockReturnValue(Date.now() + 1000);
  w.game.tick();
  await w.step(4);
};

it('shows a search with its clock, its reach and how many others look, and matches at once within five hundredths', () =>
  arenaTest({}, async (w) => {
    w.heroes.set('c', strong('c'));
    const [a, b, c] = inside(w, 'a', 'b', 'c');
    await w.step(4);
    await c.act('vs:open:slash');
    await a.act('vs:open:slash:touch');
    await w.step(4);
    const { search } = a.view!;
    expect(search).toMatchObject({ reach: searching.near, might: 1000 });
    expect(a.frame!.tick - search!.since).toBeLessThan(HZ);
    expect(a.view!.others).toBe(1);
    expect(c.view!.search!.might).toBeGreaterThan(1100);
    await b.act('vs:open:pierce');
    await seconds(w, 0.5);
    expect(a.view).toMatchObject({ match: { sides: [{ id: 'a' }, { id: 'b' }] } });
    expect([a.view!.search, a.view!.others]).toEqual([undefined, 1]);
    expect(a.frame!.duel).toMatchObject({ round: 1, count: 5, blade: 'slash' });
    // Whoever is in a match cannot look for another one.
    await a.act('vs:open:slash');
    expect(a.notes.at(-1)).toBe('Đang giao đấu');
    await seconds(w, 21);
    expect(c.view!.search!.reach).toBe(searching.far);
  }));
it('goes by the strongest set somebody has, not by the one they wear while they wait', () =>
  arenaTest({}, async (w) => {
    const h = fighter('a');
    h.xp = 6000;
    h.owned.push('sun', 'mist');
    h.presets[1].weapon = 'sun';
    w.heroes.set('a', h);
    const [a, b] = inside(w, 'a', 'b');
    await w.step(4);
    await a.act('vs:open:slash');
    await w.step(4);
    const { might } = a.view!.search!;
    const worn = structuredClone(h);
    worn.active = 1;
    expect(might).toBeGreaterThan(1050);
    change(w, 'a', (h) => (h.active = 1));
    await w.step(4);
    expect(a.view!.search!.might).toBe(might);
    await b.act('vs:open:slash');
    await seconds(w, 1);
    expect(a.view!.match).toBeUndefined();
  }));
it('keeps a search over a reload and in a second tab, and never makes two of it', () =>
  arenaTest({}, async (w) => {
    const [a] = inside(w, 'a');
    await w.step(4);
    await a.act('vs:open:slash');
    await w.step(4);
    const { since } = a.view!.search!;
    a.drop();
    await seconds(w, 3);
    const again = w.join('a', { arena: true });
    await w.step(4);
    expect(again.view!.search!.since).toBe(since);
    // The tab that was there first is closed by the second one, and what it still sends is nobody's.
    const tab = w.join('a', { arena: true, take: true });
    await w.step(4);
    expect(tab.view!.search!.since).toBe(since);
    await again.act('vs:leave');
    await tab.act('vs:open:crush');
    await tab.act('vs:open:crush');
    await w.step(4);
    const [b, c] = inside(w, 'b', 'c');
    await w.step(4);
    await b.act('vs:open:slash');
    await c.act('vs:open:slash');
    await seconds(w, 1);
    expect(tab.view!.match!.sides.map((s) => s.id)).toEqual(['a', 'b']);
    expect(c.view!.search).toBeDefined();
    expect(w.parts.arena!.taken).toBe(1);
  }));
it('says of a match whether the search has made it, and nothing of one that was left in the count', () =>
  arenaTest({}, async (w) => {
    const [a, b, c, d] = inside(w, 'a', 'b', 'c', 'd');
    await w.step(4);
    const seek = async () => {
      await a.act('vs:open:slash');
      await b.act('vs:open:slash');
      await seconds(w, 1);
      expect(a.view!.match).toBeDefined();
    };
    await seek();
    await b.act('vs:leave');
    await w.step(8);
    expect(w.matches).toEqual([]);
    // The one who has stayed goes on searching.
    await a.act('vs:leave');
    await seek();
    await c.act('vs:invite:slash:d');
    await d.act('vs:invite:slash:c');
    await warmed(w, a, b);
    await warmed(w, c, d);
    await b.act('vs:leave');
    await d.act('vs:leave');
    await w.step(8);
    expect(w.matches.map((m) => [m.members[0].id, m.paired, m.rounds])).toEqual([
      ['a', true, []],
      ['c', undefined, []],
    ]);
  }));
it('matches nobody without a connection and forgets them after ten seconds', () =>
  arenaTest({}, async (w) => {
    const [a, b] = inside(w, 'a', 'b');
    await w.step(4);
    await a.act('vs:open:slash');
    a.drop();
    await b.act('vs:open:slash');
    await seconds(w, 5);
    expect(b.view!.match).toBeUndefined();
    await seconds(w, 6);
    const again = w.join('a', { arena: true });
    await seconds(w, 1);
    expect(again.view!.search).toBeUndefined();
    expect(b.view!.search).toBeDefined();
    expect(b.view!.others).toBeUndefined();
  }));
it('takes whoever leaves the arena out of the queue', () =>
  arenaTest({}, async (w) => {
    const [a, b] = inside(w, 'a', 'b');
    await w.step(4);
    await a.act('vs:open:slash');
    await a.act('arena:leave');
    await b.act('vs:open:slash');
    await seconds(w, 1);
    expect(b.view!.match).toBeUndefined();
    await b.act('vs:leave');
    await w.step(4);
    expect(b.view!.search).toBeUndefined();
  }));
it('leaves nobody hanging when the arena stops: they come back, and nothing looks for anybody', () =>
  arenaTest({}, async (w) => {
    const [a, b, c] = inside(w, 'a', 'b', 'c');
    await w.step(4);
    for (const p of [a, b, c]) await p.act('vs:open:slash');
    await seconds(w, 1);
    expect(a.view!.match).toBeDefined();
    expect(c.view!.search).toBeDefined();
    w.lose.arena!();
    await seconds(w, 3);
    for (const p of [a, b, c]) {
      expect(p.view!.match).toBeUndefined();
      expect(p.view!.search).toBeUndefined();
    }
    expect(w.matches).toEqual([]);
    await a.act('vs:open:slash');
    await c.act('vs:open:slash');
    await seconds(w, 1);
    expect(a.view!.match).toMatchObject({ sides: [{ id: 'a' }, { id: 'c' }] });
  }));
it('never brings together two who have blocked each other, also when the block comes while they wait', () =>
  arenaTest({}, async (w) => {
    w.heroes.set('b', strong('b'));
    const [a, b] = inside(w, 'a', 'b');
    await w.step(4);
    await a.act('vs:open:slash');
    await b.act('vs:open:slash');
    await seconds(w, 21);
    expect(a.view!.search!.wide).toMatchObject({ id: 'b' });
    change(w, 'b', (h) => (h.journey!.friends = { ...newFriends(), blocks: [{ id: 'a', name: 'a' }] }));
    await seconds(w, 1);
    expect(a.view!.search!.wide).toBeUndefined();
    expect(b.view!.search!.wide).toBeUndefined();
    // After half a minute each of them gets a machine instead, which is no reason to meet the other one either.
    for (let i = 0; i < 60; i++) {
      await seconds(w, 1);
      for (const { view } of [a, b]) {
        expect(view!.search?.wide).toBeUndefined();
        expect(view!.match?.sides.map((s) => s.id) ?? []).not.toEqual(expect.arrayContaining(['a', 'b']));
      }
    }
  }));
it('writes the difference on both screens before two who are far apart can meet, and needs both', () =>
  arenaTest({}, async (w) => {
    w.heroes.set('b', strong('b'));
    const [a, b] = inside(w, 'a', 'b');
    await w.step(4);
    await a.act('vs:open:slash');
    await b.act('vs:open:slash');
    await seconds(w, 19);
    expect(a.view!.search!.wide).toBeUndefined();
    await seconds(w, 2);
    const { wide } = a.view!.search!;
    expect(wide).toMatchObject({ id: 'b', might: b.view!.search!.might });
    expect(b.view!.search!.wide).toMatchObject({ id: 'a', might: 1000 });
    expect(wide!.until).toBeGreaterThan(a.frame!.tick);
    await a.act('vs:wide:yes');
    await seconds(w, 1);
    expect(a.view!.search!.wide!.yes).toBe(true);
    expect(b.view!.search!.wide!.yes).toBeUndefined();
    expect(a.view!.match).toBeUndefined();
    await b.act('vs:wide:yes');
    await seconds(w, 1);
    expect(a.view!.match).toMatchObject({ sides: [{ id: 'a' }, { id: 'b' }] });
    // Before anything is at stake he leaves. The other one keeps his place in the queue.
    await b.act('vs:leave');
    await w.step(4);
    expect(a.notes.at(-1)).toBe('Đối thủ đã rời đi · Đang tìm tiếp');
    expect(a.view!.search).toMatchObject({ reach: searching.far });
    expect(b.view!.search).toBeUndefined();
    // And does not get the same one again.
    await b.act('vs:open:slash');
    // Long enough for an offer, and not for the machine that he fights meanwhile to be done with him.
    await seconds(w, 21);
    expect(a.view!.search!.wide).toBeUndefined();
    await b.act('vs:wide:yes');
    expect(b.notes.at(-1)).toBe('Lời mời đã hết');
  }));
it('keeps whoever still rests from a match in the queue until that is over, and tells the other nothing of it', () =>
  arenaTest({}, async (w) => {
    const [a, b, c] = inside(w, 'a', 'b', 'c');
    await w.step(4);
    await a.act('vs:open:slash');
    await b.act('vs:open:slash');
    await seconds(w, 0.5);
    await warmed(w, a, b);
    await b.act('vs:leave');
    await w.step(8);
    await a.act('vs:open:slash');
    await c.act('vs:open:slash');
    await seconds(w, 1);
    expect(a.view!.search).toBeDefined();
    expect(a.view!.match).toBeUndefined();
    await seconds(w, 15);
    expect(a.view!.match).toMatchObject({ sides: [{ id: 'a' }, { id: 'c' }] });
  }));
it('goes on waiting while every room is taken', () =>
  arenaTest({ rooms: 1 }, async (w) => {
    const people = inside(w, 'a', 'b', 'c');
    w.join('d', { arena: true });
    const [a, b, c] = people;
    await w.step(4);
    for (const p of people) await p.act('vs:open:slash');
    await seconds(w, 1);
    expect(a.view!.match).toBeDefined();
    expect(c.view!.search).toBeDefined();
    await b.act('vs:leave');
    await seconds(w, 1);
    expect(c.view!.match).toMatchObject({ sides: [{ id: 'c' }, { id: 'a' }] });
  }));

it.each([true, false])('has the rules for falls in every round and against shadows, as whoever fights knows them (%s)', (known) =>
  arenaTest({ rooms: 2 }, async (w) => {
    const flags = known ? features : features.filter((f) => f !== 'falls');
    for (const id of ['a', 'b', 'c']) w.heroes.set(id, fighter(id, flags));
    const [a, b, c] = inside(w, 'a', 'b', 'c'),
      rules = (id: string) => (w.parts.arena!.match(id) as unknown as { falls: boolean }).falls;
    await w.step(4);
    await c.act('vs:shade:slash:new');
    await a.act('vs:invite:slash:b');
    await b.act('vs:accept:slash:a');
    await seconds(w, 0.5);
    expect([rules('a'), rules('c')]).toEqual([known, known]);
    await warmed(w, a, b);
    const first = w.parts.arena!.match('a');
    await falls(w, 'b');
    await fights(w, 'a');
    expect(w.parts.arena!.match('a')).not.toBe(first);
    expect(rules('a')).toBe(known);
  }),
);
it('keeps half of the rooms for two who want each other, however many fight shadows', () =>
  arenaTest({}, async (w) => {
    const [a, b, c, d] = inside(w, 'a', 'b', 'c', 'd');
    await w.step(4);
    await a.act('vs:shade:slash:new');
    await seconds(w, 0.5);
    expect(a.view!.match!.shade).toBe(true);
    await b.act('vs:shade:slash:new');
    await seconds(w, 0.5);
    expect(b.notes.at(-1)).toBe('Các sàn dành cho bóng và máy đều đang có trận · Thử lại sau ít phút');
    expect(b.view!.match).toBeUndefined();
    await c.act('vs:invite:slash:d');
    await d.act('vs:accept:slash:c');
    await w.step(4);
    expect(c.view!.match).toMatchObject({ sides: [{ id: 'c' }, { id: 'd' }] });
  }));
it('names the twelve nearest in strength of a crowd, and nobody who is busy', () =>
  arenaTest({ rooms: 6 }, async (w) => {
    const ids = Array.from({ length: 20 }, (_, i) => 'a' + i);
    // Each a little stronger than the one before.
    for (const [i, id] of ids.entries()) w.heroes.set(id, Object.assign(fighter(id), { xp: 150 * i }));
    const all = inside(w, ...ids);
    await w.step(4);
    const of = (i: number) => all[i].view!.peers;
    expect(of(0)).toHaveLength(12);
    for (const i of [0, 9, 19]) {
      const mine = rival(ids[i], w.heroes.get(ids[i])!).might,
        far = (id: string) => Math.abs(rival(id, w.heroes.get(id)!).might - mine),
        listed = of(i).map((p) => p.id),
        rest = ids.filter((id) => id !== ids[i] && !listed.includes(id));
      expect(Math.max(...listed.map(far))).toBeLessThanOrEqual(Math.min(...rest.map(far)));
    }
    const { id } = of(0)[0];
    await all[0].act('vs:invite:slash:' + id);
    await all[ids.indexOf(id)].act('vs:accept:slash:a0');
    await seconds(w, 1);
    for (const p of all) expect(p.view!.peers.map((q) => q.id)).not.toContain(id);
  }));

it('puts a machine as strong as they are in front of whoever has met nobody for half a minute', () =>
  arenaTest({}, async (w) => {
    w.heroes.set('a', strong('a'));
    const [a, b] = inside(w, 'a', 'b');
    await w.step(4);
    const before = structuredClone(w.heroes.get('a')!);
    await a.act('vs:open:slash');
    await seconds(w, searching.machine - 1);
    expect(a.view!.match).toBeUndefined();
    await seconds(w, 1.5);
    const { might } = rival('a', before),
      { match } = a.view!;
    expect(might).toBeGreaterThan(1000);
    // Whoever has hardly fought yet begins with a beginner, and is told that it is a machine.
    expect(match).toMatchObject({ shade: true, machine: 'new', sides: [{ id: 'a', might }, { id: shadowId, name: '', might }] });
    // It is nobody's shadow, so nobody is looked up.
    expect(w.shades.asked).toEqual([]);
    expect(a.view!.search).toBeDefined();
    await fights(w, 'a');
    // Somebody real is worth more than any machine.
    w.heroes.set('b', strong('b'));
    change(w, 'b', (h) => Object.assign(h, { xp: 6000 }));
    await w.step(4);
    await b.act('vs:open:slash');
    await seconds(w, 1);
    expect(a.view!.match).toMatchObject({ sides: [{ id: 'a' }, { id: 'b' }] });
    expect(a.view!.match!.machine).toBeUndefined();
    expect(w.matches).toEqual([]);
    expect(w.heroes.get('a')).toEqual(before);
  }));
it('ends the search with the match against a machine, and brings a better one after a win and a worse one after a defeat', () =>
  arenaTest({}, async (w) => {
    const [a] = inside(w, 'a');
    await w.step(4);
    await a.act('vs:open:slash');
    await seconds(w, searching.machine + 1);
    a.hold(0, 0, key.dash);
    const levels: unknown[] = [];
    for (const loser of [shadowId, shadowId, shadowId, 'a', 'a', 'a']) {
      levels.push(a.view!.match!.machine);
      for (let round = 0; round < 2; round++) {
        await fights(w, 'a');
        // A first round in which one of them has done nothing at all is void.
        await seconds(w, 3);
        w.parts.arena!.match('a')!.fighters.get(loser)!.p.hp = 0;
        await w.step(4);
      }
      await seconds(w, 2);
      expect(a.view!.last).toMatchObject({ machine: levels.at(-1), winner: loser === 'a' ? 1 : 0 });
      expect([a.view!.match, a.view!.search]).toEqual([undefined, undefined]);
      await seconds(w, 1);
      expect(a.view!.match).toBeUndefined();
      await a.act('vs:machine:slash:desk');
      await w.step(4);
      // While they fight the next one they are looking for somebody real again.
      expect(a.view!.search).toBeDefined();
    }
    expect(levels).toEqual(['new', 'used', 'good', 'good', 'used', 'new']);
    expect(a.view!.match!.machine).toBe('new');
    expect([w.matches, a.receipts]).toEqual([[], []]);
    // Whoever has given up wants neither this one nor another.
    await a.act('vs:leave');
    await seconds(w, searching.machine + 2);
    expect([a.view!.match, a.view!.search]).toEqual([undefined, undefined]);
  }));
it('has a machine wait for the answer about somebody real, and for a room that is not kept for two of them', () =>
  arenaTest({}, async (w) => {
    w.heroes.set('b', strong('b'));
    const [a, b] = inside(w, 'a', 'b');
    await w.step(4);
    await a.act('vs:open:slash');
    await b.act('vs:open:slash');
    await seconds(w, searching.machine + 2);
    expect([a, b].map((p) => [!!p.view!.search?.wide, !!p.view!.match])).toEqual([[true, false], [true, false]]);
    await a.act('vs:wide:no');
    await seconds(w, 1);
    // Two rooms, and one of them stays free for two who want each other. Whoever has waited longer has the other.
    expect([a, b].map((p) => p.view!.match?.machine)).toEqual(['new', undefined]);
    expect(b.view!.search).toBeDefined();
    await a.act('vs:leave');
    await seconds(w, 1);
    expect([a, b].map((p) => p.view!.match?.machine)).toEqual([undefined, 'new']);
  }));
it('gives a machine the plain numbers of its calling where both have asked for them', () =>
  arenaTest({}, async (w) => {
    w.heroes.set('a', strong('a'));
    const [a] = inside(w, 'a');
    await w.step(4);
    await a.act('vs:open:slash:even');
    await seconds(w, searching.machine + 1);
    const { match } = a.view!,
      [, foe] = match!.sides;
    expect(match).toMatchObject({ even: true, machine: 'new' });
    expect(foe.numbers.health).toBe(numbers(foe.calling).health);
  }));
it('makes a machine of any calling exactly as strong as whoever it stands before', () => {
  const h = strong('Nguyễn Thật'),
    mine = numbersOf(h),
    has = own(h);
  for (const blade of families) {
    const twin = machineFor(h, 'sword', blade);
    expect(twin.numbers).toEqual(mine);
    for (const calling of callings) {
      const gear = machineFor(h, calling, blade),
        plain = numbers(calling);
      expect(gear.corner).toMatchObject({ id: shadowId, name: '', calling, might: rival('x', h).might });
      expect(gear.numbers.health / plain.health).toBeCloseTo(has.max / craftsmen.sword.health, 2);
      expect(gear.numbers.power / plain.power).toBeCloseTo(mine.power / numbers('sword').power, 9);
      expect(JSON.stringify(gear)).not.toContain('Thật');
    }
  }
});
it('writes nothing down after a fight with a shadow, protects nobody and lets them go on at once', () =>
  arenaTest({}, async (w) => {
    w.shades.gear = shadowOf(strong('x'), true);
    const [a] = inside(w, 'a');
    await w.step(4);
    const before = structuredClone(w.heroes.get('a')!);
    await a.act('vs:shade:pierce:good');
    await seconds(w, 0.5);
    expect(a.view!.match).toMatchObject({ shade: true, sides: [{ id: 'a' }, { name: 'x' }] });
    a.hold(0, 0, key.dash);
    await fights(w, 'a');
    await seconds(w, 6);
    await falls(w, 'a');
    await falls(w, 'a');
    await seconds(w, 2);
    expect(a.view!.last).toMatchObject({ shade: true, winner: 1, score: [0, 2] });
    expect([w.matches, a.receipts]).toEqual([[], []]);
    expect(w.heroes.get('a')).toEqual(before);
    await seconds(w, 10);
    await a.act('vs:shade:pierce:new');
    await seconds(w, 0.5);
    expect(a.view!.match!.shade).toBe(true);
    await a.act('vs:leave');
    await w.step(4);
    expect(a.view!.match).toBeUndefined();
    await a.act('arena:leave');
    await w.step(4);
    expect(w.parts.shore!.zone.people.has('a')).toBe(true);
    expect(w.matches).toEqual([]);
  }));
it('fights with their own shadow whoever is alone in the world, and asks for one only every ten seconds', () =>
  arenaTest({}, async (w) => {
    const [a] = inside(w, 'a');
    await w.step(4);
    await a.act('vs:shade:slash:new');
    await seconds(w, 0.5);
    expect(a.view!.match!.sides.map((s) => [s.name, s.might])).toEqual([['a', 1000], ['', 1000]]);
    await a.act('vs:leave');
    await a.act('vs:shade:slash:new');
    expect(a.notes.at(-1)).toBe('Đợi vài giây rồi thử lại');
    await seconds(w, 11);
    // Nor does a wish that was refused come true later.
    expect(a.view!.match).toBeUndefined();
    expect(w.shades.asked).toHaveLength(1);
  }));
it('gives a shadow the weapon and the numbers of whoever it is taken from', () => {
  const h = strong('x');
  h.journey!.friends = { ...newFriends(), shade: true };
  expect(shadowOf(h)).toMatchObject({ id: shadowId, name: 'Bóng · x', corner: { id: shadowId, name: 'x' } });
  const nameless = shadowOf(strong('x'));
  expect(nameless).toMatchObject({ id: shadowId, name: 'Bóng', corner: { id: shadowId, name: '' } });
  expect(JSON.stringify(nameless)).not.toContain('"x"');
  expect(nameless.numbers.power).toBeGreaterThan(shadowOf(fighter('y')).numbers.power);
});

it('tells friends of each other wherever they are, and nobody else', () =>
  arenaTest({}, async (w) => {
    for (const id of ['a', 'b']) w.heroes.set(id, guild(id));
    w.heroes.set('c', guild('c', 'other'));
    const a = w.join('a'),
      b = w.join('b', { place: { area: 'lake', ...ringCenter } }),
      c = w.join('c'),
      d = w.join('d');
    await w.step(4);
    await told(w);
    expect(a.friends!.friends).toMatchObject([{ id: 'b', name: 'b', might: 1000 }]);
    expect(b.friends!.friends.map((f) => f.id)).toEqual(['a']);
    // Nobody is told that there is nobody.
    expect([c.friends, d.friends]).toEqual([undefined, undefined]);
    await c.act('team:invite-d');
    await d.act('team:accept');
    await told(w);
    expect(c.friends!.friends).toMatchObject([{ id: 'd', party: true }]);
    b.drop();
    await told(w);
    expect(a.friends!.friends).toEqual([]);
  }));
it('takes two friends out of two regions into one match with equal numbers, and both back to where they were', () =>
  arenaTest({}, async (w) => {
    w.heroes.set('a', { ...guild('a'), xp: 6000 });
    w.heroes.set('b', guild('b'));
    const a = w.join('a'),
      b = w.join('b', { place: { area: 'lake', ...ringCenter } });
    await w.step(4);
    await told(w);
    await a.act('arena:ask:slash:b:even');
    await w.step(4);
    expect(b.notes.at(-1)).toBe('a mời đấu ở Võ Đài · Cân bằng');
    expect(b.friends!.from).toMatchObject({ id: 'a', even: true });
    expect(a.friends!.out).toEqual({ name: 'b', even: true });
    await b.act('arena:yes:crush:a');
    await w.step(8);
    expect(a.view!.match).toMatchObject({ even: true, sides: [{ id: 'a' }, { id: 'b' }] });
    const [x, y] = a.view!.match!.sides;
    expect(x.numbers.blow).toBe(y.numbers.blow);
    await told(w);
    expect([a.friends!.out, b.friends!.from]).toEqual([undefined, undefined]);
    await warmed(w, a, b);
    await b.act('vs:leave');
    await seconds(w, 1);
    expect(w.matches).toMatchObject([{ even: true, forfeited: 'b' }]);
    expect(w.parts.arena!.population).toBe(0);
    expect([...w.parts.shore!.zone.people.keys()]).toEqual(['a']);
    expect([...w.parts.lake!.zone.people.keys()]).toEqual(['b']);
  }));
it.each([0, 1, 2, 3])('tells whoever goes home how it went before they go, whichever tick the match ends with (%i)', (phase) =>
  arenaTest({}, async (w) => {
    for (const id of ['a', 'b']) w.heroes.set(id, guild(id));
    const pair = [w.join('a'), w.join('b')],
      [a, b] = pair;
    await w.step(4);
    await a.act('arena:ask:slash:b');
    await b.act('arena:yes:slash:a');
    await w.step(8);
    await warmed(w, a, b);
    await falls(w, 'b');
    await fights(w, 'a');
    while (w.parts.arena!.clock % 4 !== phase) await w.step();
    w.parts.arena!.match('b')!.fighters.get('b')!.p.hp = 0;
    // The database answers within the same tick.
    for (let i = 0; i < 3 * HZ && w.parts.arena!.population; i++) await w.step();
    expect(w.parts.arena!.population).toBe(0);
    for (const p of pair) {
      const news = p.replies.filter((r) => r.op === 'arena' || (r.op === 'notice' && r.message === 'Đã rời Võ Đài'));
      expect(news.at(-1)!.op).toBe('notice');
      expect(news.at(-2)).toMatchObject({ view: { last: { score: [2, 0], winner: 0, home: true } } });
    }
  }),
);
it('asks nobody who is on a run or waits for one, and lets nobody ask from there', () =>
  arenaTest({}, async (w) => {
    for (const id of ['a', 'b']) w.heroes.set(id, guild(id));
    const [a, b] = [w.join('a'), w.join('b')];
    await w.step(4);
    await a.act('arena:ask:slash:b');
    await told(w);
    expect(b.friends!.from).toMatchObject({ id: 'a' });
    const occupied = vi.spyOn(w.parts.shore!['rooms'], 'occupied').mockImplementation((id) => id === 'b');
    await w.step(4);
    await told(w);
    expect([a.friends!.out, b.friends!.from]).toEqual([undefined, undefined]);
    expect(a.friends!.friends).toMatchObject([{ id: 'b', busy: true }]);
    await b.act('arena:ask:slash:a');
    expect(b.notes.at(-1)).toBe('Rời hàng chờ trước');
    occupied.mockRestore();
    await w.step(4);
    await told(w);
    expect(a.friends!.friends[0].busy).toBeUndefined();
  }));
it('tells somebody whose page is not in the world whom they could ask, and how strong they are beside them', () =>
  arenaTest({}, async (w) => {
    for (const id of ['a', 'b']) w.heroes.set(id, guild(id));
    w.join('b');
    w.join('c');
    await w.step(4);
    const account = (hero: Hero) => ({ id: 'a', hero }) as Parameters<typeof w.game.known>[0];
    expect(w.game.known(account(w.heroes.get('a')!))).toMatchObject({ might: 1000, friends: [{ id: 'b', might: 1000 }] });
    expect(w.game.known(account({ ...guild('a'), linked: undefined })).friends).toEqual([]);
    // Nothing of it stays: nobody sees them, and they are asked nothing.
    expect(w.game.players.has('a')).toBe(false);
  }));
it('meets a friend who is in the arena already, whichever of the two asks', () =>
  arenaTest({}, async (w) => {
    for (const id of ['a', 'b']) w.heroes.set(id, guild(id));
    const [a] = inside(w, 'a'),
      b = w.join('b');
    await w.step(4);
    await told(w);
    expect(b.friends!.friends).toMatchObject([{ id: 'a', arena: true }]);
    // He looks for somebody meanwhile, and the friend comes first.
    await a.act('vs:open:slash');
    await b.act('arena:ask:pierce:a');
    await a.act('arena:yes:slash:b');
    await w.step(8);
    expect(b.view!.match).toMatchObject({ sides: [{ id: 'b' }, { id: 'a' }] });
    expect(a.view!.search).toBeUndefined();
    await warmed(w, b, a);
    await falls(w, 'b');
    await falls(w, 'b');
    await seconds(w, 3);
    expect(w.matches).toMatchObject([{ winner: 1, score: [0, 2] }]);
    // Whoever came for this goes back, whoever was there stays.
    expect([...w.parts.shore!.zone.people.keys()]).toEqual(['b']);
    expect(w.parts.arena!.population).toBe(1);
    // Both in there.
    w.clock.mockReturnValue(Date.now() + 20000);
    await b.act('arena:enter');
    await w.step(4);
    await a.act('arena:ask:slash:b');
    await b.act('arena:yes:slash:a');
    await w.step(4);
    expect(a.view!.match).toMatchObject({ sides: [{ id: 'a' }, { id: 'b' }] });
  }));
it('lets two of one party ask each other, though the queue never brings them together', () =>
  arenaTest({}, async (w) => {
    const a = w.join('a'),
      b = w.join('b');
    await w.step(4);
    await a.act('team:invite-b');
    await b.act('team:accept');
    await a.act('arena:enter');
    await b.act('arena:enter');
    await w.step(4);
    await a.act('vs:open:slash');
    await b.act('vs:open:slash');
    await seconds(w, 25);
    expect(a.view!.match).toBeUndefined();
    await a.act('arena:ask:slash:b');
    await b.act('arena:yes:slash:a');
    await w.step(4);
    expect(a.view!.match).toMatchObject({ sides: [{ id: 'a' }, { id: 'b' }] });
  }));
it.each([
  ['somebody who is no friend', () => {}, 'd', 'Không thể giao đấu với người này'],
  ['oneself', () => {}, 'a', 'Không thể giao đấu với người này'],
  ['whoever takes no invitations', (w: World) => change(w, 'b', (h) => (h.journey!.friends!.quiet = true)), 'b', 'Không thể'],
  ['whoever has muted them', (w: World) => change(w, 'b', (h) => (h.journey!.friends!.muted = ['a'])), 'b', 'Không thể'],
  ['whoever has blocked them', (w: World) => change(w, 'b', (h) => (h.journey!.friends!.blocks = [{ id: 'a', name: 'a' }])), 'b', 'Không thể'],
  ['whoever rests from a match', (w: World) => change(w, 'b', (h) => (h.journey!.record!.protection = Date.now() + 9e5)), 'b', 'Không thể'],
] as [string, (w: World) => unknown, string, string][])('asks nothing of %s', (_, set, who, why) =>
  arenaTest({}, async (w) => {
    for (const id of ['a', 'b']) w.heroes.set(id, guild(id));
    const [a, b] = ['a', 'b', 'd'].map((id) => w.join(id));
    await w.step(4);
    set(w);
    await a.act('arena:ask:slash:' + who);
    expect(a.notes.at(-1)).toContain(why);
    expect(b.friends?.from).toBeUndefined();
    await b.act('arena:yes:slash:a');
    expect(w.parts.arena!.population).toBe(0);
  }),
);
it('ends an invitation when it is refused, taken back, too old, or one of the two is gone', () =>
  arenaTest({}, async (w) => {
    for (const id of ['a', 'b']) w.heroes.set(id, guild(id));
    const a = w.join('a'),
      b = w.join('b');
    await w.step(4);
    const ask = async () => {
      w.clock.mockReturnValue(Date.now() + 30000);
      for (const p of w.game.players.values()) p.last = Date.now();
      await a.act('arena:ask:slash:b');
      expect(b.friends!.from).toMatchObject({ id: 'a' });
    };
    const over = async () => {
      expect([a.friends!.out, b.friends!.from]).toEqual([undefined, undefined]);
      await b.act('arena:yes:slash:a');
      expect(b.notes.at(-1)).toBe('Lời mời đã hết');
      expect(w.parts.arena!.population).toBe(0);
    };
    await ask();
    await b.act('arena:no');
    await over();
    await ask();
    await a.act('arena:no');
    await over();
    await ask();
    w.clock.mockReturnValue(Date.now() + 31000);
    for (const p of w.game.players.values()) p.last = Date.now();
    w.game.tick();
    await over();
    await ask();
    a.drop();
    await told(w);
    expect(b.friends!.from).toBeUndefined();
  }));
it('takes nobody anywhere when one of two friends cannot come, and says who', () =>
  arenaTest({}, async (w) => {
    for (const id of ['a', 'b']) w.heroes.set(id, guild(id));
    const a = w.join('a'),
      b = w.join('b', { place: { area: 'lake', ...ringCenter } });
    await w.step(4);
    await a.act('arena:ask:slash:b');
    w.parts.lake!.zone.people.get('b')!.hp = 0;
    w.parts.lake!.zone.people.get('b')!.dead = w.parts.lake!.zone.t + 9 * HZ;
    await b.act('arena:yes:slash:a');
    await seconds(w, 1);
    for (const p of [a, b]) expect(p.notes.join()).toContain('b · ');
    expect(w.parts.arena!.population).toBe(0);
    expect(w.parts.arena!.taken).toBe(0);
    expect([...w.parts.shore!.zone.people.keys()]).toEqual(['a']);
    expect([...w.parts.lake!.zone.people.keys()]).toEqual(['b']);
  }));
it('says nothing of all this while the arena is closed', () =>
  arenaTest({ rooms: 0 }, async (w) => {
    for (const id of ['a', 'b']) w.heroes.set(id, guild(id));
    const a = w.join('a');
    w.join('b');
    await w.step(4);
    await told(w);
    expect(a.friends).toBeUndefined();
    expect(a.replies.some((r) => r.op === 'friends' || r.op === 'arena')).toBe(false);
  }));
it.skipIf(!process.env.WORLD_TEST_DB)('finds the shadow among linked fighters who play, the nearest in strength', () =>
  isolated(async (current, _, admin) => {
    const make = async (name: string, xp: number, linked = true) => {
      const { id } = (await current().lookup(await current().create(name)))!;
      const edit = `UPDATE world_character SET hero=jsonb_set(jsonb_set(hero,'{xp}',$2::jsonb),'{journey,active}','true'::jsonb)`;
      await admin.query(edit + ' WHERE id=$1', [id, xp]);
      if (linked) await admin.query('INSERT INTO world_identity(issuer,subject,owner) VALUES ($1,$2,$3)', ['test', randomUUID(), id]);
      return id;
    };
    const me = await make('Tôi', 6000),
      hero = async (id: string) => (await admin.query('SELECT hero FROM world_character WHERE id=$1', [id])).rows[0].hero;
    // Nobody but oneself is there.
    expect(await current().shade(me, await hero(me))).toBeUndefined();
    await make('Khách', 6000, false);
    expect(await current().shade(me, await hero(me))).toBeUndefined();
    const near = await make('Gần', 5900);
    await make('Xa', 0);
    const found = (await current().shade(me, await hero(me)))!;
    expect(found).toMatchObject({ id: shadowId, name: 'Bóng', corner: { id: shadowId, name: '' } });
    // Nothing that leaves the database names anybody.
    for (const text of ['Gần', near]) expect(JSON.stringify(found)).not.toContain(text);
    expect(found.corner.might).toBe((await current().shade(me, await hero(me)))!.corner.might);
    // Whoever lends their name is named, whoever has blocked somebody is not met by them, and nobody meets the erased.
    const lend = "jsonb_set(hero,'{journey,friends}',(hero#>'{journey,friends}')||$2::jsonb)";
    await admin.query(`UPDATE world_character SET hero=${lend} WHERE id=$1`, [near, { shade: true }]);
    expect((await current().shade(me, await hero(me)))!.name).toBe('Bóng · Gần');
    await admin.query(`UPDATE world_character SET hero=${lend} WHERE id=$1`, [near, { blocks: [{ id: me, name: 'Tôi' }] }]);
    expect((await current().shade(me, await hero(me)))!.name).toBe('Bóng');
    await admin.query('UPDATE world_character SET erase_at=now() WHERE id<>$1', [me]);
    expect(await current().shade(me, await hero(me))).toBeUndefined();
  }),
);
