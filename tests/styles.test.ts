import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { DRAWINGS } from '../src/ui/parts/icons';

const SRC = new URL('../src/', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, SRC), 'utf8').replace(/\/\*[^]*?\*\/|^\s*\/\/.*$/gm, '');
const sheets = readdirSync(new URL('styles', SRC)).map((name) => `styles/${name}`);
const parts = readdirSync(new URL('ui', SRC), { recursive: true, encoding: 'utf8' })
  .map((name) => `ui/${name.replaceAll('\\', '/')}`)
  .filter((name) => /\.tsx?$/.test(name));

/** Only these say what a colour, a type size or a screen is. Everything else asks them by name. */
const TOKENS = ['styles/base.css', 'styles/hub.css', 'styles/screens.css'];

/**
 * What is still written by hand: colours, type sizes and screen sizes, in this order. A file that is not named has none.
 * These numbers may only fall. Whoever takes one away lowers it here.
 */
const LEFT: Record<string, [colours: number, sizes: number, screens: number]> = {
  'styles/banners.css': [0, 5, 0],
  'styles/duel.css': [0, 8, 3],
  'styles/entrance.css': [0, 2, 0],
  'styles/hud.css': [0, 17, 2],
  'styles/ladder.css': [0, 23, 4],
  'styles/menus.css': [0, 22, 5],
  'styles/offer.css': [0, 20, 2],
  'styles/picture.css': [0, 2, 1],
  'styles/record.css': [0, 32, 5],
  // The two colours of a warning stand in full on the page where he picks one (tests/settings.test.ts).
  'styles/settings.css': [7, 9, 3],
  'styles/small.css': [0, 41, 9],
  'styles/touch.css': [0, 1, 1],
  // The names on the map, in the units of the map.
  'styles/world.css': [0, 1, 0],
  'ui/hud/Hud.tsx': [5, 1, 0],
  'ui/hud/Inspector.tsx': [1, 0, 0],
  // A picture he keeps is painted on a canvas, which reads no token.
  'ui/picture.ts': [5, 0, 0],
};

const COLOUR = /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\((?=[\d.])|(?<=[\s:,('"])(?:white|black)(?=[\s;,)'"])/gi;
/** What comes before the line height in a `font`. A size in `em` follows the words around it, so it is not one of its own. */
const SIZE = /(?:font-size|fontSize|font):\s*['"`]?[^;/}]*?\d(?:px|pt|r?em|v\w+|cq\w+)\b/g;
const SCREEN = /@media[^{]*(?:width|height)[^{]*/g;

const byHand = (path: string) => {
  const text = read(path);
  const sizes = (text.match(SIZE) ?? []).filter((size) => !/^[^:]*:\s*[\d.]+em$/.test(size));
  return [text.match(COLOUR)?.length ?? 0, sizes.length, text.match(SCREEN)?.length ?? 0];
};

it('writes no new colour, type size or screen size by hand', () => {
  const now = Object.fromEntries(
    [...sheets, ...parts]
      .filter((path) => !TOKENS.includes(path))
      .map((path) => [path, byHand(path)] as const)
      .filter(([, counts]) => counts.some(Boolean)),
  );
  expect(now).toEqual(LEFT);
});

it('sees a colour or a size however it is written', () => {
  const count = (pattern: RegExp, text: string) => text.match(pattern)?.length ?? 0;
  for (const text of ['color: #fff;', 'color: rgb(1 2 3 / 0.5);', 'fill: white;', "stroke: 'black'", 'background: hsl(20 10% 5%);'])
    expect(count(COLOUR, text), text).toBe(1);
  for (const text of ['white-space: nowrap;', 'color: rgb(var(--ink));', 'fill="url(#ink)"', 'color: var(--text);'])
    expect(count(COLOUR, text), text).toBe(0);
  for (const text of ['font-size: 13px;', 'font: 500 12px/1.2 var(--body);', 'font-size: clamp(1rem, 3vw, 38px);'])
    expect(count(SIZE, text), text).toBe(1);
  for (const text of ['font-size: var(--type-2);', 'font: 500 var(--type-3)/21px var(--body);', 'font: inherit;'])
    expect(count(SIZE, text), text).toBe(0);
});

it('knows eight type sizes and five screens', () => {
  const [desk] = read('styles/base.css').split('@media');
  expect(desk.match(/--type-\d+:/g)).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map((n) => `--type-${n}:`));
  expect(read('styles/screens.css').match(/@custom-media --[\w-]+/g)).toHaveLength(5);
});

it('reads no token that nobody has declared', () => {
  const all = [...sheets, ...parts].map(read).join('\n');
  const declared = new Set([...all.matchAll(/(--[\w-]+)['"]?\s*[:,]|@custom-media (--[\w-]+)/g)].map(([, token, screen]) => token ?? screen));
  const asked = new Set([...all.matchAll(/(?:var|@media[^{]*)\((--[\w-]+)/g)].map(([, token]) => token));
  expect([...asked].filter((token) => !declared.has(token))).toEqual([]);
});

it('mixes every channel token into a colour, in the styles and in the drawings', () => {
  const channels = [...read('styles/base.css').matchAll(/(--[\w-]+): \d+ \d+ \d+;/g)].map(([, token]) => token);
  expect(channels).toContain('--soul');
  const bare = new RegExp(`(?<!rgb\\()var\\((?:${channels.join('|')})\\)`, 'g');
  for (const path of [...sheets, ...parts]) expect(read(path).match(bare), path).toBeNull();
});

it('draws every icon on one grid of 24', () => {
  for (const [name, { path, brushed = '' }] of Object.entries(DRAWINGS)) {
    expect(path + brushed, name).toMatch(/^[MLHVCQAZ\d. ]+$/);
    for (const at of (path + ' ' + brushed).match(/[\d.]+/g)!.map(Number)) expect(at, name).toBeLessThanOrEqual(24);
  }
});
