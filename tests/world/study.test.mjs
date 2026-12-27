import { it, expect } from 'vitest';
import { sheet, summarize } from '../../scripts/verify/world-study.mjs';
const group = () => {
  const rows = sheet();
  for (const r of rows) {
    Object.assign(r, { consent: true, device: 'ios', orientation: 'manual', group: 'new', style: 'solo' });
    Object.assign(r.day1, {
      returned: true,
      rank: 2,
      phase: 1,
      next: 'quest',
      nextSec: r.slot > 10 ? 31 : 30,
      activeMin: 10,
      autoMin: 2,
      ready: 1,
      passed: 0,
      chapter: 1,
      forge: 0,
      memory: 0,
      blocks: 1,
    });
  }
  return rows;
};
it('keeps long-term absence separate from missing observation and reports opt-in only', () => {
  const rows = group();
  expect(summarize(sheet()).total.day1.percent).toBeNull();
  expect(summarize(rows).total.day1.meetsTenOfTwelve).toBe(true);
  rows[3].day1.next = 'lost';
  rows[4].day180.returned = true;
  expect(() => summarize(rows)).toThrow(/day180/);
  rows[4].day180.returned = false;
  const report = summarize(rows);
  expect(report.total.day1.meetsTenOfTwelve).toBe(false);
  expect(report.total.day180).toMatchObject({ original: 12, returned: 0, missing: 11, percent: null });
  expect(report.byDevice.ios.day1.medians.autoMin).toBe(2);
  rows[0].consent = false;
  expect(() => summarize(rows)).toThrow(/đồng ý/);
  rows[0] = { ...sheet()[0], consent: false };
  expect(summarize(rows).consented).toBe(11);
  rows[2].day30.email = 'private';
  expect(() => summarize(rows)).toThrow(/^Ô 3 · Kiểm tra day30$/);
});
it('does not mix unmatched progress or automatic hunting into active route review', () => {
  const rows = group();
  const trip = { rank: 4, phase: 2, levelPlus: 4, minutes: 20, mode: 'solo', xp: 200, ash: 30, waitSec: 8 };
  for (const r of rows) {
    r.A = trip;
    r.B = { ...trip, xp: 221 };
  }
  rows[0].B.rank = 5;
  rows[2].B.mode = 'auto';
  const s = summarize(rows);
  expect(s.unmatched).toBe(1);
  expect(s.incomes.find((r) => r.count === 1).rates.xp.review).toBeNull();
  expect(s.incomes.find((r) => r.count === 10).rates.xp.review).toBe(true);
});
