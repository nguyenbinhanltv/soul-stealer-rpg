import { act, createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULTS, flags } from '../src/flags';
import { ARMS, BIOME_NAMES, BLADES, DAILY, FORMATIONS, INTENT, MYRIAD, RANKS, RECORD, WHEEL } from '../src/game/config';
import { enter, languageOf, load, ready, speak, speakers, subscribe, t } from '../src/i18n';
import en from '../src/i18n/en';
import { browserLanguage, LANGUAGES } from '../src/i18n/language';
import { type Area, tell } from '../src/i18n/phrase';
import { stretch, stretched } from '../src/i18n/pseudo';
import { useT } from '../src/i18n/useT';
import vietnamese from '../src/i18n/vi';
import { MODES } from '../src/modes';
import { Title } from '../src/ui/screens/Title';
import type { GameCommands } from '../src/ui/store';
import { craftsmen } from '../src/world/callings';
import { realms } from '../src/world/progression';
import { voice } from '../src/world/voice';
import { stage } from './world/stage';

const books: Record<'en' | 'vi', Record<string, Area>> = { en, vi: vietnamese };
const allow = (languages: boolean) => Object.assign(flags, { languages });
const page = { documentElement: { lang: 'en' } };

beforeEach(() => vi.stubGlobal('document', page));
afterEach(async () => {
  allow(true);
  await speak('en');
  Object.assign(flags, DEFAULTS);
  enter('tower');
  page.documentElement.lang = 'en';
  vi.unstubAllGlobals();
});

describe('a phrase', () => {
  it('is filled in the way its language writes numbers and dates', () => {
    const filling = { n: 12345.6, day: new Date(2026, 11, 21), who: 'Mai' };
    expect(tell('en', '{who}: {n}, {day}', filling)).toBe('Mai: 12,345.6, 21 December 2026');
    expect(tell('vi', '{who}: {n}, {day}', filling)).toBe('Mai: 12.345,6, 21 tháng 12, 2026');
  });
  it('goes by how many there are', () => {
    const marks = { one: '{n} mark', other: '{n} marks' };
    expect([0, 1, 2, 1000].map((n) => tell('en', marks, { n }))).toEqual(['0 marks', '1 mark', '2 marks', '1,000 marks']);
    expect([0, 1, 2].map((n) => tell('vi', { other: '{n} dấu ấn' }, { n }))).toEqual(['0 dấu ấn', '1 dấu ấn', '2 dấu ấn']);
  });
});

describe('the dictionaries', () => {
  it('say every line in both languages, and none of them the old names', () => {
    for (const language of LANGUAGES)
      for (const [area, lines] of Object.entries(books[language]))
        for (const [key, phrase] of Object.entries(lines))
          for (const line of typeof phrase === 'string' ? [phrase] : Object.values(phrase as object)) {
            const where = `${language} ${area}.${key}`;
            expect(line, where).toMatch(/^\S(.*\S)?$/);
            expect(line, where).not.toMatch(/ {2}|\bBegin\b|sân hồ|kiếm tu/i);
          }
    expect(Object.keys(vietnamese.glossary)).toEqual(Object.keys(en.glossary));
  });
  it('have a name for every mode', () => {
    expect(MODES.map((mode) => [en.glossary[mode], vietnamese.glossary[mode]])).toEqual([
      ['Infinite Tower', 'Tháp Vô Hạn'],
      ['Open World', 'Thế Giới Mở'],
      ['Arena', 'Võ Đài'],
    ]);
  });
  it('call things what the rules and the open world call them', () => {
    const [ours, theirs] = [vietnamese.glossary, en.glossary];
    const pairs = { moonSabre: BLADES.slash, thunderSword: BLADES.pierce, mountainBreaker: BLADES.crush, wheel: WHEEL, intent: INTENT, daily: DAILY, ...BIOME_NAMES };
    for (const [key, { name, meaning }] of Object.entries(pairs) as [keyof typeof ours, { name: string; meaning: string }][]) {
      expect(ours[key]).toBe(name);
      expect(theirs[key]).toBe(meaning);
    }
    expect([ours.myriad, ours.book]).toEqual([MYRIAD.name, RECORD.name]);
    expect([ours.sword, ours.fist, ours.seal]).toEqual([craftsmen.sword.name, craftsmen.fist.name, craftsmen.seal.name]);
    expect([ours.martialWay, ours.innerWay]).toEqual([craftsmen.fist.way, craftsmen.sword.way]);
    const steps = realms.map(([name]) => name as string);
    expect(steps).toEqual(steps.map((_, i) => ours[`martial${i + 1}` as keyof typeof ours]));
    expect(steps.map(voice('sword'))).toEqual(steps.map((_, i) => ours[`inner${i + 1}` as keyof typeof ours]));
    expect(RANKS.map(({ name }) => name)).toEqual(RANKS.map((_, i) => ours[`rank${i + 1}` as keyof typeof ours]));
    // The rules still call the second rank a swordsman, which has become the name of a class.
    expect(RANKS.map(({ meaning }) => meaning).filter((meaning, i) => meaning !== theirs[`rank${i + 1}` as keyof typeof theirs])).toEqual(['Swordsman']);
    expect(FORMATIONS.peacock.meaning).toBe('Peacock');
  });
  it('tell of his arms what the rules tell', () => {
    for (const [id, { gives, meaning, takes }] of Object.entries(ARMS) as [keyof typeof ARMS, (typeof ARMS)[keyof typeof ARMS]][]) {
      expect(en.arms[`${id}Meaning`]).toBe(meaning);
      expect(en.arms[id]).toBe(gives + (takes ? `. ${takes}` : ''));
    }
  });
});

