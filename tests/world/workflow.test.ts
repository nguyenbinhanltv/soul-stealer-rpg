import { globSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('names only files that exist among those that start the checks of the open world', () => {
  const paths = readFileSync('.github/workflows/world.yml', 'utf8').match(/paths:\s+((?:- '.+'\s+)+)/)![1]!;
  const patterns = [...paths.matchAll(/- '(.+)'/g)].map(([, pattern]) => pattern!);
  expect(patterns).toContain('src/world/**');
  // A file that moved away leaves its line behind, and whoever edits it at the new place gets no check.
  expect(patterns.filter((pattern) => !globSync(pattern).length)).toEqual([]);
});
