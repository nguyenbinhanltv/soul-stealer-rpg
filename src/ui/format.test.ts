import { describe, expect, it } from 'vitest';
import { RANKS } from '../game/config';
import { clock, count, ordinal, percent, rankAt, roman, times } from './format';

describe('numbers the player reads', () => {
  it('shows time as minutes and seconds, with hours only when there are any', () => {
    expect([0, 9.99, 61, 3599, 4112].map(clock)).toEqual(['0:00', '0:09', '1:01', '59:59', '1:08:32']);
  });

  it('counts tiers in roman numerals, then in digits', () => {
    expect([1, 4, 5, 10, 11].map(roman)).toEqual(['I', 'IV', 'V', 'X', '11']);
  });

  it('groups large numbers and rounds shares', () => {
    expect(count(1284200)).toBe('1,284,200');
    expect([-0.2, 0.336, 1.4].map(percent)).toEqual(['0%', '34%', '100%']);
    expect([1, 1.836, 12.34].map(times)).toEqual(['×1.00', '×1.84', '×12.3']);
  });

  it('puts places in order', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 102, 111, 1003].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '102nd', '111th', '1,003rd']);
  });
});

describe('ranks', () => {
  it('carry their names, and numbers once those have run out', () => {
    expect(RANKS.map((_, index) => rankAt(index).name)).toEqual(RANKS.map(({ name }) => name));
    expect([6, 7, 20].map((index) => rankAt(index).name)).toEqual(['Hồn Chủ II', 'Hồn Chủ III', 'Hồn Chủ 16']);
    expect(rankAt(20).meaning).toBe('Soul Sovereign');
  });
});
