/** What the pages of the tower share with the screens under them: the arrow keys, his own keys, and the way out of both. */
import { act, createElement as h } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Span } from '../server/protocol';
import { HANDS, type Hand } from '../src/engine/commands';
import { DEFAULTS, flags } from '../src/flags';
import { load, speak } from '../src/i18n';
import english from '../src/i18n/en';
import type { Language } from '../src/i18n/language';
import vietnamese from '../src/i18n/vi';
import { KeyList } from '../src/ui/parts/KeyList';
import { Fallen } from '../src/ui/screens/Fallen';
import { Menu } from '../src/ui/screens/Menu';
import { TowerHub } from '../src/ui/screens/TowerHub';
import { Way } from '../src/ui/hub/way';
import { blankProfile } from '../src/tower/profile';
import { hud, INITIAL_HUD, useHud, type GameCommands, type HudState } from '../src/ui/store';
import { comeByGate, isLeaving } from '../src/ui/towerGate';
import { towerBook, type TowerPage } from '../src/ui/towerPages';
import { stage } from './world/stage';

beforeAll(async () => void (await load('en')));
// The store applies partial patches. Clear the optional route between map tests.
beforeEach(() => hud.set({ ...INITIAL_HUD, workshop: null }));
afterEach(() => vi.unstubAllGlobals());

/** Nobody is signed in, and nothing here asks for a server. */
const tower = { guest: null, unasked: false, asked() {}, soon() {}, sync: async () => {} };
const game = new Proxy({}, { get: (_, name) => (name === 'tower' ? tower : () => {}) }) as GameCommands;

/** A run that has something of everything. */
const RICH: Partial<HudState> = {
  wave: 13,
  biome: 'spring',
  omen: 'storm',
  gifts: [
    { blessing: 'gale', level: 2, bond: null },
    { blessing: 'thunder', level: 1, bond: null },
  ],
  lords: ['warden', 'dragon'],
  blades: [
    { id: 1, archetype: 'slash', tier: 5, phase: 'orbit' },
    { id: 2, archetype: 'pierce', tier: 2, phase: 'orbit' },
  ],
  course: [
    { season: 'autumn', omen: null, lord: 'warden' },
    { season: 'winter', omen: null, lord: 'dragon' },
    { season: 'spring', omen: 'storm', lord: null },
  ],
  souls: { foes: { husk: 40, warden: 3, dragon: 1 }, blades: { slash: 5, pierce: 2, crush: 1 } },
  best: { wave: 14, points: 5200, time: 640 },
};

