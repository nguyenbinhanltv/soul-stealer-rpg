import { expect, it, vi } from 'vitest';
import { graphics } from '../../scripts/verify/memory.mjs';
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

it('warns of too much graphics memory, and lets the profile pass', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {}),
    held = (mb) => ({ textures: mb * 2 ** 20, targets: 0, geometry: 0, total: mb * 2 ** 20, pixels: 1280 * 720 });
  expect(graphics('medium', held(280))).toMatchObject({ total: 280, budget: 280, over: false });
  expect(warn).not.toHaveBeenCalled();
  expect(graphics('medium', held(300))).toMatchObject({ textures: 300, total: 300, over: true });
  expect(warn).toHaveBeenCalledWith('GPU memory at medium quality: 300 MB, 20 over budget');
  warn.mockRestore();
});
