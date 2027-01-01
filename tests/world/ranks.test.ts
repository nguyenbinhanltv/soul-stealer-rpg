import { describe, expect, it } from 'vitest';
import {
  after,
  ahead,
  ashFor,
  early,
  expected,
  gapOf,
  headStart,
  honour,
  lockedUntil,
  mightIn,
  placed,
  rating,
  stronger,
  titleAt,
  titles,
  unproven,
  worthOf,
} from '../../src/world/ranks';
import type { Match, Round } from '../../src/world/versus';

const even = { mine: 1000, theirs: 1000, gap: 0, played: 50 };
const round = (might: [number, number]) => ({ might }) as Round;

describe('the points of a match', () => {
  it('are those of Elo for two who are equally strong', () => {
    expect(after({ ...even, score: 1 })).toBe(1016);
    expect(after({ ...even, score: 0.5 })).toBe(1000);
    expect(after({ ...even, score: 0 })).toBe(984);
    // Two hundred points more are three wins in four.
    expect(expected({ mine: 1200, theirs: 1000, gap: 0 })).toBeCloseTo(0.76, 2);
    expect(after({ ...even, mine: 1200, score: 1 })).toBe(1208);
    expect(after({ ...even, mine: 1200, score: 0 })).toBe(1176);
  });
  it('are taken from one and given to the other', () => {
    for (const gap of [0, 3, 10, 35])
      for (const score of [0, 0.5, 1] as const) {
        const a = after({ mine: 1130, theirs: 1010, gap, score, played: 9 }) - 1130,
          b = after({ mine: 1010, theirs: 1130, gap: -gap, score: (1 - score) as 0 | 0.5 | 1, played: 9 }) - 1010;
        expect(a + b).toBeCloseTo(0);
      }
  });
  it('count double in the first five matches', () => {
    for (let played = 0; played < early.matches; played++) expect(after({ ...even, played, score: 1 })).toBe(1032);
    expect(after({ ...even, played: early.matches, score: 1 })).toBe(1016);
  });
  it('count half against somebody in their first matches, where nothing had to be earned before', () => {
    const won = (played: number, theirs: number) => after({ ...even, played, score: 1, ...(theirs < early.matches && { share: unproven }) }) - 1000;
    expect([won(0, 0), won(0, 9), won(9, 0), won(9, 9)]).toEqual([16, 32, 8, 16]);
    // It is the whole match that weighs less, so nobody loses more to a stranger than there was to win.
    expect(after({ ...even, score: 0, share: unproven })).toBe(992);
  });
  it('give the stronger one less for a win and take more for a loss, the more the stronger he is', () => {
    const wins = [0, 5, 10, 20, 42].map((gap) => after({ ...even, gap, score: 1 }) - 1000),
      losses = [0, 5, 10, 20, 42].map((gap) => after({ ...even, gap, score: 0 }) - 1000);
    expect(wins).toEqual([16, 14, 13, 9, 4]);
    expect(losses).toEqual([-16, -18, -19, -23, -28]);
    // And the weaker one the other way round.
    expect(after({ ...even, gap: -20, score: 1 })).toBe(1023);
    expect(after({ ...even, gap: -20, score: 0 })).toBe(991);
  });
  it('expect of two with the same points exactly what was measured', () => {
    for (const [gap, share] of stronger) expect(expected({ mine: 1000, theirs: 1000, gap })).toBeCloseTo(share, 6);
    // Nobody has measured further out, so it stays as it is.
    expect(headStart(400)).toBe(headStart(42));
    // In between it rises without a step.
    for (let gap = 0; gap < 60; gap++) expect(headStart(gap + 1)).toBeGreaterThanOrEqual(headStart(gap));
    expect(headStart(-7)).toBe(-headStart(7));
  });
  it('move by one at least when somebody has won, and never fall through the floor', () => {
    expect(after({ mine: 2400, theirs: 1000, gap: 42, score: 1, played: 90 })).toBe(2401);
    expect(after({ mine: 1000, theirs: 2400, gap: -42, score: 0, played: 90 })).toBe(999);
    expect(after({ mine: rating.lowest, theirs: 100, gap: 0, score: 0, played: 90 })).toBe(rating.lowest);
  });
  it('are whole numbers, whatever goes in', () => {
    for (let i = 0; i < 500; i++) {
      const c = {
        mine: 100 + ((i * 37) % 2400),
        theirs: 100 + ((i * 101) % 2400),
        gap: ((i * 13) % 160) - 80,
        score: ([0, 0.5, 1] as const)[i % 3],
        played: i % 9,
      };
      const points = after(c);
      expect(Number.isInteger(points)).toBe(true);
      expect(Math.abs(points - c.mine)).toBeLessThanOrEqual(rating.most * early.counts);
    }
  });
});

