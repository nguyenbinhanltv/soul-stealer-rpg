import { beforeAll, expect, it } from 'vitest';
import { load, speakers } from '../src/i18n';
import { LANGUAGES } from '../src/i18n/language';
import { moved, settling } from '../src/ui/accountText';

beforeAll(() => Promise.all(LANGUAGES.map(load)));
const at = +new Date(2026, 11, 29, 6, 5),
  until = +new Date(2027, 0, 1, 6, 5),
  ref = 'eebbf6ff';
const back = { vi: /Hãy đăng nhập lại/, en: /Sign in again/ },
  before = { vi: /đăng nhập như trước/, en: /sign in as before/ },
  code = { vi: /nhập một mã khác/, en: /enter another code/ };

it.each(LANGUAGES)('tells whoever lost an account only what they can do themselves, in %s', (language) => {
  const said = (way: 'back' | 'former' | 'code' | 'operator', number?: string) =>
    moved(speakers[language], 'Google', { at, until, way, ref: number });
  const says = (text: string) => [back, before, code].map((words) => words[language].test(text));
  expect(says(said('back'))).toEqual([true, false, false]);
  expect(says(said('former'))).toEqual([false, true, true]);
  expect(says(said('code', ref))).toEqual([false, false, true]);
  expect(says(said('operator', ref))).toEqual([false, false, false]);
  for (const way of ['code', 'operator'] as const) expect(said(way, ref)).toContain('EEBBF6FF');
  for (const way of ['back', 'former', 'code', 'operator'] as const) expect(said(way, ref)).not.toMatch(/undefined|[{}]/);
  expect(said('operator', ref)).toContain({ vi: '06:05 ngày 1 tháng 1, 2027', en: '06:05 on 1 January 2027' }[language]);
});
it.each(LANGUAGES)('names who could still have it back, in %s', (language) => {
  const said = (held: object) => settling(speakers[language], 'Google', { codes: 0, until, ...held });
  const other = { vi: 'mã khôi phục khác', en: 'another recovery code' }[language];
  expect(said({ former: true })).toContain('Google');
  expect(said({ former: true })).not.toContain(other);
  expect(said({ former: true, codes: 7 })).toMatch(new RegExp('Google.+' + other));
  expect(said({ codes: 7 })).toContain(other);
  expect(said({ codes: 7 })).not.toContain('Google');
  expect(said({})).not.toContain(other);
});
