/** The search for a match that counts for the place, in the arena as it runs: who may, whom they meet, and what the
 * gateway hears of it. */
import { expect, it } from 'vitest';
import type { Hero } from '../../src/world/build';
import { features } from '../../src/world/journey';
import { HZ } from '../../src/world/protocol';
import { cultivation, type Standing } from '../../src/world/ranks';
import { arenaTest, falls, fighter, warmed, type World } from './gateway';

const grown = (id: string, more?: (h: Hero) => void) => {
  const h = fighter(id);
  h.xp = cultivation;
  more?.(h);
  return h;
};
const standing = (rating: number, more: Partial<Standing> = {}): Standing => ({ term: 0, rating, played: 9, costs: 2, ...more });
async function inside(w: World, places: Record<string, Standing | undefined>) {
  const people = Object.entries(places).map(([id, s]) => {
    if (s) w.ranks.standings.set(id, s);
    if (!w.heroes.has(id)) w.heroes.set(id, grown(id));
    return w.join(id, { arena: true });
  });
  await w.step(8);
  return people;
}
const seconds = (w: World, n: number) => w.step(n * HZ);
const seek = 'vs:open:slash:ranked:desk';

it('is open to a linked fighter with enough cultivation, and says to everybody else what is missing', () =>
  arenaTest({}, async (w) => {
    w.heroes.set('new', grown('new', (h) => (h.xp = cultivation - 1)));
    w.heroes.set(
      'off',
      fighter(
        'off',
        features.filter((f) => f !== 'ranked'),
      ),
    );
    const [a, fresh, off, left, between] = await inside(w, {
      a: standing(1040),
      new: undefined,
      off: undefined,
      left: standing(1000, { until: Date.now() + 9.5 * 60000 }),
      between: standing(1000, { term: null }),
    });
    expect(a.view!.standing).toMatchObject({ rating: 1040, played: 9 });
    expect(off.view!.standing).toBeUndefined();
    for (const p of [a, fresh, off, left, between]) await p.act(seek);
    await w.step(4);
    expect(a.view!.search).toMatchObject({ ranked: true });
    expect([fresh, off, left, between].map((p) => p.notes.at(-1))).toEqual([
      'Cần 480 tu vi để đấu hạng',
      'Đấu hạng chưa mở',
      'Bạn đã bỏ trận đấu hạng · Tìm lại được sau 10 phút',
      'Chưa có kỳ đấu nào đang mở nên chưa đấu hạng được',
    ]);
    expect([fresh, off, left, between].map((p) => p.view!.search)).toEqual([undefined, undefined, undefined, undefined]);
    // All of them can still fight like before.
    await left.act('vs:open:slash');
    await fresh.act('vs:open:slash');
    await seconds(w, 1);
    expect(left.view!.match!.sides.map((s) => s.id)).toEqual(['left', 'new']);
    expect(left.view!.match!.ranked).toBeUndefined();
    // Nobody is asked or answered for a match that counts, and it is always at one's own strength.
    await a.act('vs:invite:slash:b:ranked');
    expect(a.notes.at(-1)).toBe('Đấu hạng chỉ gặp đối thủ qua Tìm trận');
    await a.act('vs:open:slash:even:ranked');
    expect(a.notes.at(-1)).toBe('Chọn họ kiếm');
  }));

it('brings together only those who both want it, the nearest in rating first', () =>
  arenaTest({ rooms: 4 }, async (w) => {
    const [plain, a, far, near] = await inside(w, { plain: undefined, a: standing(1200), far: standing(1000), near: standing(1180) });
    // The first one has waited longest, and is as strong as everybody, but does not play for a place.
    await plain.act('vs:open:slash');
    await a.act(seek);
    await seconds(w, 1);
    expect(a.view!.match).toBeUndefined();
    // Both at once, so that the arena has the choice.
    const send = (p: typeof far) => p.send({ op: 'action', version: 0, id: 'both', arg: seek });
    send(far);
    send(near);
    await seconds(w, 1);
    expect(a.view!.match).toMatchObject({ ranked: true, sides: [{ id: 'a' }, { id: 'near' }] });
    // Before the fight both see what title the other one holds.
    expect(a.view!.match!.sides.map((s) => s.title)).toEqual([undefined, undefined]);
    expect(far.view!.search).toMatchObject({ ranked: true });
    expect(plain.view!.search!.ranked).toBeUndefined();
  }));

