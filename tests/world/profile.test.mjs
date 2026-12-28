import { expect, it } from 'vitest';
import { battleBudget } from '../../scripts/verify/world-budget.mjs';

it.each([
  ['medium', 1, 84, 20],
  ['medium', 4, 96, 20],
  ['medium', 20, 160, 20],
  ['medium', 30, 200, 20],
  ['low', 1, 55, 33.3],
  ['low', 4, 62, 33.3],
  ['low', 20, 102, 33.3],
  ['low', 30, 127, 33.3],
])('enforces the %s draw budget for %i participants even on short profiles', (level, participants, limit, ms) => {
  const check = (draws95, frame95, seconds = 30) => battleBudget(level, participants, draws95, frame95, seconds);
  expect(check(limit, ms)).toMatchObject({
    budget: ms, drawBudget: limit, withinDrawBudget: true, withinBudget: true, failed: false,
  });
  expect(check(limit + 1, ms - 1)).toMatchObject({ withinDrawBudget: false, withinBudget: false, failed: true });
  expect(check(limit, ms + 0.1, 299)).toMatchObject({ withinDrawBudget: true, withinBudget: false, failed: false });
  expect(check(limit, ms + 0.1, 300)).toMatchObject({ withinDrawBudget: true, withinBudget: false, failed: true });
});
