import { describe, expect, it } from 'vitest';
import { RANKS } from '../game/config';
import { clock, count, percent, rankFor, roman } from './format';

describe('numbers the player reads', () => {
  it('shows time as minutes and seconds, with hours only when there are any', () => {
    expect([0, 9.99, 61, 3599, 4112].map(clock)).toEqual(['0:00', '0:09', '1:01', '59:59', '1:08:32']);
  });

  it('counts tiers and zones in roman numerals, then in digits', () => {
    expect([1, 4, 5, 10, 11].map(roman)).toEqual(['I', 'IV', 'V', 'X', '11']);
  });

  it('groups large numbers and rounds shares', () => {
    expect(count(1284200)).toBe('1,284,200');
    expect([-0.2, 0.336, 1.4].map(percent)).toEqual(['0%', '34%', '100%']);
  });
});

describe('the rank of a best run', () => {
  it('is the last one whose points were reached', () => {
    for (const [index, rank] of RANKS.entries()) {
      expect(rankFor(rank.points)).toBe(rank);
      if (index > 0) expect(rankFor(rank.points - 1)).toBe(RANKS[index - 1]);
    }
  });
});
