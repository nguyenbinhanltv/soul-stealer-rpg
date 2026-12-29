import { existsSync, globSync, readFileSync, statSync } from 'node:fs';
import { posix } from 'node:path';
import { expect, it } from 'vitest';

const workflow = (name: string) => readFileSync('.github/workflows/' + name, 'utf8');
const slashes = (file: string) => file.replaceAll('\\', '/');
const checks = globSync('scripts/ue5/native/*.check.mjs').map(slashes);
/** Those that start a program native.py has compiled. */
const compiled = checks.filter((file) => readFileSync(file, 'utf8').includes('HK_NATIVE_DIR'));

/** What a player reads in the sandbox. The compiled programs say nothing, so none of it is held against them, and a text
 * that changes does not have to compile them on three systems. */
const words = 'src/i18n/';
/** These files and every one they import. */
function reach(from: string[]): Set<string> {
  const seen = new Set<string>();
  for (const next = [...from]; next.length; ) {
    const file = next.pop()!;
    if (seen.has(file) || file.startsWith(words)) continue;
    seen.add(file);
    if (!/\.(ts|mjs)$/.test(file)) continue;
    const code = readFileSync(file, 'utf8').replace(/^import type .*$/gm, '');
    for (const [, id] of code.matchAll(/(?:from |import |import\()'(\.[^'?]+)/g)) {
      const base = posix.join(posix.dirname(file), id!);
      const found = [base, base + '.ts', base + '/index.ts'].find((path) => existsSync(path) && statSync(path).isFile());
      if (!found) throw Error(file + ' imports ' + id + ', which is not there');
      next.push(found);
    }
  }
  return seen;
}

it('compiles the desktop build again when anything changes that it is held against', () => {
  const paths = workflow('ue5-native.yml').match(/paths:\s+((?:- '.+'\s+)+)/)![1]!;
  const patterns = [...paths.matchAll(/- '(.+)'/g)].map(([, pattern]) => pattern!);
  // A file that moved away leaves its line behind, and whoever edits it at the new place gets no check.
  expect(patterns.filter((pattern) => !globSync(pattern).length)).toEqual([]);
  const files = [...reach(compiled)];
  expect(files.length).toBeGreaterThan(150);
  expect(files.filter((file) => !patterns.some((pattern) => posix.matchesGlob(file, pattern)))).toEqual([]);
}, 20000);

it('runs with every change those checks of the desktop build that need no compiler', () => {
  const line = workflow('image.yml').match(/scripts\/ue5\/native\/vitest\.config\.mjs (.+)/)![1]!;
  const named = line.trim().split(' ').map((name) => 'scripts/ue5/native/' + name + '.mjs');
  expect(named.sort()).toEqual(checks.filter((file) => !compiled.includes(file)).sort());
});
