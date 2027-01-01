import { expect, it } from 'vitest';
import { evenFor, Queue, reach, type Seeker, type Wait } from '../../server/world/queue';
import { HZ } from '../../src/world/protocol';
import { apart, searching, span } from '../../src/world/versus';
import { dice } from './duels';

const seconds = (n: number) => n * HZ;
type Person = Partial<Seeker> & { might: number };
/** A queue of these, who are all there and free unless something else is said. */
function queue(people: Record<string, Person | number>, fits = (_a: string, _b: string) => true) {
  const all = new Map(
    Object.entries(people).map(([id, p]) => [
      id,
      { rating: 0, fair: 0, session: true, ready: true, busy: false, ...(typeof p === 'number' ? { might: p } : p) } as Seeker,
    ]),
  );
  const q = new Queue((id) => all.get(id), fits);
  const seek = (id: string, t = 0, more: { even?: boolean; ranked?: true; both?: true; party?: string[] } = {}) =>
    q.seek(id, { arms: { blade: 'slash' }, even: false, party: [id], ...more }, t);
  /** Looks at everything as the arena does, and lets those go who begin a match. */
  const look = (t: number) => {
    const gone = q.sweep(t),
      pairs = q.match(t);
    for (const id of pairs.flat()) q.stop(id);
    return { gone, pairs: pairs.map((p) => p.sort().join('')) };
  };
  return { q, all, seek, look };
}