describe('what both brought', () => {
  it('is measured by the weaker one, as the search does it', () => {
    expect(gapOf(1100, 1000)).toBeCloseTo(10);
    expect(gapOf(1000, 1100)).toBeCloseTo(-10);
  });
  it('is the mean of the rounds, so a weak set in the first one hides nothing', () => {
    expect(mightIn({ might: [500, 1000], rounds: [round([500, 1000]), round([1500, 1000])] })).toEqual([1000, 1000]);
    expect(mightIn({ might: [500, 1000], rounds: [] })).toEqual([500, 1000]);
    expect(mightIn({})).toEqual([1, 1]);
  });
});

describe('the ash of a match', () => {
  const match = (over: Partial<Match>) =>
    ({ winner: 0, rounds: [round([1, 1])], members: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], ...over }) as Match;
  it('is there for both, and more for whoever has won', () => {
    expect([worthOf(match({}), 0), worthOf(match({}), 1)]).toEqual([ashFor.won, ashFor.lost]);
    expect([worthOf(match({ winner: null }), 0), worthOf(match({ winner: null }), 1)]).toEqual([ashFor.drawn, ashFor.drawn]);
  });
  it('is not for whoever leaves, and for nobody before a round was fought to its end', () => {
    expect([worthOf(match({ forfeited: 'b' }), 0), worthOf(match({ forfeited: 'b' }), 1)]).toEqual([ashFor.won, 0]);
    expect([worthOf(match({ forfeited: 'b', rounds: [] }), 0), worthOf(match({ forfeited: 'b', rounds: [] }), 1)]).toEqual([0, 0]);
  });
});

describe('leaving', () => {
  it('closes the search for two, ten and then sixty minutes', () => {
    const minutes = [0, 1, 2, 3, 4, 9].map((times) => (lockedUntil(times, 1000) - (times ? 1000 : 0)) / 60000);
    expect(minutes).toEqual([0, 2, 10, 60, 60, 60]);
  });
});

describe('the titles', () => {
  it('begin at their border', () => {
    expect([99, 999, 1000, 1099, 1100, 1200, 1349, 1350, 1500, 2600].map((points) => titleAt(points))).toEqual([
      ...['rain', 'rain', 'brook', 'brook', 'river', 'falls', 'falls', 'sea', 'clouds', 'clouds'],
    ]);
    expect(titles.every((t, i) => !i || t.from > titles[i - 1].from)).toBe(true);
  });
  it('say how far the next one is', () => {
    expect(ahead(1040)).toEqual({ id: 'river', points: 60 });
    expect(ahead(1700)).toBeUndefined();
  });
  it('are held after five matches, and until then those of the last term stay', () => {
    expect(placed({ played: 4 })).toBe(false);
    expect(honour({ rating: 1090, played: 4 })).toBeUndefined();
    expect(honour({ rating: 1090, played: 4, former: 1360 })).toBe('sea');
    expect(honour({ rating: 1090, played: 5, former: 1360 })).toBe('brook');
    expect(honour()).toBeUndefined();
  });
});
