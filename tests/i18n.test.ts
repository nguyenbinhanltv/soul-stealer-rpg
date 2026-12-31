import { act, createElement as h } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULTS, flags } from '../src/flags';
import { ARMS, BIOME_NAMES, BLADES, BLESSINGS, BONDS, DAILY, FORMATIONS, INTENT, MYRIAD, RANKS, RECORD, WHEEL } from '../src/game/config';
import { enter, languageOf, load, ready, speak, subscribe, t } from '../src/i18n';
import fetchedEnglish, { underHub } from '../src/i18n/en';
import hubLines from '../src/i18n/en/hubLines';
import englishCarried from '../src/i18n/en/carried';
import englishOpenWorld from '../src/i18n/en/openWorld';
import { browserLanguage, LANGUAGES } from '../src/i18n/language';
import { type Area, tell } from '../src/i18n/phrase';
import { stretch, stretched } from '../src/i18n/pseudo';
import { useT } from '../src/i18n/useT';
import fetchedVietnamese from '../src/i18n/vi';
import vietnameseCarried from '../src/i18n/vi/carried';
import vietnameseOpenWorld from '../src/i18n/vi/openWorld';
import { MODES } from '../src/modes';
import { Title } from '../src/ui/screens/Title';
import { hud, INITIAL_HUD, type GameCommands } from '../src/ui/store';
import { craftsmen } from '../src/world/callings';
import { realms } from '../src/world/progression';
import { voice } from '../src/world/voice';
import { foreign, strange } from './names';
import { stage } from './world/stage';