describe('the language', () => {
  it('is at first the one the browser asks for', () => {
    expect(browserLanguage(['fr-FR', 'vi-VN', 'en-US'])).toBe('vi');
    expect(browserLanguage(['EN-us', 'vi'])).toBe('en');
    expect(browserLanguage(['fr', 'vie'])).toBe('en');
    expect(browserLanguage([])).toBe('en');
  });
  it('belongs to the mode as long as nobody may choose', async () => {
    await speak('vi');
    expect(MODES.map(languageOf)).toEqual(['en', 'vi', 'vi']);
    expect(page.documentElement.lang).toBe('en');
    expect(t('common.settings')).toBe('Settings');
    enter('world');
    expect(t('common.settings')).toBe('Cài đặt');
  });
  it('holds for every mode once it is chosen, and for the page', async () => {
    allow(true);
    const heard = vi.fn();
    const stop = subscribe(heard);
    await speak('vi');
    expect(MODES.map(languageOf)).toEqual(['vi', 'vi', 'vi']);
    expect(page.documentElement.lang).toBe('vi');
    await speak('vi');
    expect(heard).toHaveBeenCalledTimes(1);
    stop();
  });
  it('is the last one that was wished for', async () => {
    allow(true);
    await Promise.all([speak('vi'), speak('en'), speak('vi')]);
    expect(languageOf('tower')).toBe('vi');
    await Promise.all([speak('en'), speak('vi')]);
    expect(languageOf('tower')).toBe('vi');
  });
  it('is fetched once', async () => {
    expect(load('vi')).toBe(load('vi'));
    await ready('arena');
  });
  it('changes on the page as it is', async () => {
    vi.unstubAllGlobals();
    allow(true);
    let drawn = 0;
    const Word = () => {
      drawn++;
      return h('p', null, useT('tower')('title.best', { wave: 7, points: 12345 }));
    };
    const there = await stage(() => h(Word));
    expect(there.text()).toBe('Best run wave 7, 12,345 points');
    await act(() => speak('vi'));
    expect(there.text()).toBe('Lượt tốt nhất: đợt 7, 12.345 điểm');
    expect(drawn).toBe(2);
    await there.leave();
  });
});

it('puts no word of the other language on the title', async () => {
  const there = await stage(() => h(Title, { game: {} as GameCommands, open: true, touch: false }));
  /** Every text and every name that is read out, without those that both languages have in common. */
  const drawn = () => {
    const told = [...there.each('BUTTON'), ...there.each('DIV'), ...there.each('DL')].map((e) => e.attributes['aria-label'] ?? '');
    return [...there.each('#text').map((e) => e.nodeValue), ...told].filter((text) => /\p{L}{2}/u.test(text));
  };
  const said = (book: Record<string, Area>) => new Set(Object.values(book).flatMap((lines) => Object.values(lines) as string[]));
  const [theirs, ours] = [said(en), said(vietnamese)];
  const english = drawn();
  expect(english).toContain('Infinite Tower');
  expect(english.filter((text) => ours.has(text) && !theirs.has(text))).toEqual(['Hồn', ...Object.values(BIOME_NAMES).map(({ name }) => name)]);
  allow(true);
  await act(() => speak('vi'));
  const vietnameseTitle = drawn();
  expect(vietnameseTitle).toContain('Tháp Vô Hạn');
  expect(vietnameseTitle.filter((text) => !ours.has(text))).toEqual(['Kiếm', 'Enter', 'Space', 'Giữ Space', 'Esc']);
  await there.leave();
});

describe('the language nobody speaks', () => {
  it('is a third longer, in brackets, and still takes what is filled in', () => {
    for (const line of ['Settings', 'Best run wave {wave}, {points} points', en.settings.staticShadowsHint]) {
      const longer = stretch(line);
      expect(longer).toMatch(/^\[.*\]$/);
      expect(longer.length).toBeGreaterThanOrEqual(Math.floor(line.replace(/\{\w+\}/g, '').length * 1.35));
      expect(longer.match(/\{\w+\}/g)).toEqual(line.match(/\{\w+\}/g));
    }
    expect(stretch('Settings')).not.toContain(' ');
  });
  it('has every line of the real one', () => {
    const book = stretched(books.vi);
    expect(Object.keys(book)).toEqual(Object.keys(vietnamese));
    expect(Object.keys(book.title)).toEqual(Object.keys(vietnamese.title));
  });
});

it('never leaves a page without words', () => {
  expect(speakers.vi('world.leave')).toBe('Về Tháp Vô Hạn');
  expect(speakers.en('world.leave')).toBe('Back to the Infinite Tower');
});
