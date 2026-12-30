import { beforeAll, describe, expect, it } from 'vitest';
import { RANKS } from '../game/config';
import { load, speakers } from '../i18n';
import type { CallingId } from '../game/types';
import { voiced } from './voice';
import { clock, count, countIn, dayThere, ordinalIn, percent, rankAt, rankIn, roman, times, weekThere } from './format';

beforeAll(async () => void (await Promise.all([load('en'), load('vi')])));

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
    const places = [1, 2, 3, 4, 11, 12, 13, 21, 102, 111, 1003];
    expect(places.map((n) => ordinalIn(speakers.en, n))).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '102nd', '111th', '1,003rd']);
    expect(places.slice(-2).map((n) => ordinalIn(speakers.vi, n))).toEqual(['111', '1.003']);
  });

  it('writes numbers and days the way the language does', () => {
    const { en, vi } = speakers;
    expect([en, vi].map((t) => countIn(t, 1284200.4))).toEqual(['1,284,200', '1.284.200']);
    expect([en, vi].map((t) => dayThere(t, '2026-12-25'))).toEqual(['25 December 2026', '25 tháng 12, 2026']);
    // Some languages set a narrow space around the dash.
    const weeks = (monday: string) => [en, vi].map((t) => weekThere(t, monday).replace(/\s/g, ' '));
    expect(weeks('2026-12-21')).toEqual(['21 – 27 December 2026', '21 – 27 tháng 12, 2026']);
    expect(weeks('2026-12-28')).toEqual(['28 December 2026 – 3 January 2027', '28 tháng 12, 2026 – 3 tháng 1, 2027']);
  });
});

describe('ranks', () => {
  it('carry their names, and numbers once those have run out', () => {
    for (const language of ['en', 'vi'] as const) {
      const t = speakers[language];
      expect(RANKS.map((_, index) => rankAt(t, index))).toEqual(RANKS.map(({ name }) => name));
      expect([6, 7, 20].map((index) => rankAt(t, index))).toEqual(['Hồn Chủ II', 'Hồn Chủ III', 'Hồn Chủ 16']);
    }
    expect(rankIn(speakers.en, 20)).toBe('Soul Sovereign');
  });

  it('speak of what he fights with, whoever has no blade', () => {
    const ranks = (calling: CallingId) => RANKS.map((_, index) => rankAt(voiced(speakers.vi, calling), index));
    expect(ranks('sword')).toEqual(RANKS.map(({ name }) => name));
    expect(ranks('fist')).toEqual(['Lãng Khách', 'Quyền Khách', 'Quyền Hào', 'Quyền Thánh', 'Quyền Ma', 'Hồn Chủ']);
    expect(ranks('seal')).toEqual(['Lãng Khách', 'Trận Khách', 'Trận Hào', 'Trận Thánh', 'Trận Ma', 'Hồn Chủ']);
    for (const calling of ['fist', 'seal'] as const)
      expect(RANKS.map((_, index) => rankIn(voiced(speakers.en, calling), index)).join()).not.toMatch(/Blade|Sword/);
  });
});
