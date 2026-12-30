/** What the tower says during a fight: the same as the rules in English, everything in both languages, and in the other one at once. */
import { act, createElement as h, type ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULTS, flags } from '../src/flags';
import { BIOME_ORDER, BLADES, BLESSINGS, BOND, BONDS, BOSS_ARTS, BOSS_NAMES, COUNTERS, DRAGON, DUEL, ENEMIES, FORMATIONS, FOX, GIANT, GUARD, ISSEN, LAST, MYRIAD, OATHS, OMENS, RELICS, RIVAL, TAM_THUC, TRUNG_LANG } from '../src/game/config';
import { speak, speakers } from '../src/i18n';
import en from '../src/i18n/en';
import vietnamese from '../src/i18n/vi';
import { Hud } from '../src/ui/hud/Hud';
import { ofLord } from '../src/ui/lords';
import { Hints, inWords, notices, type Notice } from '../src/ui/notices';
import { hud, INITIAL_HUD, type HudState } from '../src/ui/store';
import { stage } from './world/stage';

const game: ComponentProps<typeof Hud>['game'] = new Proxy({} as ComponentProps<typeof Hud>['game'], { get: (_, key) => (key === 'input' ? game : () => {}) });
const each = <K extends string, V>(table: Record<K, V>) => Object.entries(table) as [K, V][];

describe('the words of a fight', () => {
  it('are in English what the rules say', () => {
    const { fight, foes, gifts, notices: said } = en;
    for (const [id, { meaning, first, again }] of each(BLESSINGS)) expect([gifts[id], gifts[`${id}First`], gifts[`${id}Again`]]).toEqual([meaning, first, again]);
    for (const [id, { effect }] of each(BONDS)) expect(gifts[id]).toBe(effect);
    for (const [id, { meaning, gives, takes }] of each(OATHS)) expect([gifts[id], gifts[`${id}Gives`], gifts[`${id}Takes`]]).toEqual([meaning, gives, takes]);
    for (const [id, { meaning, brief, rule, awaits }] of each(OMENS)) {
      expect([fight[id], fight[`${id}Brief`], said[id]]).toEqual([meaning, brief, rule]);
      expect(said[`${id}Awaits`]).toBe(`{season} awaits ${awaits}`);
    }
    for (const [id, { rule }] of each(FORMATIONS)) expect(said[id]).toBe(rule);
    for (const [id, { rule }] of each(COUNTERS)) expect(said[`${id}Counters`]).toBe(rule);
    for (const [id, { rule }] of each(RELICS)) expect(said[`${id}Awake`]).toBe(rule);
    for (const [id, { meaning }] of each(BLADES)) expect(said[`${id}Joins`]).toBe(`${meaning} joins the fan`);
    for (const [id, { name }] of each(ENEMIES)) expect(foes[`${id}Name`]).toBe(name);
    for (const id of ['warden', 'rival', 'dragon', 'giant', 'fox'] as const) expect(said[`${id}Serves`]).toBe(GUARD[id].meaning);
    expect([said.forms, said.crashed, said.myriad]).toEqual([TAM_THUC.rule, TRUNG_LANG.rule, MYRIAD.meaning]);
    expect([fight.duel, fight.issen, fight.last, gifts.bonds]).toEqual([DUEL.meaning, ISSEN.meaning, LAST.meaning, BOND.meaning]);
  });
  it('tell of every lord by what the rules call it', () => {
    const told = [...BIOME_ORDER.flatMap((biome) => [BOSS_NAMES[biome].epithet, BOSS_ARTS[biome].meaning]), ...[RIVAL, DRAGON, GIANT, FOX].flatMap(({ epithet, art }) => [epithet, art.meaning])];
    for (const line of told) {
      expect(ofLord(speakers.en, line)).toBe(line);
      expect(Object.values(vietnamese.foes)).toContain(ofLord(speakers.vi, line));
    }
    expect(ofLord(speakers.vi, 'Lord of a later version')).toBe('Lord of a later version');
  });
  it('say a hint once in a run', () => {
    const hints = new Hints();
    expect(inWords(speakers.en, hints.give('tolled')!.sub)).toBe('All who hear it reel, and leave one more soul');
    // Both are about the great bell.
    expect(hints.give('toll')).toBeNull();
    hints.skip('ride');
    expect(hints.give('ride')).toBeNull();
    hints.clear();
    expect(hints.give('toll')).toMatchObject({ kind: 'toll', title: 'Hồng Chung' });
  });
  it('call a wave a floor', () => {
    const both = ({ title, sub }: Notice) => [speakers.en, speakers.vi].map((t) => `${inWords(t, title)}: ${inWords(t, sub)}`);
    expect(both(notices.floor(12, 'autumn', 'blood'))).toEqual(['Floor 12: Autumn, Blood Moon', 'Tầng 12: Thu, Huyết Nguyệt']);
    expect(both(notices.floor(12, 'autumn', null, true))).toEqual(['Floor 12: Farther than ever before', 'Tầng 12: Xa hơn mọi lần trước']);
    expect(both(notices.season(10, 'autumn', 'eclipse'))).toEqual(['Floor 10 conquered: Autumn awaits in the dark of an eclipse', 'Đã vượt tầng 10: Mùa Thu đang chờ trong bóng nguyệt thực']);
    // In Vietnamese the name of a rank says already what it means.
    expect(both(notices.rank(3))).toEqual(['Kiếm Thánh: Sword Saint', 'Kiếm Thánh: Bạn đã lên bậc']);
  });
});

