/**
 * New text belongs in the dictionaries (`src/i18n`), in both languages. A few texts have to stay in the code: names that
 * are kept in a save or sent by the server, and what only those who build the game read. words.json keeps how many each
 * file says by itself, and no file may gain any. Where one more has to stay after all, and after moving some,
 * `WORDS=write pnpm exec vitest run tests/words.test.ts` writes the numbers down as they are, for the review to see.
 *
 * The rules in `src/game` are left out, because their text is part of what the board server holds a run against.
 */
import { globSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import baseline from './fixtures/words.json';
import { spokenIn } from './spoken';

const HOME = new URL('./fixtures/words.json', import.meta.url);
const allowed: Record<string, number> = baseline;
const texts = (source: string, file = 'a.tsx') => spokenIn(file, source).map(({ text }) => text);

describe('text in the code', () => {
  it('finds what is laid out on the page or read out', () => {
    expect(texts('const a = <p className="menu word" title="Slow finish">Wave {n} <b>of ten</b></p>')).toEqual(['Slow finish', 'Wave', 'of ten']);
    expect(texts("const a = <p aria-label={on ? 'on' : 'off'}>{left === 1 ? 'one more' : `${left} more marks`}</p>")).toEqual(['on', 'off', 'one more', '… more marks']);
    expect(texts("const a = <Confirm cancel=\"Giữ lại\">{open && 'soft light'}</Confirm>")).toEqual(['Giữ lại', 'soft light']);
  });
  it('finds sentences and names that are only shown later', () => {
    expect(texts("const NAMES = { up: 'Forward', down: 'sang trái đi' }; say('Reload the page. ' + `Wave ${n}`)", 'a.ts')).toEqual(['Forward', 'sang trái đi', 'Reload the page.', 'Wave …']);
    const later = `
      const left = (n) => \`\${n} waves left\`;
      const note = open ? 'three more marks' : 'no marks yet';
      const kept = { note: 'saved for later' };`;
    expect(texts(later, 'a.ts')).toEqual(['… waves left', 'three more marks', 'no marks yet', 'saved for later']);
    expect(texts('const a = <Row name="Lưu lại" value="Xong rồi" />')).toEqual(['Lưu lại', 'Xong rồi']);
  });
  it('leaves keys, classes and code alone', () => {
    const code = `
      import { Fight } from 'Some module';
      type Kind = 'Slow finish' | 'Kiếm';
      if (tab === 'Vật liệu' || code === 'Escape') hold('ArrowUp', 'slash', 'button button--primary');
      switch (kind) { case 'Kiếm phổ': break; }
      throw new Error('No such thing');
      console.warn('Some warning');
      const shader = /* glsl */ \`
        float a = 1.0; // The first of them.
      \`;
      document.querySelector('.hud .vitals')?.setAttribute('Data', 'Some value');
      context.font = \`600 \${size}px "Be Vietnam Pro", serif\`;
      const wide = matchMedia('(orientation: portrait)').matches || query('(pointer: coarse)');
      const look = open ? 'button button--primary' : \`translate(\${x}px, 0) scale(\${size})\`;
      const colour = \`rgb(\${red} 0 0 / 50%)\`;`;
    expect(texts(code, 'a.ts')).toEqual([]);
    expect(texts("const a = <p className={open ? 'Open wide' : 'shut'} data-kind=\"Some kind\" onClick={() => t('common.back')}><Key>Esc</Key>{t('common.back')} {names['some kind']}</p>")).toEqual([]);
  });
});

it('is not written into the code any more than it was', () => {
  const now: Record<string, number> = {};
  const gained: string[] = [];
  for (const path of globSync('src/{ui,engine,render,net,audio,world}/**/*.{ts,tsx}').sort()) {
    const file = path.replaceAll('\\', '/');
    if (file.endsWith('.test.ts')) continue;
    const source = readFileSync(path, 'utf8');
    const found = spokenIn(file, source);
    if (found.length > 0) now[file] = found.length;
    if (found.length <= (allowed[file] ?? 0)) continue;
    const lines = found.map(({ at, text }) => `  ${source.slice(0, at).split('\n').length}: ${text}`);
    gained.push(`${file} says ${found.length} texts by itself and may say ${allowed[file] ?? 0}:\n${lines.join('\n')}`);
  }
  if (process.env.WORDS === 'write') return writeFileSync(HOME, JSON.stringify(now, null, 2) + '\n');
  expect(gained, `Put the new text into src/i18n/en and src/i18n/vi.\n${gained.join('\n')}\n`).toEqual([]);
}, 30_000);