it('writes a range on the screen that holds exactly whom the search can meet', () => {
  for (const percent of [searching.near, searching.far])
    for (let mine = 700; mine < 2600; mine += 7) {
      const [from, to] = span(mine, percent);
      for (const theirs of [from - 1, from, to, to + 1]) {
        const { seek, look } = queue({ a: mine, b: theirs });
        seek('a');
        seek('b');
        const met = look(percent === searching.near ? 0 : seconds(searching.widens)).pairs.length > 0,
          near = theirs >= from && theirs <= to;
        expect(met, `${mine} and ${theirs}`).toBe(near);
        // Nor does the difference that is written there ever say less than it is.
        expect(apart(mine, theirs) <= percent).toBe(near);
      }
    }
});
it('brings two together at once within five hundredths, and within ten when both have waited twenty seconds', () => {
  const { seek, look } = queue({ a: 1000, b: 1080, c: 1050 });
  seek('a');
  seek('b', seconds(5));
  expect(look(seconds(19)).pairs).toEqual([]);
  // One of them has reached further by now, and the other would meet somebody outside the range on their screen.
  expect(look(seconds(21)).pairs).toEqual([]);
  expect(look(seconds(25)).pairs).toEqual(['ab']);
  seek('a', seconds(30));
  seek('c', seconds(30));
  expect(look(seconds(30)).pairs).toEqual(['ac']);
});
it('lets whoever has waited longest choose first, the nearest in rating and then in strength', () => {
  const { seek, look } = queue({ a: 1000, b: 1040, c: 1010, d: 1005 });
  for (const [i, id] of ['c', 'a', 'd', 'b'].entries()) seek(id, i);
  expect(look(9).pairs).toEqual(['cd', 'ab']);
  const rated = queue({ a: { might: 1000, rating: 1500 }, b: { might: 1000, rating: 1200 }, c: { might: 1040, rating: 1490 } });
  for (const id of 'abc') rated.seek(id);
  expect(rated.look(0).pairs).toEqual(['ac']);
});
it('goes by the party of this moment, not by the one with which the search began', () => {
  const { q, seek, look } = queue({ a: 1000, b: 1080 });
  seek('a');
  seek('b');
  expect(look(seconds(10)).pairs).toEqual([]);
  for (const id of 'ab') q.joined(id, ['a', 'b']);
  // From here on they are near enough, and friends.
  expect(look(seconds(25)).pairs).toEqual([]);
  for (const id of 'ab') q.joined(id, [id]);
  expect(look(seconds(26)).pairs).toEqual(['ab']);
  // Whoever looks for nobody has nothing to be told.
  q.joined('c', ['c']);
  expect(q.waits.size).toBe(0);
});
it('takes back what it has asked two who have joined a party since', () => {
  const { q, seek, look } = queue({ a: 1000, b: 1500 });
  seek('a');
  seek('b');
  look(seconds(21));
  expect(q.offers.size).toBe(2);
  q.joined('b', ['a', 'b']);
  look(seconds(22));
  expect(q.offers.size).toBe(0);
});
it('keeps those who play for a place apart from those who do not', () => {
  const { seek, look } = queue({ a: 1000, b: 1000, c: 1000 });
  seek('a', 0, { ranked: true });
  seek('b', 1);
  expect(look(2).pairs).toEqual([]);
  seek('c', 3, { ranked: true });
  expect(look(4).pairs).toEqual(['ac']);
});
it('joins both ladders for whoever takes either, by the rules of the one who does not, or who has waited longer', () => {
  const ranked = true as const,
    both = true as const;
  const met = (a: object, b: object, people: Record<string, Person | number> = { a: 1000, b: 1000 }) => {
    const { q, seek } = queue(people);
    seek('a', 0, { ranked, ...a });
    seek('b', 1, { ranked, ...b });
    const waits = ['a', 'b'].map((id) => q.waits.get(id)!) as [Wait, Wait];
    expect(evenFor(waits[1], waits[0])).toBe(evenFor(...waits));
    return [q.match(2).length, evenFor(...waits)];
  };
  expect(met({ even: true }, {})).toEqual([0, undefined]);
  expect(met({ even: true }, { both })).toEqual([1, true]);
  expect(met({ both }, { even: true })).toEqual([1, true]);
  expect(met({ even: true, both }, {})).toEqual([1, false]);
  expect(met({ even: true, both }, { both })).toEqual([1, true]);
  expect(met({ both }, { even: true, both })).toEqual([1, false]);
  // Strength only matters where it goes into the match.
  const apart = { a: 1000, b: 1900 };
  expect(met({ even: true }, { both }, apart)).toEqual([1, true]);
  expect(met({ both }, { even: true, both }, apart)).toEqual([0, false]);
  // Nobody is brought into a match for a place who looks for one without.
  const { seek, look } = queue({ a: 1000, b: 1000 });
  seek('a', 0, { even: true });
  seek('b', 0, { ranked, both });
  expect(look(seconds(30)).pairs).toEqual([]);
});
it('goes by the points of the ladder that a match would be for', () => {
  const ranked = true as const;
  const { seek, look } = queue({
    a: { might: 1000, rating: 1500, fair: 1000 },
    b: { might: 1000, rating: 1500, fair: 1400 },
    c: { might: 1000, rating: 900, fair: 1010 },
  });
  for (const id of 'abc') seek(id, 0, { ranked, even: true });
  expect(look(0).pairs).toEqual(['ac']);
});
it('never brings together who has blocked, who is of one party, or who wants something else', () => {
  const blocked = queue({ a: 1000, b: 1000 }, () => false);
  blocked.seek('a');
  blocked.seek('b');
  expect(blocked.look(seconds(100)).pairs).toEqual([]);
  expect(blocked.q.offers.size).toBe(0);
  const party = queue({ a: 1000, b: 1000 });
  party.seek('a', 0, { party: ['a', 'b'] });
  party.seek('b');
  expect(party.look(0).pairs).toEqual([]);
  // Equal numbers make every strength fit, but only for two who both want them.
  const even = queue({ a: 1000, b: 3000, c: 3000 });
  even.seek('a', 0, { even: true });
  even.seek('b');
  expect(even.look(0).pairs).toEqual([]);
  even.seek('c', 1, { even: true });
  expect(even.look(1).pairs).toEqual(['ac']);
});
it('asks two who are further apart only when both have waited, and needs the word of both', () => {
  const { q, seek, look } = queue({ a: 1000, b: 1300, c: 1500 });
  for (const id of 'abc') seek(id);
  look(seconds(19));
  expect(q.offers.size).toBe(0);
  expect(look(seconds(20)).pairs).toEqual([]);
  // The oldest one gets the nearest, and nobody is asked about two at a time.
  expect([...q.offers].map(([id, o]) => [id, o.who])).toEqual([['a', 'b'], ['b', 'a']]);
  q.answer('a', true);
  expect(look(seconds(21)).pairs).toEqual([]);
  q.answer('b', true);
  expect(look(seconds(22)).pairs).toEqual(['ab']);
  expect([...q.waits.keys()]).toEqual(['c']);
});
it('never asks again about whoever was refused, and only half a minute later about whoever has not answered', () => {
  const { q, seek, look } = queue({ a: 1000, b: 1300, c: 1500 });
  for (const id of 'abc') seek(id);
  look(seconds(20));
  q.answer('b', false);
  look(seconds(21));
  expect([...q.offers].map(([id, o]) => id + o.who)).toEqual(['ac', 'ca']);
  // Twenty seconds without an answer, and somebody else has the next turn.
  look(seconds(42));
  expect([...q.offers].map(([id, o]) => id + o.who)).toEqual(['bc', 'cb']);
  look(seconds(63));
  expect(q.offers.size).toBe(0);
  look(seconds(71));
  expect(q.offers.size).toBe(0);
  look(seconds(72));
  expect([...q.offers].map(([id, o]) => id + o.who)).toEqual(['ac', 'ca']);
  // One who agrees and hears nothing has not been refused either.
  q.answer('a', true);
  look(seconds(93));
  expect([...q.offers].map(([id, o]) => id + o.who)).toEqual(['bc', 'cb']);
  for (let t = 114; t < 400; t += 5) {
    expect(look(seconds(t)).pairs).toEqual([]);
    expect(q.offers.get('a')?.who).not.toBe('b');
  }
  // Somebody nearer comes, who needs no question.
  seek('b', seconds(100));
  seek('a', seconds(100));
  expect(q.waits.get('a')!.refused.size + q.waits.get('a')!.missed.size).toBe(0);
});
it('forgets the question when somebody near turns up, or one of the two goes', () => {
  const { q, all, seek, look } = queue({ a: 1000, b: 1300, c: 1310 });
  seek('a');
  seek('b');
  look(seconds(20));
  expect(q.offers.size).toBe(2);
  seek('c', seconds(20));
  expect(look(seconds(21)).pairs).toEqual(['bc']);
  expect(q.offers.size).toBe(0);
  seek('b', seconds(21));
  look(seconds(45));
  expect(q.offers.size).toBe(2);
  // Whoever only fights a shadow is not asked anything, but can still be called away by a match that needs no question.
  all.get('b')!.busy = true;
  look(seconds(46));
  expect(q.offers.size).toBe(0);
  expect(q.waits.get('a')!.refused.size).toBe(0);
  all.get('b')!.might = 1010;
  expect(look(seconds(47)).pairs).toEqual(['ab']);
});
it('waits ten seconds for a lost connection, matches nobody without one and then lets go', () => {
  const { all, seek, look } = queue({ a: 1000, b: 1000 });
  seek('a');
  Object.assign(all.get('a')!, { session: false, ready: false });
  look(1);
  seek('b', 2);
  expect(look(seconds(9))).toEqual({ gone: [], pairs: [] });
  Object.assign(all.get('a')!, { session: true, ready: true });
  expect(look(seconds(9) + 1).pairs).toEqual(['ab']);
  seek('a', seconds(20));
  all.get('a')!.session = false;
  look(seconds(20));
  expect(look(seconds(31)).gone).toEqual(['a']);
  seek('b', seconds(31));
  all.delete('b');
  expect(look(seconds(31)).gone).toEqual(['b']);
});
it('never has anybody in two matches, forgets nobody and keeps to the reach, whatever they do', () => {
  const roll = dice(7),
    ids = [...'abcdefghijklmnopqrst'],
    people = Object.fromEntries(ids.map((id) => [id, 900 + Math.floor(roll() * 2500)]));
  const { q, all, seek } = queue(people, (a, b) => (a.charCodeAt(0) + b.charCodeAt(0)) % 7 !== 0);
  const playing = new Map<string, number>();
  let met = 0,
    agreed = 0;
  for (let t = 0; t < seconds(1800); t += HZ / 4) {
    for (const [id, until] of playing) if (until <= t) playing.delete(id);
    for (const id of ids) {
      const x = roll(),
        p = all.get(id)!;
      if (x < 0.01 && !playing.has(id)) seek(id, t);
      else if (x < 0.012) q.stop(id);
      else if (x < 0.02) p.session = !p.session;
      else if (x < 0.1 && q.offers.has(id)) q.answer(id, roll() < 0.6);
      p.ready = p.session && !playing.has(id);
    }
    q.sweep(t);
    for (const [id, o] of q.offers) expect(q.offers.get(o.who)!.who).toBe(id);
    const words = new Map([...q.offers].map(([id, o]) => [id, o.yes])),
      pairs = q.match(t);
    expect(new Set(pairs.flat()).size).toBe(pairs.length * 2);
    for (const [a, b] of pairs) {
      const [x, y] = [a, b].map((id) => ({ wait: q.waits.get(id)!, ...all.get(id)! }));
      expect(playing.has(a) || playing.has(b) || !x.ready || !y.ready).toBe(false);
      expect((a.charCodeAt(0) + b.charCodeAt(0)) % 7).not.toBe(0);
      const far = apart(x.might, y.might) > Math.min(reach(x.wait, t), reach(y.wait, t));
      if (far) expect([words.get(a), words.get(b)]).toEqual([true, true]);
      if (far) agreed++;
      met++;
    }
    for (const id of pairs.flat()) {
      q.stop(id);
      playing.set(id, t + seconds(60));
    }
    for (const id of q.offers.keys()) expect(q.waits.has(id)).toBe(true);
  }
  expect(met).toBeGreaterThan(50);
  expect(agreed).toBeGreaterThan(5);
});