const en = { ...fetchedEnglish, ...englishOpenWorld, carried: englishCarried };
const vietnamese = { ...fetchedVietnamese, ...vietnameseOpenWorld, carried: vietnameseCarried };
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
            expect(line, where).not.toMatch(/ {2}|\bBegin\b|sân hồ|kiếm tu|\bwaves?\b|đợt|auto-slash|tự chém/i);
          }
    expect(Object.keys(vietnamese.glossary)).toEqual(Object.keys(en.glossary));
  });
  it('leave nothing but names of the other language on a page', () => {
    const left = (['en', 'vi'] as const).flatMap((language) =>
      Object.entries(books[language]).flatMap(([area, lines]) =>
        Object.entries(lines).flatMap(([key, phrase]) =>
          (typeof phrase === 'string' ? [phrase] : Object.values(phrase as object)).flatMap((line: string) =>
            (language === 'en' ? foreign(line) : strange(line.replace(/\{\w+\}/g, ' '))).map((word) => `${language} ${area}.${key}: ${word}`),
          ),
        ),
      ),
    );
    expect(left).toEqual([]);
  });
  it('have a name for every mode', () => {
    expect(MODES.map((mode) => [en.glossary[mode], vietnamese.glossary[mode]])).toEqual([
      ['Infinite Tower', 'Tháp Vô Hạn'],
      ['Open World', 'Thế Giới Mở'],
      ['Arena', 'Võ Đài'],
    ]);
    // These lines are there before the glossary is.
    for (const { glossary, carried } of [en, vietnamese]) expect(carried.stale).toContain(glossary.world);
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
    expect([ours.martialWay, ours.innerWay]).toEqual(['Võ đạo', 'Luyện khí']);
    expect([craftsmen.fist.way, craftsmen.sword.way]).toEqual(['martial', 'inner']);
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

describe('the English of the hub', () => {
  it('has every line of the other, and is the one that is spoken where the hub is open', async () => {
    for (const [area, lines] of Object.entries(fetchedEnglish)) expect(Object.keys(underHub[area as keyof typeof underHub])).toEqual(Object.keys(lines));
    vi.resetModules();
    Object.assign((await import('../src/flags')).flags, { hub: true });
    const { load, speakers } = await import('../src/i18n');
    await load('en');
    const said = speakers.en;
    expect([said('short.brute'), said('short.gale'), said('run.toggleAuto'), said('run.parry')]).toEqual(['Stone brute', 'Phong Bộ (Wind step)', 'auto attack on or off', 'parry']);
    expect(said('record.opened', { arms: 'Song Kiếm' })).toBe('From now on you may set out with Song Kiếm. Choose in the lobby.');
  });
  it('shows no word of the rules, and no title where there is a lobby', () => {
    for (const [area, lines] of Object.entries(hubLines))
      for (const [key, line] of Object.entries(lines)) {
        const where = `${area}.${key}`;
        expect(line, where).toMatch(/^\S(.*\S)?$/);
        expect(line, where).not.toMatch(/[a-z][A-Z]| {2}|\btitle\b/);
      }
    // As the rules name them, for whoever reads the names.
    for (const [id, { name, meaning }] of [...Object.entries(BLESSINGS), ...Object.entries(BONDS)]) expect(hubLines.short[id as keyof typeof hubLines.short]).toBe(`${name} (${meaning})`);
  });
});

describe('the English of the open world', () => {
  const every = Object.entries({ ...englishOpenWorld, relics: fetchedEnglish.relics }).flatMap(([area, lines]) =>
    Object.entries(lines as Area).flatMap(([key, phrase]) =>
      (typeof phrase === 'string' ? [phrase] : Object.values(phrase)).map((line): [key: string, line: string] => [area + '.' + key, line]),
    ),
  );
  const names: Record<string, string> = englishOpenWorld.things as never;
  it('has one name for a place, on the map, in a list and in the middle of a rule', () => {
    const camps = Object.keys(names).filter((key) => key.startsWith('shore-camp')).map((key) => names[key]);
    expect(camps).toHaveLength(9);
    const told = every.flatMap(([key, line]) => (line.match(/\b(Bamboo|Bell) \p{L}+ \d/giu) ?? []).map((name) => [key, name]));
    expect(told.filter(([, name]) => !camps.includes(name))).toEqual([]);
    // On a map it stands without its article and without what it means.
    const signs = Object.keys(names).filter((key) => /^sign-(shore|lake)-/.test(key));
    expect(signs.length).toBeGreaterThan(12);
    expect(signs.filter((key) => !names[key.slice(5)].toLowerCase().includes(names[key].toLowerCase()))).toEqual([]);
  });
  it('calls what is carried to the boat, and what is set afloat, a lantern and never a lamp', () => {
    const lanterns = [
      ...['plan.takeLamp', 'plan.cutLamp', 'plan.lampInGrove', 'plan.holdLamps', 'plan.gateOrLamps', 'plan.lampOnBoat', 'relics.gate'],
      ...['field.takeLamp', 'field.twoLamps', 'field.lampsMissing', 'field.boatRule', 'refusals.boatAll', 'refusals.boatNear'],
      ...['tidings.firstLamp', 'tidings.threeLamps', 'chronicle.lampsAfloat', 'chronicle.lampRule', 'chronicle.nextLampCosts'],
      ...['chronicle.confirmLamp', 'chronicle.lampTakes', 'chronicle.setAfloat', 'chronicle.takeIn', 'plan.floatLamp', 'plan.lamps'],
      ...['receipts.lampAfloat', 'receipts.lampsHidden', 'receipts.lampsShown', 'refusals.lampLit', 'refusals.lampsAll', 'refusals.noLamp'],
    ];
    const lines = every.filter(([key]) => lanterns.includes(key));
    expect(new Set(lines.map(([key]) => key)).size).toBe(lanterns.length);
    expect(lines.filter(([, line]) => !/\blanterns?\b/i.test(line) || /\blamps?\b/i.test(line))).toEqual([]);
  });
  it('closes the valves of the kiln everywhere, which is what touching them does', () => {
    const lines = every.filter(([, line]) => /\bvalves?\b/i.test(line));
    expect(lines.length).toBeGreaterThan(10);
    expect(lines.filter(([, line]) => /\b(open a|shut the|go out)\b/i.test(line))).toEqual([]);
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
    allow(false);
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
      return h('p', null, useT('tower')('title.best', { floor: 7, points: 12345 }));
    };
    const there = await stage(() => h(Word));
    expect(there.text()).toBe('Best run floor 7, 12,345 points');
    await act(() => speak('vi'));
    expect(there.text()).toBe('Lượt tốt nhất: tầng 7, 12.345 điểm');
    expect(drawn).toBe(2);
    await there.leave();
  });
});

it.each([
  ['title', false, ['Hồn', ...Object.values(BIOME_NAMES).map(({ name }) => name)], ['Kiếm', 'Enter', 'cần vượt tầng 25', 'Space', 'Giữ Space', 'Esc']],
  ['lobby', true, [], ['cần vượt tầng 25', 'Enter', 'Esc', 'Ngôn ngữ: Tiếng Việt']],
])('puts no word of the other language on the %s', async (_, hub, names, keys) => {
  Object.assign(flags, { hub, ordeal: true });
  hud.set(INITIAL_HUD);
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
  expect(english.filter((text) => ours.has(text) && !theirs.has(text))).toEqual(names);
  allow(true);
  hud.set({ settings: { ...hud.get().settings, language: 'vi' } });
  await act(() => speak('vi'));
  const vietnameseTitle = drawn();
  expect(vietnameseTitle).toContain('Tháp Vô Hạn');
  expect(vietnameseTitle.filter((text) => !ours.has(text))).toEqual(keys);
  await there.leave();
});

describe('the language nobody speaks', () => {
  it('is a third longer, in brackets, and still takes what is filled in', () => {
    for (const line of ['Settings', 'Best run floor {floor}, {points} points', en.settings.staticShadowsHint]) {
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

describe('a page whose dictionaries have not come', () => {
  /** A page that has only just been opened. */
  const fresh = async (languages: boolean) => {
    vi.resetModules();
    Object.assign((await import('../src/flags')).flags, { languages });
    return import('../src/i18n');
  };
  it('can still say what went wrong, in the language of the mode', async () => {
    const { speakers, languageOf } = await fresh(false);
    const said = (['tower', 'world'] as const).map((mode) => speakers[languageOf(mode)]);
    expect(said.map((t) => [t('carried.failed'), t('carried.reload'), t('carried.stale')])).toEqual([
      ['Something went wrong', 'Reload', 'Could not enter the Open World'],
      ['Đã có lỗi xảy ra', 'Tải lại', 'Chưa vào được Thế Giới Mở'],
    ]);
    expect(said.map((t) => t('common.settings'))).toEqual(['', '']);
  });
  it('makes do with the words of the other language', async () => {
    const { load, speakers } = await fresh(true);
    const before = speakers.vi;
    await load('en');
    expect(speakers.vi).not.toBe(before);
    expect(speakers.vi('common.settings')).toBe('Settings');
    expect(speakers.vi('title.best', { floor: 7, points: 12345 })).toBe('Best run floor 7, 12,345 points');
    expect(speakers.vi('carried.reload')).toBe('Tải lại');
  });
  it('is drawn again once they are there', async () => {
    const { load, speakers, subscribe } = await fresh(false);
    const heard = vi.fn();
    subscribe(heard);
    const before = speakers.en;
    await load('en');
    expect(heard).toHaveBeenCalledTimes(1);
    expect(speakers.en).not.toBe(before);
    expect(speakers.en('common.settings')).toBe('Settings');
    // The other one is of no use to it any more.
    const after = speakers.en;
    await load('vi');
    expect(speakers.en).toBe(after);
  });
  it('leaves what only the open world says until somebody goes there, and has it from then on in every language', async () => {
    const { languageOf, ready, speak, speakers } = await fresh(true);
    await speak('en');
    expect([speakers.en('common.settings'), speakers.en('things.reed')]).toEqual(['Settings', '']);
    await ready('world');
    expect([languageOf('world'), speakers.en('things.reed')]).toEqual(['en', en.things.reed]);
    await speak('vi');
    expect(speakers.vi('things.reed')).toBe(vietnamese.things.reed);
  });
  it('is at once in the language that is wanted, for it has no other yet', async () => {
    const { languageOf, speak } = await fresh(true);
    const words = speak('vi');
    expect([languageOf('tower'), page.documentElement.lang]).toEqual(['vi', 'vi']);
    await words;
    const others = speak('en');
    expect(languageOf('tower')).toBe('vi');
    await others;
    expect([languageOf('tower'), page.documentElement.lang]).toEqual(['en', 'en']);
  });
});