/** Two moments that between them show nearly everything there is on the screen. */
const FIGHT: Partial<HudState> = {
  screen: 'playing', hp: 96, maxHp: 150, mail: 12, gauge: 23, need: 36, fervor: 0.6, wheelReady: true, intent: 1, calls: true, edge: 0.4, wave: 13, wavePhase: 'fighting', remaining: 8, biome: 'autumn', omen: 'blood', laden: 3,
  rank: 3, rankPoints: 3180, rankFloor: 2550, rankNext: 6600, power: 1.18, formation: 'bell', bell: 0.4,
  blades: [{ id: 1, archetype: 'slash', tier: 5, phase: 'orbit' }, { id: 2, archetype: 'pierce', tier: 2, phase: 'flight' }], answer: 'pierce',
  gifts: [{ blessing: 'gale', level: 2, bond: null }], oath: 'frail', lords: ['warden', 'rival'], lord: 'warden', lordReady: 0.5,
  offer: [{ blessing: 'thunder', level: 1, bond: 'storm' }, { blessing: 'lotus', level: 2, bond: null }], pledge: 'hunted',
};
const LORD: Partial<HudState> = {
  ...FIGHT, wave: 15, wavePhase: 'boss', offer: null, pledge: null, omen: null, laden: 0, issen: true,
  boss: { kind: 'dragon', name: 'Giao Long', epithet: DRAGON.epithet, hp: 0.6, phase: 2, cracks: 3, open: false, art: DRAGON.art },
};
/** Proper names, which are the same in both languages, and numbers. */
const NAMES = /^[\d\s+/%.,×IVX·-]+$/;

describe('the screen of a fight', () => {
  let there: Awaited<ReturnType<typeof stage>>;
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    vi.stubGlobal('performance', { ...performance, now: () => 0 });
    Object.assign(flags, { languages: true });
  });
  afterEach(async () => {
    await there.leave();
    await speak('en');
    Object.assign(flags, DEFAULTS);
    hud.set(INITIAL_HUD);
    vi.unstubAllGlobals();
  });

  for (const [moment, state] of [['a floor', FIGHT], ['a lord', LORD]] as const)
    it(`turns to the other language in the middle of ${moment}`, async () => {
      Object.assign(flags, { hub: false });
      hud.set({ ...INITIAL_HUD, ...state });
      there = await stage(() => h(Hud, { game, active: true, touch: false }));
      const seen = () => there.each('#text').map(({ nodeValue }) => nodeValue.trim()).filter((text) => text && !NAMES.test(text));
      await act(async () => hud.set({ banner: { id: 1, ...notices.floor(13, 'autumn', 'blood') } }));
      const before = seen();
      expect(before).toContain(moment === 'a lord' ? 'Defeat the dragon' : 'Choose a blessing');
      expect(before).toContain('Floor 13');
      const [first] = there.each('LI');
      await act(() => speak('vi'));
      const after = seen();
      expect(after).toContain('Tầng 13');
      expect(after).toContain('Thu, Huyết Nguyệt');
      // Nothing has been put up again, and nothing has been left behind in English. Only the rank needs no second line.
      expect(there.each('LI')[0]).toBe(first);
      expect(after).toHaveLength(before.length - 1);
      const [english, ours] = [en, vietnamese].map((book) => new Set(Object.values(book).flatMap((lines) => Object.values(lines) as string[])));
      expect(after.filter((text) => english.has(text) && !ours.has(text))).toEqual([]);
      expect(after.filter((text) => /\b(the|of|your|and|to|left|floor)\b/i.test(text))).toEqual([]);
    });

  for (const touch of [false, true])
    it(`does so in the layout that every mode shares as well, ${touch ? 'under two thumbs' : 'on a desk'}`, async () => {
      Object.assign(flags, { hub: true });
      hud.set({ ...INITIAL_HUD, ...LORD, omen: 'eclipse' });
      there = await stage(() => h(Hud, { game, active: true, touch }));
      await act(async () => hud.set({ banner: { id: 1, ...notices.rank(3) } }));
      const seen = () => there.each('#text').map(({ nodeValue }) => nodeValue.trim()).filter((text) => text && !NAMES.test(text));
      const before = seen();
      for (const text of ['Raging Billows', 'Giao Long', 'Sword Saint', 'lord', 'Auto attack', 'Nguyệt Thực']) expect(before.join('|')).toContain(text);
      const nodes = there.each('BUTTON');
      await act(() => speak('vi'));
      const after = seen();
      for (const text of ['Giao Long', 'Bạn đã lên bậc', 'trùm', 'Tự đánh', 'Nguyệt Thực']) expect(after.join('|')).toContain(text);
      expect(there.each('BUTTON')).toEqual(nodes);
      const [english, ours] = [en, vietnamese].map((book) => new Set(Object.values(book).flatMap((lines) => Object.values(lines) as string[])));
      expect(after.filter((text) => english.has(text) && !ours.has(text))).toEqual([]);
      expect(after.filter((text) => /\b(the|of|your|and|to|left|floor)\b/i.test(text))).toEqual([]);
    });
});
