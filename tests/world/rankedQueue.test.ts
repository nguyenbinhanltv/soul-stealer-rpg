/** The search for a match that counts for the place, in the arena as it runs: who may, whom they meet, and what the
 * gateway hears of it. */
import { describe, expect, it } from 'vitest';
import { shadowId, shadowOf } from '../../server/world/shadow';
import type { Hero } from '../../src/world/build';
import { features } from '../../src/world/journey';
import { HZ, key } from '../../src/world/protocol';
import { cultivation, type Standing } from '../../src/world/ranks';
import { distance } from '../../src/world/shore';
import { ringCenter, roundTimes } from '../../src/world/versus';
import { arenaTest, change, falls, fighter, fights, warmed, type World } from './gateway';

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
type Page = Awaited<ReturnType<typeof inside>>[number];
/** Two who are brought together and stand in the count. */
async function paired(w: World, ...others: string[]) {
  const people = await inside(w, Object.fromEntries(['a', 'b', ...others].map((id) => [id, standing(1000)])));
  for (const p of people.slice(0, 2)) await p.act(seek);
  await seconds(w, 1);
  expect(people[0].view!.match!.sides.map((s) => s.id)).toEqual(['a', 'b']);
  return people;
}
const block = (w: World, id: string, who: string) => change(w, id, (h) => h.journey!.friends!.blocks.push({ id: who, name: who }));
/** What the database will say of somebody who has left a match. */
const locked = (w: World, id: string, minutes = 2) => w.ranks.standings.set(id, standing(968, { until: Date.now() + minutes * 60_000, costs: 10 }));
const at = (w: World, id: string) => w.parts.arena!.match(id)!.fighters.get(id)!;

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
      'Chưa có mùa nào đang mở nên chưa đấu hạng được',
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

