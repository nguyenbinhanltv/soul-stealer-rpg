import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { BOUNDS, kinds, wandered } from '../../scripts/verify/look.mjs';

const book = JSON.parse(readFileSync(new URL('../../scripts/verify/map-look.json', import.meta.url), 'utf8'));
const times = (share, which = () => true) =>
  Object.fromEntries(Object.entries(book).map(([kind, look]) => [kind, which(kind) ? Object.fromEntries(Object.entries(look).map(([k, v]) => [k, v * share])) : look]));

it('has approved numbers for every kind of scene in the three modes', () => {
  const seasons = ['spring', 'summer', 'autumn', 'winter'];
  expect(Object.keys(book).sort()).toEqual(['arena', ...seasons.flatMap((season) => ['ow-' + season, 'tower-' + season])].sort());
  for (const look of Object.values(book)) expect(Object.keys(look).sort()).toEqual(Object.keys(BOUNDS).sort());
});

it('lets the look be, and finds one large change as well as many small ones the same way', () => {
  expect(wandered(book, book)).toEqual([]);
  expect(wandered(book, times(1.02))).toEqual([]);
  // One scene alone, far off.
  const one = wandered(book, times(1.3, (kind) => kind === 'arena'));
  expect(one.filter((line) => line.startsWith('arena'))).toHaveLength(3);
  // Each of them within its own bounds, and all of them together not.
  const all = wandered(book, times(1.08));
  expect(all.every((line) => line.startsWith('all kinds'))).toBe(true);
  expect(all).toHaveLength(3);
  const { arena: _, ...rest } = book;
  expect(wandered(book, rest)).toEqual(['arena: no picture of it']);
});

it('takes the mean of every kind', () => {
  const look = (n) => ({ bright: n, contrast: n, edges: n });
  expect(kinds([{ name: 'arena.1', look: look(1) }, { name: 'arena.2', look: look(3) }, { name: 'ow-winter.1', look: look(5) }])).toEqual({ arena: look(2), 'ow-winter': look(5) });
});