it('writes down that the match was for the place, and asks afterwards where both stand now', () =>
  arenaTest({}, async (w) => {
    const [a, b] = await inside(w, { a: standing(1000), b: standing(1000) });
    await a.act(seek);
    await b.act(seek);
    await seconds(w, 1);
    await warmed(w, a, b);
    w.ranks.standings.set('a', standing(1016)).set('b', standing(984));
    await falls(w, 'b');
    await falls(w, 'b');
    await seconds(w, 3);
    expect(w.matches).toMatchObject([{ ranked: true, winner: 0, score: [2, 0] }]);
    expect(a.view!.last).toMatchObject({ ranked: true });
    expect([a.view!.standing!.rating, b.view!.standing!.rating]).toEqual([1016, 984]);
    expect(w.ranks.left).toEqual([]);
  }));

it('remembers who goes before the match begins, and lets the other one search on', () =>
  arenaTest({}, async (w) => {
    const [a, b] = await inside(w, { a: standing(1000), b: standing(1000) });
    await a.act(seek);
    await b.act(seek);
    await seconds(w, 1);
    expect(a.view!.match).toBeDefined();
    w.ranks.standings.set('b', standing(1000, { until: Date.now() + 120000, costs: 10 }));
    await b.act('vs:leave');
    await w.step(8);
    expect(w.ranks.left).toEqual(['b']);
    expect(w.matches).toEqual([]);
    expect(a.view!.search).toMatchObject({ ranked: true });
    expect(b.view!.standing).toMatchObject({ costs: 10 });
    await b.act(seek);
    expect(b.notes.at(-1)).toBe('Bạn đã bỏ trận đấu hạng · Tìm lại được sau 2 phút');
    // Whoever leaves a match that is not for a place is not remembered.
    await b.act('vs:open:slash');
    await a.act('vs:open:slash');
    await seconds(w, 1);
    await a.act('vs:leave');
    await w.step(8);
    expect(w.ranks.left).toEqual(['b']);
  }));

it('says nothing about a match that the server breaks off', () =>
  arenaTest({}, async (w) => {
    const [a, b] = await inside(w, { a: standing(1000), b: standing(1000) });
    await a.act(seek);
    await b.act(seek);
    await seconds(w, 7);
    expect(a.view!.match).toBeDefined();
    w.parts.arena!.ask({ op: 'flush' });
    await w.step(8);
    expect(w.matches).toEqual([]);
    expect(w.ranks.left).toEqual([]);
  }));

it('hears of a party that comes about while two are searching, and never brings those together', () =>
  arenaTest({ rooms: 4 }, async (w) => {
    // A friend invites the other one in the world. The invitation is still open when both are in the arena.
    for (const id of ['a', 'b', 'c']) w.heroes.set(id, grown(id));
    const [a, b] = [w.join('a'), w.join('b')];
    await w.step(4);
    await a.act('team:invite-b');
    await a.act('arena:enter');
    await b.act('arena:enter');
    await w.step(8);
    await a.act(seek);
    await b.act('team:accept');
    await b.act(seek);
    await seconds(w, 3);
    expect([a, b].map((p) => p.view!.match)).toEqual([undefined, undefined]);
    expect([a, b].map((p) => !!p.view!.search)).toEqual([true, true]);
    // Somebody else is still found.
    const c = w.join('c', { arena: true });
    await w.step(8);
    await c.act(seek);
    await seconds(w, 1);
    expect(c.view!.match!.sides.map((s) => s.id)).toEqual(['a', 'c']);
    // Once they are apart again they are strangers to the search.
    await c.act('vs:leave');
    await w.step(8);
    await b.act('team:leave');
    await seconds(w, 1);
    expect(a.view!.match!.sides.map((s) => s.id).sort()).toEqual(['a', 'b']);
  }));

it('takes a question back when the two of it have joined a party meanwhile', () =>
  arenaTest({}, async (w) => {
    w.heroes.set(
      'b',
      grown('b', (h) => {
        h.xp = 6000;
        h.owned.push('sun');
        h.presets[0].weapon = 'sun';
      }),
    );
    w.heroes.set('a', grown('a'));
    const [a, b] = [w.join('a'), w.join('b')];
    await w.step(4);
    await a.act('team:invite-b');
    await a.act('arena:enter');
    await b.act('arena:enter');
    await w.step(8);
    await a.act(seek);
    await b.act(seek);
    await seconds(w, 21);
    expect(a.view!.search!.wide).toMatchObject({ id: 'b' });
    await b.act('team:accept');
    await seconds(w, 1);
    expect([a, b].map((p) => p.view!.search!.wide)).toEqual([undefined, undefined]);
    await a.act('vs:wide:yes');
    await b.act('vs:wide:yes');
    await seconds(w, 1);
    expect(a.view!.match).toBeUndefined();
  }));