it('offers whoever looks for a match for the place the shadow of a real fighter after a minute, and goes on looking while it is fought', () =>
  arenaTest({}, async (w) => {
    const real = grown('Nguyễn Thật', (h) => {
      h.owned.push('sun');
      h.presets[0].weapon = 'sun';
    });
    w.shades.gear = shadowOf(real);
    const [a, b] = await inside(w, { a: standing(1000), b: standing(1000) });
    await a.act(seek);
    await seconds(w, 58);
    expect(w.shades.asked).toEqual([]);
    await seconds(w, 3);
    expect(w.shades.asked).toEqual(['a']);
    const { shade } = a.view!.search!;
    expect(shade).toEqual({ name: '', calling: 'sword', might: expect.any(Number) });
    expect(shade!.might).toBeGreaterThan(1000);
    await a.act('vs:shade:slash:used');
    await w.step(4);
    expect(a.view!.match).toMatchObject({ shade: true, sides: [{ id: 'a' }, { id: shadowId, name: '' }] });
    // Nothing on the page says whose it is.
    expect(JSON.stringify([a.view, a.replies, [...a.seen]])).not.toContain('Thật');
    expect(a.view!.search).toBeDefined();
    await fights(w, 'a');
    // It walks and strikes. Where it is at one moment is chance, and that may be where it began.
    const { p } = w.parts.arena!.match('a')!.fighters.get(shadowId)!;
    let farthest = 0;
    for (let i = 0; i < 12; i++) {
      await seconds(w, 0.25);
      farthest = Math.max(farthest, distance(p, { x: ringCenter.x + 4, z: ringCenter.z }));
    }
    expect(farthest).toBeGreaterThan(1);
    // Somebody real is worth more than any shadow.
    await b.act(seek);
    await seconds(w, 1);
    expect(a.view!.match).toMatchObject({ sides: [{ id: 'a' }, { id: 'b' }] });
    expect(a.view!.match!.shade).toBeUndefined();
    expect(w.matches).toEqual([]);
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
    expect(a.view!.match!.sides.map((s) => s.title)).toEqual(['falls', 'river']);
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

it('counts a block in the count like leaving, and puts only the other one back into the search', () =>
  arenaTest({}, async (w) => {
    const [a, b] = await paired(w);
    locked(w, 'b');
    block(w, 'b', 'a');
    await w.step(8);
    expect(w.ranks.left).toEqual(['b']);
    expect(w.matches).toEqual([]);
    expect(a.view!.search).toMatchObject({ ranked: true });
    expect(b.view!.search).toBeUndefined();
    expect(b.view!.match).toBeUndefined();
    await b.act(seek);
    expect(b.notes.at(-1)).toBe('Bạn đã bỏ trận đấu hạng · Tìm lại được sau 2 phút');
  }));

it('holds it against nobody when both block each other in the same moment', () =>
  arenaTest({}, async (w) => {
    const [a, b] = await paired(w);
    block(w, 'a', 'b');
    block(w, 'b', 'a');
    await seconds(w, 3);
    expect(w.ranks.left).toEqual([]);
    expect(w.matches).toEqual([]);
    // Both look for somebody else.
    expect([a, b].map((p) => [!!p.view!.search, p.view!.match])).toEqual([[true, undefined], [true, undefined]]);
  }));

describe('a first round in which one of the two does nothing', () => {
  /** One of them fights, and the other one has no automatic attack that would do it for him. */
  async function alone(w: World) {
    const [a, b] = await paired(w);
    at(w, 'b').p.auto = false;
    a.hold(0.6, 0, key.slash);
    await seconds(w, 6);
    expect([at(w, 'a').joined, at(w, 'b').joined]).toEqual([true, false]);
    return [a, b];
  }
  const given = { ranked: true, winner: 0, forfeited: 'b', idle: true, rounds: [] };
  async function counted(w: World, a: Page, b: Page) {
    expect(w.matches).toMatchObject([given]);
    expect([a, b].map((p) => p.view!.last)).toMatchObject([given, given]);
    // The line that keeps him from the next one comes with the match, and not a second time.
    expect(w.ranks.left).toEqual([]);
    await b.act(seek);
    expect(b.notes.at(-1)).toBe('Bạn đã bỏ trận đấu hạng · Tìm lại được sau 2 phút');
  }
  it('is a match that he has given up, when he is felled', () =>
    arenaTest({}, async (w) => {
      const [a, b] = await alone(w);
      locked(w, 'b');
      at(w, 'b').p.hp = 0;
      await seconds(w, 1);
      await counted(w, a, b);
    }));
  it('and when the time is up', () =>
    arenaTest({}, async (w) => {
      const [a, b] = await alone(w);
      a.hold(0, 0);
      locked(w, 'b', 3.5);
      await seconds(w, roundTimes.round);
      expect(a.view!.match).toBeUndefined();
      await counted(w, a, b);
    }));
  it('and when he has lost his connection in the count', () =>
    arenaTest({}, async (w) => {
      const [a, b] = await paired(w);
      b.drop();
      a.hold(0.6, 0, key.slash);
      await seconds(w, 7);
      at(w, 'b').p.hp = 0;
      await seconds(w, 1);
      expect(w.matches).toMatchObject([given]);
      expect(a.view!.last).toMatchObject(given);
    }));
  it('is no match when neither has done anything', () =>
    arenaTest({}, async (w) => {
      const [a, b] = await paired(w);
      for (const id of ['a', 'b']) at(w, id).p.auto = false;
      await seconds(w, roundTimes.count + roundTimes.round + 1);
      expect([a, b].map((p) => [p.view!.match, p.view!.last])).toEqual([[undefined, undefined], [undefined, undefined]]);
      expect([w.matches, w.ranks.left]).toEqual([[], []]);
    }));
  it('counts as lost like any other when he has only walked about, or the other one could win by staying out of reach', () =>
    arenaTest({}, async (w) => {
      const [, b] = await alone(w);
      b.hold(0.3, 0.1);
      await seconds(w, 1);
      at(w, 'b').p.hp = 0;
      await seconds(w, 1);
      expect(w.matches).toEqual([]);
      const { match } = b.view!;
      expect(match!.rounds).toMatchObject([{ winner: 0 }]);
    }));
  it('is still no match where nothing is at stake', () =>
    arenaTest({}, async (w) => {
      const [a, b] = await inside(w, { a: undefined, b: undefined });
      for (const p of [a, b]) await p.act('vs:open:slash');
      await seconds(w, 1);
      at(w, 'b').p.auto = false;
      a.hold(0.6, 0, key.slash);
      await seconds(w, 6);
      at(w, 'b').p.hp = 0;
      await seconds(w, 1);
      expect(w.matches).toEqual([]);
      expect(a.view!.last).toBeUndefined();
    }));
});

describe('the wait after a match that was left', () => {
  /** b has lost a round and goes. Where he stands from then on is what the database will say once the match is written. */
  async function losing(w: World) {
    const people = await paired(w, 'c');
    await warmed(w, people[0], people[1]);
    await falls(w, 'b');
    await fights(w, 'b');
    locked(w, 'b', 60);
    return people;
  }
  async function kept(w: World, b: Page, c: Page) {
    expect(b.view!.search).toBeUndefined();
    expect(b.view!.standing!.until).toBeGreaterThan(Date.now());
    await c.act(seek);
    await seconds(w, 20);
    expect([b, c].map((p) => p.view!.match)).toEqual([undefined, undefined]);
  }
  it('holds when the next search is asked for in the same breath', () =>
    arenaTest({ rooms: 4 }, async (w) => {
      const [, b, c] = await losing(w);
      for (const [i, arg] of ['vs:leave', seek].entries()) b.send({ op: 'action', version: 0, id: 'x' + i, arg });
      await seconds(w, 1);
      expect(w.matches).toMatchObject([{ forfeited: 'b' }]);
      expect(b.notes.at(-1)).toBe('Đang đọc điểm hạng · Thử lại sau vài giây');
      await kept(w, b, c);
    }));
  it('holds while the result is still on its way to the database, for however long', () =>
    arenaTest({ rooms: 4, hold: true }, async (w) => {
      const [, b, c] = await losing(w);
      await b.act('vs:leave');
      // Whatever is asked now is answered with what was true before the match, and is not taken.
      w.ranks.standings.set('b', standing(1000));
      for (let i = 0; i < 3; i++) {
        await b.act(seek);
        await seconds(w, 1);
        expect([b.view!.search, b.view!.standing]).toEqual([undefined, undefined]);
      }
      locked(w, 'b', 60);
      w.waiting.splice(0).forEach((go) => go());
      await seconds(w, 1);
      await kept(w, b, c);
    }));
  it('ends a search that began before it was known', () =>
    arenaTest({ rooms: 4 }, async (w) => {
      const [b, c] = await inside(w, { b: standing(1000), c: standing(1000) });
      await b.act(seek);
      locked(w, 'b');
      w.parts.arena!.handle({ op: 'standing', id: 'b', standings: { own: w.ranks.standings.get('b')! } });
      await seconds(w, 1);
      expect(b.notes.at(-1)).toBe('Bạn đã bỏ trận đấu hạng · Tìm lại được sau 2 phút');
      await kept(w, b, c);
    }));
});

describe('the end of a term', () => {
  const closed = 'Chưa có mùa nào đang mở nên chưa đấu hạng được';
  it('stops whoever is still searching, and all of them hear of the next one by themselves', () =>
    arenaTest({ rooms: 4 }, async (w) => {
      const ends = Date.now() + 10_000,
        term = { term: 2, ends };
      const [a, b] = await inside(w, { a: standing(1000, term), b: standing(1400, term) });
      await a.act(seek);
      await seconds(w, 3);
      expect(a.view!.search).toMatchObject({ ranked: true });
      for (const id of ['a', 'b']) w.ranks.standings.set(id, standing(1000, { term: null }));
      await seconds(w, 8);
      expect(a.view!.search).toBeUndefined();
      expect(a.notes.at(-1)).toBe(closed);
      expect([a, b].map((p) => p.view!.standing!.term)).toEqual([null, null]);
      await b.act(seek);
      expect(b.notes.at(-1)).toBe(closed);
      for (const id of ['a', 'b']) w.ranks.standings.set(id, standing(1000, { term: 3, ends: ends + 1e9 }));
      await seconds(w, 62);
      expect([a, b].map((p) => p.view!.standing!.term)).toEqual([3, 3]);
      await b.act(seek);
      await w.step(8);
      expect(b.view!.search).toMatchObject({ ranked: true });
    }));
  it('is known after a minute when somebody has moved it forward in the database', () =>
    arenaTest({}, async (w) => {
      const [a] = await inside(w, { a: standing(1000, { term: 2, ends: Date.now() + 1e9 }) });
      await a.act(seek);
      w.ranks.standings.set('a', standing(1000, { term: null }));
      await seconds(w, 62);
      expect(a.view!.search).toBeUndefined();
      expect(a.view!.standing!.term).toBeNull();
      expect(a.notes.at(-1)).toBe(closed);
    }));
});

describe('a match for a place with equal numbers', () => {
  const fair = 'vs:open:slash:fair:desk',
    machine = (more = '') => `vs:machine:slash${more}:desk`;
  const people = async (w: World, ratings: Record<string, number>) => {
    for (const [id, points] of Object.entries(ratings)) {
      w.ranks.fair.set(id, standing(points));
      if (!w.heroes.has(id)) w.heroes.set(id, fighter(id));
    }
    const pages = Object.keys(ratings).map((id) => w.join(id, { arena: true }));
    await w.step(8);
    return pages;
  };
  it('needs no cultivation, goes by the points of its own ladder and is fought by two who have just set out', () =>
    arenaTest({ rooms: 4 }, async (w) => {
      w.heroes.set('b', grown('b', (h) => (h.xp = 6000)));
      const [a, b] = await people(w, { a: 1210, b: 1100 });
      expect(a.view).toMatchObject({ standing: { rating: 1000 }, fair: { rating: 1210 } });
      await a.act('vs:open:slash:fair:seal:desk');
      await w.step(4);
      expect(a.view!.search).toEqual(expect.objectContaining({ even: true, ranked: true, calling: 'seal' }));
      expect(b.view!.waiting).toEqual({ fair: 1 });
      await b.act(fair);
      await seconds(w, 1);
      const { match } = a.view!;
      expect(match).toMatchObject({ even: true, ranked: true, sides: [{ id: 'a', calling: 'seal', title: 'cliff' }, { id: 'b', calling: 'sword', title: 'boulder' }] });
      expect(match!.sides[0].might).toBe(match!.sides[1].might);
      await warmed(w, a, b);
      for (const p of [a, b]) p.hold(0, 0, key.dash);
      await seconds(w, 1);
      await falls(w, 'b');
      for (const p of [a, b]) p.hold(0, 0, key.dash);
      await seconds(w, 1);
      await falls(w, 'b');
      await seconds(w, 3);
      expect(w.matches).toMatchObject([{ even: true, ranked: true, winner: 0 }]);
    }));
  it('is not met by those who play for the other place, unless they take both', () =>
    arenaTest({ rooms: 4 }, async (w) => {
      for (const id of ['a', 'b', 'c']) w.heroes.set(id, grown(id));
      const [a, b, c] = await people(w, { a: 1000, b: 1000, c: 1000 });
      await a.act(seek);
      await b.act(fair);
      await seconds(w, 2);
      expect([a, b].map((p) => p.view!.match)).toEqual([undefined, undefined]);
      expect(c.view!.waiting).toEqual({ ranked: 1, fair: 1 });
      // The same for those who are still in the lobby.
      expect(w.game.waiting).toEqual({ own: 1, even: 1 });
      // Who takes both comes after them and fights by the rules of the one who has waited longest.
      await c.act('vs:open:slash:fair:fist:both:desk');
      await seconds(w, 1);
      expect(a.view!.match).toMatchObject({ ranked: true, sides: [{ id: 'a' }, { id: 'c', calling: 'sword' }] });
      expect(a.view!.match!.even).toBeUndefined();
      expect(b.view!.search).toMatchObject({ even: true });
      expect(w.game.waiting).toEqual({ own: 0, even: 1 });
      await b.act('vs:leave');
      await w.step(4);
      expect(w.game.waiting).toEqual({ own: 0, even: 0 });
    }));
  it('shows the higher of both titles to whoever looks around, and in a match that of its ladder', () =>
    arenaTest({}, async (w) => {
      w.ranks.standings.set('a', standing(1120)).set('b', standing(1010));
      const [a, b] = await people(w, { a: 1210, b: 1370 });
      expect([a, b].map((p) => p.view!.peers.map((who) => who.title))).toEqual([['range'], ['cliff']]);
      await a.act('vs:invite:slash:b:even');
      await w.step(4);
      expect(b.view!.from).toMatchObject({ id: 'a', even: true, title: 'cliff' });
      await a.act('vs:decline');
      await b.act('vs:invite:slash:a');
      await w.step(4);
      expect(a.view!.from).toMatchObject({ id: 'b', title: 'brook' });
    }));
  it('asks whoever takes both for what both need', () =>
    arenaTest({}, async (w) => {
      const [a] = await people(w, { a: 1000 });
      await a.act('vs:open:slash:fair:both:desk');
      expect(a.notes.at(-1)).toBe('Cần 480 tu vi để đấu hạng');
      expect(a.view!.search).toBeUndefined();
      // Nobody is asked or answered for a place, and the ring at the lake has none.
      await a.act('vs:invite:slash:b:fair');
      expect(a.notes.at(-1)).toBe('Đấu hạng chỉ gặp đối thủ qua Tìm trận');
      await a.act('vs:open:slash:even:both');
      await w.step(4);
      expect(a.view!.search!.both).toBeUndefined();
    }));
  it('is closed by itself, and the other one goes on', () =>
    arenaTest({}, async (w) => {
      w.heroes.set('a', fighter('a', features.filter((f) => f !== 'ranked_even')));
      const [a] = await people(w, { a: 1000 });
      expect(a.view!.fair).toBeUndefined();
      await a.act(fair);
      expect(a.notes.at(-1)).toBe('Đấu hạng chưa mở');
    }));
  it('goes on being looked for while somebody fights a machine, and takes them out of that', () =>
    arenaTest({ rooms: 4 }, async (w) => {
      const [a, b] = await people(w, { a: 1000, b: 1000 });
      await a.act(fair);
      await seconds(w, 40);
      // Nobody is put before a machine who plays for a place, and nobody with equal numbers before a shadow of somebody grown.
      expect(a.view!.match).toBeUndefined();
      await seconds(w, 30);
      expect(w.shades.asked).toEqual([]);
      const { since } = a.view!.search!;
      await a.act(machine(':even:fist'));
      await w.step(8);
      expect(a.view!.match).toMatchObject({ machine: expect.any(String), even: true, sides: [{ calling: 'fist' }, {}] });
      expect(a.view!.match!.ranked).toBeUndefined();
      expect(a.view!.search).toMatchObject({ ranked: true, even: true, since });
      await a.act('vs:leave');
      await seconds(w, 1);
      expect(a.view!.match).toBeUndefined();
      expect(a.view!.search).toMatchObject({ ranked: true, since });
      await a.act(machine());
      await seconds(w, 1);
      await b.act(fair);
      await seconds(w, 1);
      expect(a.view!.match).toMatchObject({ ranked: true, even: true, sides: [{ id: 'a' }, { id: 'b' }] });
      expect(w.matches).toEqual([]);
      // Whoever does not play for a place begins another search with each machine, and has none after it.
      await b.act('vs:leave');
      await w.step(8);
      expect(w.ranks.left).toEqual(['b']);
      expect(w.ranks.on).toEqual(['even']);
      await b.act(machine());
      await b.act('vs:leave');
      await seconds(w, 1);
      expect(b.view!.search).toBeUndefined();
    }));
});