describe('the pages over a fight that stands still', () => {
  const at = (page: TowerPage): HudState['trail'] => [{ id: 1, page, top: 0 }];
  const to = (patch: Partial<HudState>) => act(async () => hud.set(patch));
  const Pages = () => h(TowerHub, { game, open: useHud((s) => s.settingsOpen), touch: false, linger: 700 });

  it('stay as they were until they are gone', async () => {
    Object.assign(flags, { hub: true });
    const page = await stage(() => h(Pages));
    await to({ screen: 'paused', settingsOpen: true, trail: at('settings') });
    const said = () => page.text(page.find('hub-page')!);
    const before = said();
    expect(before).toMatch(/^SettingsFight paused.*Season.*Resume$/);
    await to({ screen: 'playing', settingsOpen: false, trail: [] });
    expect(said()).toBe(before);
    await page.leave();
    Object.assign(flags, DEFAULTS);
  });

  it('have the pause among them, with all that could be done from there', async () => {
    const page = await stage(() => h(Pages));
    const rows = () => page.each('LI').map((row) => page.text(row));
    await to({ screen: 'paused', settingsOpen: true, trail: at('menu'), wave: 7 });
    expect(page.text()).toContain('Fight paused');
    expect(page.text(page.find('page-run'))).toMatch(/^Floor 7/);
    for (const name of ['Settings', 'Paint this moment', 'Restart', 'Sandbox', 'Back to the lobby']) expect(rows().some((row) => row.startsWith(name)), name).toBe(true);
    await to({ duel: 'dragon' });
    expect(rows().some((row) => row.startsWith('Back to the book'))).toBe(true);
    // How his saves stand to an account is there as well, once there is one.
    const saves = () => rows().find((row) => row.startsWith('Tower progress'));
    expect(saves()).toBeUndefined();
    await to({ tower: { state: 'away' } });
    expect(saves()).toContain('Nothing is lost');
    // Over the lobby there is no run to end.
    await to({ screen: 'title', duel: null });
    expect(rows().some((row) => /^(Restart|Paint|Back)/.test(row))).toBe(false);
    expect(saves()).toBeDefined();
    await to({ tower: { state: 'off' } });
    await page.leave();
  });

  it('show the way back to whoever has come by the gate at Bến Đèn, once a run is on or over', async () => {
    const asked: string[] = [];
    const heard = new Proxy({}, { get: (_, name) => (name === 'tower' ? tower : () => void asked.push(String(name))) }) as GameCommands;
    const row = (page: Awaited<ReturnType<typeof stage>>) => page.each('LI').find((li) => page.text(li).startsWith('Back to Bến Đèn'));
    const menu = () => h(TowerHub, { game: heard, open: true, touch: false, linger: 700 });
    hud.set({ screen: 'paused', settingsOpen: true, trail: at('menu'), wave: 7 });
    try {
      const usual = await stage(menu);
      expect(row(usual)).toBeUndefined();
      await usual.leave();
      comeByGate(true);
      const page = await stage(menu);
      expect(page.text(row(page)!)).toBe('Back to Bến ĐènThis run ends here. You will stand at the gate of Bến Đèn again.');
      await page.press(page.text(row(page)!));
      expect([asked, isLeaving()]).toEqual([['toTitle'], true]);
      await page.leave();
      const over = await stage(() => h(Fallen, { game: heard, open: true, touch: false }));
      await over.press('Back to Bến Đèn');
      expect(asked).toEqual(['toTitle', 'toTitle']);
      // Before a run the lobby itself offers it.
      await over.leave();
      hud.set({ screen: 'title' });
      const lobby = await stage(menu);
      expect(row(lobby)).toBeUndefined();
      await lobby.leave();
    } finally {
      comeByGate(false);
    }
  });

  it.each(['en', 'vi'] as const)('say everything in %s, wherever they lie', async (language) => {
    const inLanguage = async (to: Language) => {
      vi.stubGlobal('document', { documentElement: {} });
      await speak(to);
    };
    Object.assign(flags, { languages: true });
    await inLanguage(language);
    const all: TowerPage[] = ['character', 'arts', 'map', 'records', 'menu', 'settings', 'practice', 'saves'];
    for (const screen of ['title', 'paused', 'dead'] as const)
      for (const name of all) {
        const page = await stage(() => h(Pages));
        await to({ ...RICH, screen, settingsOpen: true, trail: at(name) });
        const tabs = page.find('page-tabs');
        for (const tab of tabs ? page.each('BUTTON').filter((one) => tabs.contains(one)).map((one) => page.text(one)) : ['']) {
          if (tab) await page.press(tab);
          const text = page.text();
          expect(text, `${screen} ${name} ${tab}`).not.toMatch(/undefined|NaN|\[object|\{\w+\}/);
          // The path of a line that nobody has written stands where the line should.
          expect(text, `${screen} ${name} ${tab}`).not.toMatch(/\b(?:pages|run|fight|hub|glossary|gifts|notices|tales)\.\w/);
        }
        await page.leave();
        vi.unstubAllGlobals();
      }
    await inLanguage('en');
    Object.assign(flags, DEFAULTS);
  });
});

describe('the book on its page', () => {
  it('opens one line at a time, and lets him begin something only in the lobby', async () => {
    const duel = vi.fn();
    const page = await stage(() => h(TowerHub, { game: { duel } as unknown as GameCommands, open: true, touch: false, linger: 0 }));
    const show = (screen: HudState['screen']) => act(async () => hud.set({ ...RICH, screen, settingsOpen: true, trail: [{ id: 1, page: 'records', top: 0 }] }));
    await show('title');
    const line = () => page.each('BUTTON').find((one) => page.text(one).startsWith('Giao Long'))!;
    await page.press(page.text(line()));
    expect(line().attributes['aria-expanded']).toBe('true');
    expect(page.find('page-told')).toBeDefined();
    await page.press('Cross swords');
    expect(duel).toHaveBeenCalledWith('dragon');
    await show('paused');
    expect(page.find('page-told')).toBeDefined();
    expect(page.button('Cross swords')).toBeUndefined();
    await page.leave();
  });
});

describe('what an entry opens to', () => {
  it('goes away without taking the page with it, however he leaves it', async () => {
    const Pages = () => h(TowerHub, { game, open: useHud((s) => s.settingsOpen), touch: false, linger: 0 });
    const page = await stage(() => h(Pages));
    const show = (patch: Partial<HudState>) => act(async () => hud.set(patch));
    const press = (name: string) => page.press(page.text(page.each('BUTTON').find((one) => page.text(one).startsWith(name))!));
    await show({ ...RICH, screen: 'title', settingsOpen: true, trail: [{ id: 1, page: 'records', top: 0 }] });
    // The same line again, another line, a blade, another tab, another group, and the fight.
    await press('Giao Long');
    await press('Giao Long');
    expect(page.find('page-told')).toBeUndefined();
    await press('Giao Long');
    await press('Thạch Đăng Vệ');
    expect(page.each('DIV').filter((one) => one.attributes.class === 'page-told')).toHaveLength(1);
    await press('V');
    await press('Runs');
    await press('Book of souls');
    await press('Giao Long');
    await show({ trail: [{ id: 2, page: 'map', top: 0 }] });
    await show({ trail: [{ id: 3, page: 'records', top: 0 }] });
    await press('Giao Long');
    await show({ screen: 'playing', settingsOpen: false, trail: [] });
    // It fades out first.
    await act(() => new Promise<void>((done) => setTimeout(done, 20)));
    expect(page.find('hub-page')).toBeUndefined();
    await page.leave();
  });
});

describe('the leaderboard on its page', () => {
  it('is fetched whenever its tab opens, whatever it showed before', async () => {
    const openLadder = vi.fn();
    const page = await stage(() => h(TowerHub, { game: { openLadder, putAway() {} } as unknown as GameCommands, open: true, touch: false, linger: 0 }));
    const show = (id: number) => act(async () => hud.set({ screen: 'title', settingsOpen: true, trail: [{ id, page: 'records', top: 0 }], ladder: { span: 'all', calling: null, state: 'ready', board: null, opened: 3 } }));
    await show(1);
    await page.press('Leaderboard');
    await page.press('Runs');
    await page.press('Leaderboard');
    await show(2);
    await page.press('Leaderboard');
    await page.press('Trial of the day');
    expect(openLadder.mock.calls).toEqual([['all'], ['all'], ['all'], ['day']]);
    await page.leave();
  });

  it('begins with the one that he has come for, once, and then again with that of all', async () => {
    // It stays the one that was shown last, whatever opens the page the next time.
    const openLadder = vi.fn((span: Span) => hud.set({ ladder: { span, calling: null, state: 'ready', board: null, opened: 3 } }));
    const page = await stage(() => h(TowerHub, { game: { openLadder, putAway() {} } as unknown as GameCommands, open: true, touch: false, linger: 0 }));
    const way = new Way<TowerPage>(towerBook);
    const go = async (step: () => void) => {
      step();
      await act(async () => hud.set({ screen: 'title', settingsOpen: way.trail.length > 0, trail: way.trail }));
      await act(() => new Promise<void>((done) => setTimeout(done, 20)));
    };
    const asked = () => openLadder.mock.calls.splice(0).flat();
    await go(() => way.open('records', 'board', 'sworn-2'));
    expect(asked()).toEqual(['sworn-2']);
    await page.press('Runs');
    await page.press('Leaderboard');
    expect(asked()).toEqual(['all']);
    await go(() => way.leave());
    await go(() => way.open('records', 'board', 'sworn-1'));
    await go(() => way.leave());
    await go(() => way.open('records', 'board', 'all'));
    expect(asked()).toEqual(['sworn-1', 'all']);
    // As he left it, and by its group.
    await go(() => way.open('records', 'board', 'sworn-3'));
    await go(() => way.leave());
    await go(() => way.again('character'));
    await go(() => way.enter('records'));
    await page.press('Leaderboard');
    expect(asked()).toEqual(['sworn-3', 'all', 'all']);
    await page.leave();
  });
});

describe('the words of the pages', () => {
  const open = async (at: TowerPage, patch: Partial<HudState>) => {
    const page = await stage(() => h(TowerHub, { game, open: true, touch: false, linger: 0 }));
    await act(async () => hud.set({ ...RICH, screen: 'paused', settingsOpen: true, trail: [{ id: 1, page: at, top: 0 }], ...patch }));
    return page;
  };
  /** The same page or screen in Vietnamese. */
  const inVietnamese = async (draw: () => Promise<Awaited<ReturnType<typeof stage>>>) => {
    Object.assign(flags, { languages: true });
    vi.stubGlobal('document', { documentElement: {} });
    await speak('vi');
    const page = await draw();
    const text = page.text();
    await page.leave();
    vi.stubGlobal('document', { documentElement: {} });
    await speak('en');
    Object.assign(flags, DEFAULTS);
    return text;
  };

  it('say what another go leads back to', async () => {
    const again = async (patch: Partial<HudState>) => {
      const page = await open('menu', patch);
      const row = page.each('LI').map((one) => page.text(one)).find((text) => /^(Restart|Repeat)/.test(text));
      await page.leave();
      hud.set(INITIAL_HUD);
      return row;
    };
    const practice = { biome: 'spring', wave: 5, blade: 'standard', safe: true } as const;
    expect(await again({})).toBe('RestartThis run ends here, and a new one begins on its first floor');
    expect(await again({ drill: 5 })).toBe('Repeat rehearsalBack to the same moment');
    expect(await again({ practice })).toBe('RestartThe same practice once more, from its beginning');
    expect(await again({ practice, rivalDelta: '+20' })).toBe('RestartThe same race once more, from its first floor');
    expect(await again({ duel: 'dragon' })).toBe('RestartThe same foe once more');
  });

  it('keeps the workshop route and its omen names in both languages after returning to floor 16', async () => {
    const floor: Partial<HudState> = {
      wave: 16,
      workshop: { start: { site: null, step: 1, seed: 321, biome: 'summer', calling: 'seal' }, site: 'paper' },
      course: [
        { site: null, season: 'summer', omen: null, lord: 'warden' },
        { site: 'drum', season: 'autumn', omen: null, lord: 'warden' },
        { site: null, season: 'winter', omen: 'blood', lord: 'dragon' },
        { site: 'paper', season: 'spring', omen: 'storm', lord: null },
      ],
    };
    const page = await open('map', floor);
    expect(page.text()).toContain('Huyết Nguyệt (Blood Moon)');
    expect(page.text()).toContain('Lôi Vũ (Thunder Rain)');
    await page.leave();
    const text = await inVietnamese(() => open('map', floor));
    for (const line of ['Xuân · Lôi Vũ', 'Đông · Huyết Nguyệt', 'Người Giữ Tiếng Cuối', 'Giao Long']) expect(text).toContain(line);
    expect(text).not.toContain('Lôi Vũ (Lôi Vũ)');
    expect(text).not.toContain('Bà Chúa Lò');
  });

  it('say in English what the names of omens and lords mean', async () => {
    const page = await open('map', { ...RICH, omen: 'eclipse', course: [...RICH.course!.slice(0, 2), { season: 'spring', omen: 'eclipse', lord: null }], souls: { ...RICH.souls!, foes: { warden: 3, dragon: 1, giant: 1 } } });
    const text = page.text();
    for (const said of ['Nguyệt Thực (Eclipse)', 'Nguyệt Thực Eclipse', 'Giao LongFlood dragon', 'Vạn Cốt (Ten thousand bones)']) expect(text).toContain(said);
    await page.leave();
    const rush = await open('map', { duel: 'toad', rush: { mode: 'classic', gate: 0, hp: 1, total: 0, splits: [] } as unknown as HudState['rush'] });
    expect(rush.text()).toContain('Giao Long (Flood dragon)');
    await rush.leave();
    const vietnamese = await inVietnamese(() => open('map', { omen: 'eclipse' }));
    expect(vietnamese).toContain('Giao Long');
    expect(vietnamese).not.toMatch(/\(|Eclipse/);
  });

  it('name the lords who serve him, and the art of each', async () => {
    const page = await open('character', {});
    expect(page.text()).toContain('Thạch Đăng Vệ Lantern wardenKhai Sơn Opens the mountain');
    await page.leave();
    expect(await inVietnamese(() => open('character', {}))).toContain('Thạch Đăng Vệ Khai Sơn Bổ đôi núi');
  });

  it('set the names of his skills like those of the blades: the name itself, and what it means beside it', async () => {
    const named = (page: Awaited<ReturnType<typeof open>>) =>
      page.each('P').filter((one) => one.attributes.class === 'page-gift__name').map((one) => {
        const [name, meaning] = one.children;
        return [name.attributes.lang, name.attributes.class, page.text(name), meaning.attributes.class, page.text(meaning)];
      });
    const page = await open('arts', { hand: HANDS.fist });
    // There he has no guard, so nothing may tell him of one.
    expect(page.body.textContent).not.toMatch(/có thể đỡ|you can guard/i);
    expect(named(page)).toHaveLength(7);
    expect(named(page)[0]).toEqual(['vi', 'display', 'Thốn Lôi', 'page-soft', 'inch thunder']);
    await page.leave();
    const vietnamese = await inVietnamese(() => open('arts', { hand: HANDS.fist }));
    expect(vietnamese).toContain('Thốn Lôi');
    expect(vietnamese).not.toMatch(/inch thunder|\(/);
  });

  it('tell nobody without a sword that the lightning seeks his', async () => {
    const said = async (hand: Hand) => {
      const page = await open('map', { hand });
      const text = page.text();
      await page.leave();
      return /Lightning seeks you.*?them/.exec(text)?.[0];
    };
    expect(await said(HANDS.sword)).toBe('Lightning seeks your steel. Lead it onto them');
    for (const calling of ['fist', 'seal'] as const) expect(await said(HANDS[calling])).toBe('Lightning seeks you. Lead it onto them');
    expect(await inVietnamese(() => open('map', { hand: HANDS.seal }))).toContain('Sét tìm tới bạn. Dẫn nó vào địch');
  });

  it('call the strength of a run that is over what whoever fought it calls it, whoever is chosen now', async () => {
    const run = (calling: string | undefined, force: number) => ({ at: 0, seed: 1, rules: 'x', ticks: 60, wave: 4, points: 40, kills: 9, time: 60, taken: 3, downfall: null, details: { blades: [], blessings: {}, force, calling } });
    vi.stubGlobal('localStorage', { getItem: (key: string) => (key === 'hon-kiem.history.v1' ? JSON.stringify({ entries: [run('fist', 2), run('seal', 3), run('nobody', 4)], mastery: {} }) : null), setItem() {}, removeItem() {} });
    for (const hand of [HANDS.sword, HANDS.fist, HANDS.seal]) {
      const page = await open('records', { hand, trail: [{ id: 1, page: 'records', tab: 'runs', top: 0 }] });
      expect(page.each('P').map((one) => page.text(one)).filter((text) => / Lực /.test(text))).toEqual(['Nội Lực II', 'Pháp Lực III', 'Nội Lực IV']);
      await page.leave();
    }
  });

  it('call a foe by one name in Vietnamese, wherever it stands alone', async () => {
    const arts = await inVietnamese(() => open('arts', {}));
    expect(arts).toContain('Khắc: Thủy Thi, Thiềm Thừ, Ma Da, Vạn Cốt');
    hud.set({ screen: 'dead', settingsOpen: false, trail: [], downfall: { by: 'kasa', worst: 'husk', share: 0.63 } });
    const end = () => stage(() => h(Fallen, { game, open: true, touch: false }));
    expect(await inVietnamese(end)).toMatch(/Ngã bởiÔ QuỷTrúng đòn nhiều nhất từThủy Thi, 63%/);
    // In English it is what the name means, as ever.
    const page = await end();
    expect(page.text()).toMatch(/Felled byPaper umbrellaHurt most byDrowned husk, 63%/);
    await page.leave();
  });

  it('tell whoever has fallen how to get away from that blow, and offer the swordsman whoever dealt it', async () => {
    const duel = vi.fn();
    const end = () => stage(() => h(Fallen, { game: { ...game, duel }, open: true, touch: false }));
    const fallen = { screen: 'dead', settingsOpen: false, trail: [], practice: null, drill: 0, offline: false, hand: HANDS.sword } as const;
    hud.set({ ...fallen, downfall: { by: 'giant', worst: 'giant', share: 1 }, blow: 'giantCage' });
    expect(await inVietnamese(end)).toMatch(/Cách tránh Xương khép lại quanh bạn\..*Quyết đấu: Vạn Cốt/);
    const page = await end();
    expect(page.text()).toMatch(/How to get away Bones close round you\..*Cross swords: /);
    await page.leave();
    // Lightning can be told of, but not be called out, and the others would have to fight as somebody else.
    hud.set({ downfall: { by: 'sky', worst: 'sky', share: 1 }, blow: 'sky' });
    expect(await inVietnamese(end)).toMatch(/Sét đánh vào vòng dưới chân/);
    expect(await inVietnamese(end)).not.toContain('Quyết đấu');
    hud.set({ hand: HANDS.fist, downfall: { by: 'fox', worst: 'fox', share: 1 }, blow: 'foxLeap' });
    expect(await inVietnamese(end)).toMatch(/Nó vồ hai, ba lần liền/);
    expect(await inVietnamese(end)).not.toContain('Quyết đấu');
    // A run before this one says nothing, and neither does the page with the flag shut.
    hud.set({ hand: HANDS.sword, blow: null });
    expect(await inVietnamese(end)).not.toContain('Cách tránh');
    hud.set({ blow: 'foxLeap' });
    Object.assign(flags, { escapes: false });
    expect(await inVietnamese(end)).not.toContain('Cách tránh');
    Object.assign(flags, { escapes: true });
  });

  it('say where the best times of the rushes are: here, or on the account', async () => {
    const practice = (tower: HudState['tower']) => async () => open('practice', { tower });
    const [off, kept] = [{ state: 'off' }, { state: 'kept', profile: blankProfile(), crowded: null, waiting: null, imports: [] }] as HudState['tower'][];
    expect(await inVietnamese(practice(off))).toMatch(/dấu vẹn toàn lưu trên máy này\..*Thời gian lưu trên máy này\./s);
    const there = await inVietnamese(practice(kept));
    expect(there).toMatch(/dấu vẹn toàn lưu trên tài khoản\..*Thời gian tốt nhất lưu trên tài khoản\./s);
    expect(there).not.toContain('trên máy này.');
    const page = await practice(kept)();
    expect(page.text()).not.toMatch(/stay on this device|Local time/);
    await page.leave();
  });

  it('call the days of a week by names that can be read', async () => {
    const week = async () => {
      const page = await open('records', { trail: [{ id: 1, page: 'records', tab: 'feats', top: 0 }] });
      return page;
    };
    expect(await inVietnamese(week)).toMatch(/[○●] T2 [○●] T3 [○●] T4 [○●] T5 [○●] T6 [○●] T7 [○●] CN/);
    const page = await week();
    expect(page.text(page.find('week')!)).toMatch(/^[○●] M [○●] T [○●] W [○●] T [○●] F [○●] S [○●] S$/);
    await page.leave();
  });
});

describe('the list of keys', () => {
  it('calls his blow what the button in the fight calls it', async () => {
    const blow = async (hand: Hand) => {
      hud.set({ hand });
      const page = await stage(() => h(KeyList, { mode: 'tower', game }));
      const row = page.each('BUTTON').map((one) => page.text(one)).find((text) => text.endsWith('J'));
      await page.leave();
      return row;
    };
    expect(await blow(HANDS.sword)).toBe('SlashJ');
    for (const calling of ['fist', 'seal'] as const) expect(await blow(HANDS[calling])).toBe(english.fight[`slash_${calling}`] + 'J');
    for (const { fight, keys } of [english, vietnamese]) expect([keys.slash, keys.slash_fist, keys.slash_seal]).toEqual([fight.slash, fight.slash_fist, fight.slash_seal]);
  });
});

describe('a row that waits for a key', () => {
  type Heard = { code: string; isTrusted: boolean; repeat: boolean; preventDefault(): void; stopImmediatePropagation(): void };

  /** Asks for a key for the dash and hands over this one, as the window would. */
  async function hear(code: string, isTrusted: boolean) {
    const set = vi.fn(),
      stop = vi.fn();
    const page = await stage(() => h(KeyList, { mode: 'tower', game: { set } }));
    let listener = (_: Heard): void => {
      throw Error('Nobody listens');
    };
    vi.stubGlobal('addEventListener', (type: string, told: typeof listener) => type === 'keydown' && (listener = told));
    await page.press('DashSpace');
    const waits = () => !!page.find('keys__ask');
    expect(waits()).toBe(true);
    await act(async () => listener({ code, isTrusted, repeat: false, preventDefault() {}, stopImmediatePropagation: stop }));
    const after = { set: set.mock.calls, waits: waits(), kept: stop.mock.calls.length > 0 };
    await page.leave();
    return after;
  }

  it.each([
    [false, { keys: { dash: 'KeyB' } }],
    // The page of the arts has been there since, so the two change places.
    [true, { binds: { dash: 'KeyB', book: 'Space' } }],
  ])('takes the key that is pressed, and nothing else hears it, with the switch keys %s', async (keys, change) => {
    Object.assign(flags, { keys });
    expect(await hear('KeyB', true)).toEqual({ set: [[change]], waits: false, kept: true });
    Object.assign(flags, DEFAULTS);
  });

  it('lets a gamepad walk on, whose keys nobody pressed, and changes nothing', async () => {
    expect(await hear('ArrowDown', false)).toEqual({ set: [], waits: false, kept: false });
    // B takes only the question back. The page stays.
    expect(await hear('Escape', false)).toEqual({ set: [], waits: false, kept: true });
  });
});

describe('the arrow keys', () => {
  it('come to the open one in the row of groups, and to the first one in any other row', () => {
    class Field {}
    vi.stubGlobal('HTMLInputElement', Field);
    /** A row with three buttons under a single one. The last of the three is the open one. */
    const from = (inside: string) => {
      const row = {};
      const button = (name: string, group: object | null, ariaCurrent: string | null = null) => ({
        ariaPressed: null,
        ariaCurrent,
        getClientRects: () => [{}],
        closest: (selector: string) => (selector === '[role="group"]' || selector === inside ? group : null),
        focus: () => (reached = name),
      });
      let reached = '';
      const all = [button('single', null), button('first', row), button('second', row), button('third', row, 'page')];
      vi.stubGlobal('document', { activeElement: all[0] });
      const { onKeyDown } = Menu({ className: '', labelledBy: '', open: true, children: null }).props;
      onKeyDown({ key: 'ArrowDown', target: {}, currentTarget: { querySelectorAll: () => all }, preventDefault() {} });
      return reached;
    };
    expect(from('.hub-groups')).toBe('third');
    // As in the book of souls, where the open tier is marked in the same way.
    expect(from('.record')).toBe('first');
  });
});
