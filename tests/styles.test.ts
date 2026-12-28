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
  'styles/settings.css': [7, 0, 0],
  'styles/small.css': [0, 42, 10],
  'styles/touch.css': [0, 0, 1],
  // The names on the map, in the units of the map.
  'styles/world.css': [0, 1, 0],
  'ui/hud/Hud.tsx': [5, 1, 0],
  'ui/hud/Inspector.tsx': [1, 0, 0],
  // A picture he keeps is painted on a canvas, which reads no token.
  'ui/picture.ts': [5, 0, 0],
};

/** The names of CSS. `transparent`, `currentColor` and `inherit` are none: they take the colour that is already there. */
const NAMES =
  'aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood cadetblue chartreuse ' +
  'chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgr[ae]y darkgreen darkkhaki darkmagenta ' +
  'darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategr[ae]y darkturquoise darkviolet deeppink ' +
  'deepskyblue dimgr[ae]y dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gr[ae]y green ' +
  'greenyellow honeydew hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan ' +
  'lightgoldenrodyellow lightgr[ae]y lightgreen lightpink lightsalmon lightseagreen lightskyblue lightslategr[ae]y lightsteelblue ' +
  'lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue ' +
  'mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab ' +
  'orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple ' +
  'rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue slategr[ae]y snow ' +
  'springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen';
/** A name counts where a colour is set, and only there: some are words that he reads. */
const PAINTED = String.raw`(?<=(?<!data-)(?:color|background|border|outline|fill|stroke|shadow|decoration)[\w-]*['"]?\s*[:=]\s*\{?[^;{}<>]*)`;
const COLOUR = new RegExp(
  [
    String.raw`#[\da-f]{3,8}\b`,
    String.raw`\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\((?=[\d.])`,
    String.raw`(?<=[\s:,('"])(?:white|black)(?=[\s;,)'"])`,
    String.raw`${PAINTED}(?<![\w-])(?:${NAMES.replaceAll(' ', '|')})(?![\w-]|\s*:)`,
  ].join('|'),
  'gi',
);
/** What comes before the line height in a `font`, a number that React takes for pixels, or one of the sizes with a name. */
const SIZE = new RegExp(
  String.raw`(?:font-size|fontSize|font)['"]?\s*[:=]\s*(?:` +
    [
      String.raw`[^;/}]*?\d(?:px|pt|r?em|v\w+|cq\w+)\b`,
      String.raw`(?<=fontSize['"]?\s*[:=]\s*)[^;,/}]*?(?<![\w.-])[\d.]+(?![\w.%\]])`,
      String.raw`['"]?(?:x{0,3}-?(?:small|large)|medium|smaller|larger)\b`,
    ].join('|') +
    ')',
  'g',
);
const SCREEN = /@media[^{]*(?:width|height)[^{]*/g;

const byHand = (path: string) => {
  const text = read(path);
  // A size in `em` follows the words around it, so it is not one of its own.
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
  for (const text of [
    'color: #fff;',
    'color: rgb(1 2 3 / 0.5);',
    'fill: white;',
    "stroke: 'black'",
    'background: hsl(20 10% 5%);',
    'color: red;',
    'border: 1px solid gray',
    'box-shadow: 0 0 4px\n    gold;',
    '<path fill="tomato" />',
    "style={{ color: 'tomato' }}",
    "style={{ borderColor: low ? 'orangered' : undefined }}",
  ])
    expect(count(COLOUR, text), text).toBe(1);
  for (const text of [
    'white-space: nowrap;',
    'color: rgb(var(--ink));',
    'fill="url(#ink)"',
    'color: var(--text);',
    'border: 1px solid transparent;',
    'fill="currentColor" /> Gold and silver',
    '.settings__sample[data-color=\'yellow\'] {',
  ])
    expect(count(COLOUR, text), text).toBe(0);
  for (const text of [
    'font-size: 13px;',
    'font: 500 12px/1.2 var(--body);',
    'font-size: clamp(1rem, 3vw, 38px);',
    'font-size: large;',
    'style={{ fontSize: 13 }}',
    'style={{ fontSize: large ? 15 : 13, top: 4 }}',
    "style={{ fontSize: '13px' }}",
    '<text fontSize="13">',
    '<text fontSize={13}>',
    "pen.font = '500 13px serif'",
  ])
    expect(count(SIZE, text), text).toBe(1);
  for (const text of [
    'font-size: var(--type-2);',
    'font: 500 var(--type-3)/21px var(--body);',
    'font: inherit;',
    "style={{ fontSize: 'var(--type-2)', top: 4 }}",
    '<text fontSize={size}>',
  ])
    expect(count(SIZE, text), text).toBe(0);
});

it('knows eight type sizes and five screens', () => {
  const [desk] = read('styles/base.css').split('@media');
  expect(desk.match(/--type-\d+:/g)).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map((n) => `--type-${n}:`));
  expect(read('styles/screens.css').match(/@custom-media --[\w-]+/g)).toHaveLength(5);
});

it('takes neither a tablet, nor half a computer screen, nor the strip above a keyboard for a phone', () => {
  const screens = [...read('styles/screens.css').matchAll(/@custom-media (--[\w-]+) ([^;]+);/g)];
  const at = (width: number, height: number) => {
    const holds = (condition: string) => {
      const [, limit, side, px] = condition.match(/^\((min|max)-(width|height): (\d+)px\)$/) ?? [];
      if (!limit) return condition === `(orientation: ${width > height ? 'landscape' : 'portrait'})`;
      const size = side === 'width' ? width : height;
      return limit === 'min' ? size >= +px : size <= +px;
    };
    return screens.filter(([, , size]) => size.split(', ').some((one) => one.split(' and ').every(holds))).map(([, name]) => name);
  };
  expect(at(390, 844)).toEqual(['--small', '--upright', '--upright-tight']);
  expect(at(430, 932)).toEqual(['--small', '--upright']);
  expect(at(844, 390)).toEqual(['--small', '--side']);
  expect(at(568, 320)).toEqual(['--small', '--side', '--side-tight']);
  expect(at(768, 1024)).toEqual(['--small']);
  expect(at(360, 300)).toEqual(['--small', '--side-tight']);
  for (const [width, height] of [[1024, 768], [960, 1070], [1280, 720]]) expect(at(width, height), `${width}`).toEqual([]);
});

it('sets no type in a size that a file has named for itself', () => {
  const known = new Set([...TOKENS.map(read).join('\n').matchAll(/(--[\w-]+):/g)].map(([, token]) => token));
  for (const path of [...sheets, ...parts])
    for (const [text] of read(path).matchAll(/(?:font-size|fontSize|font)['"]?\s*[:=]\s*[^;}]*/g))
      for (const [, token] of text.matchAll(/var\((--[\w-]+)/g)) expect(known, `${path}: ${text}`).toContain(token);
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
