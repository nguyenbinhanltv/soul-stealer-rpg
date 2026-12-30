/** What the page of the Tower does for whoever is no swordsman: his keys, his words, what his buttons say, and what the board says of him. */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { isTaken, readCalling, writeCalling } from '../src/engine/calling';
import { HANDS, codesOf, keymapOf, TOWER } from '../src/engine/commands';
import { canEnd, craftIn, isResting, skillsIn } from '../src/engine/fighters';
import { InputController, type InputHandlers } from '../src/engine/input';
import { ReplayIndex } from '../src/engine/replayIndex';
import { DEFAULTS, flags } from '../src/flags';
import { CALLINGS } from '../src/game/callings';
import { BONDS, CALLING_ORDER, LEVIN, OATH_ORDER, TICK } from '../src/game/config';
import { FIST } from '../src/game/fistTable';
import { isDaily } from '../src/game/daily';
import { createSim } from '../src/game/sim';
import { recorded } from '../src/game/tape';
import type { BondId } from '../src/game/types';
import { load, speakers } from '../src/i18n';
import english from '../src/i18n/en';
import vietnamese from '../src/i18n/vi';
import { Ladder } from '../src/net/ladder';
import { halvesOf } from '../src/ui/format';
import { Hints, inWords } from '../src/ui/notices';
import { looks } from '../src/ui/crafts';
import { HudStore } from '../src/ui/store';
import { fighting, voiced } from '../src/ui/voice';
import { IDLE } from './bot';
import { Field, only } from './field';

/** What a browser keeps between two visits. */
class Drawer {
  private readonly kept = new Map<string, string>();
  getItem = (key: string) => this.kept.get(key) ?? null;
  setItem = (key: string, value: string) => void this.kept.set(key, value);
  removeItem = (key: string) => void this.kept.delete(key);
}
const allow = (tower_classes: boolean) => Object.assign(flags, { tower_classes });
beforeAll(() => Promise.all([load('en'), load('vi')]));
beforeEach(() => {
  vi.stubGlobal('localStorage', new Drawer());
  allow(true);
});
afterEach(() => {
  Object.assign(flags, DEFAULTS);
  vi.unstubAllGlobals();
});

/** A fight of his in which nothing happens by itself. */
function ring(): Field {
  const field = new Field();
  field.sim.startRun({ seed: 1, biome: 'spring', calling: 'fist' });
  field.state.wave.timer = Number.MAX_SAFE_INTEGER;
  field.sheathe();
  Object.assign(field.state.player, { x: 0, z: 0, px: 0, pz: 0, facing: 0 });
  field.sim.drainEvents();
  return field;
}

describe('whom he sets out as', () => {
  it('is remembered, and is the swordsman for as long as nobody may choose', () => {
    expect(CALLING_ORDER).toEqual(['sword', 'fist']);
    writeCalling('fist');
    expect(readCalling()).toBe('fist');
    allow(false);
    expect(readCalling()).toBe('sword');
    allow(true);
    localStorage.setItem('hon-kiem.calling', 'monk');
    expect(readCalling()).toBe('sword');
  });
});

describe('his keys', () => {
  it('have his four skills where the open world has them, and nothing that is for blades', () => {
    const map = keymapOf({ keys: {} }, HANDS.fist);
    expect((['q', 'e', 'r', 'f'] as const).map((slot) => codesOf(map, slot)[0])).toEqual(['KeyQ', 'KeyE', 'KeyR', 'KeyF']);
    expect(map.offered).not.toContain('myriad');
    expect(map.offered).not.toContain('formation');
  });

  it('ask the rules for his skills, and those of the swordsman for what they always did', () => {
    vi.stubGlobal('window', new EventTarget());
    const input = new InputController(new EventTarget() as HTMLElement, {} as InputHandlers);
    input.enabled = true;
    input.bind(keymapOf({ keys: {} }, HANDS.fist));
    for (const [slot, field] of [['q', 'thrust'], ['e', 'volley'], ['r', 'wheel'], ['f', 'chain']] as const) {
      input.press(slot);
      const asked = input.sample();
      expect({ thrust: !!asked.thrust, volley: !!asked.volley, wheel: !!asked.wheel, chain: !!asked.chain }).toEqual({ thrust: false, volley: false, wheel: false, chain: false, [field]: true });
    }
    input.bind(keymapOf({ keys: {} }, TOWER));
    input.press('wheel');
    expect(input.sample()).toMatchObject({ wheel: true });
  });
});

describe('what his buttons say', () => {
  it('is nothing for the swordsman', () => {
    const { state } = new Field();
    expect(craftIn(state)).toBeNull();
    expect(skillsIn(state, null)).toEqual([]);
    expect(isResting(state, 'q')).toBe(false);
  });

  it('is what each of them still rests or lacks', () => {
    const field = ring();
    const told = () => Object.fromEntries(skillsIn(field.state, craftIn(field.state)).map(({ slot, id, ready, lacks }) => [slot, [id, ready === 1, lacks]]));
    expect(told()).toMatchObject({ q: ['rush', true, undefined], e: ['ward', true, undefined], r: ['quake', false, 'blows'], f: [expect.stringMatching(/^chain_/), false, 'hit'] });
    field.dummy('husk', 0, 3);
    field.tap({ thrust: true });
    field.run(FIST.rush.lasts * TICK);
    expect(isResting(field.state, 'q')).toBe(true);
    expect(told()).toMatchObject({ q: ['rush', false, undefined], f: ['chain_thrust', true, undefined] });
    field.state.fist!.blows = FIST.full;
    expect(told()).toMatchObject({ r: ['quake', true, undefined] });
    field.tap({ volley: true });
    field.run(0.3);
    // His arms are full, and what he can do with them is let go.
    expect(told()).toMatchObject({ r: ['quake', false, 'held'], e: ['ward_out', true, undefined] });
    expect(canEnd(field.state)).toBe(false);
  });

  it('has a sign, a name and a reason for all that can happen', () => {
    const { skills, reasons, slots, shares, undoes } = looks.fist;
    const say = speakers.en;
    for (const face of Object.values(skills)) for (const line of [face!.name, face!.short, face!.says]) expect(say(line)).not.toBe('');
    for (const why of ['blows', 'hit', 'held'] as const) expect(say(reasons[why]!)).not.toBe('');
    for (const slot of HANDS.fist.slots) expect(say(slots[slot]!)).not.toBe('');
    expect(shares!.r!({ blows: 50 })).toBe(0.5);
    expect(Object.values(undoes!).flat().every((line) => say(line) !== '')).toBe(true);
  });
});

describe('his words', () => {
  it('take the place of those of the sword, and leave the others alone', () => {
    const t = voiced(speakers.en, 'fist');
    expect(t('fight.ronin')).toBe('Brawler');
    expect(t('fight.kneels')).toContain('Liên Hoàn');
    expect(t('fight.health')).toBe(speakers.en('fight.health'));
    expect(voiced(speakers.en, 'sword')).toBe(speakers.en);
    expect(voiced(speakers.en, 'fist')).toBe(t);
  });

  it('take the place of a line that is there, in both languages', () => {
    for (const { notices, fight, controls, gifts } of [english, vietnamese])
      for (const lines of [notices, fight, controls, gifts] as Record<string, unknown>[]) for (const key of Object.keys(lines)) if (key.endsWith('_fist')) expect(lines, key).toHaveProperty(key.slice(0, -5));
  });

  it('never speak of a blade that he does not have', () => {
    const t = voiced(speakers.en, 'fist');
    const hints = new Hints();
    hints.clear('fist');
    const blade = /blade|sword|thrust|volley|parry|reeling|Nhất Thiểm|Kiếm/i;
    for (const id of ['turned', 'forms', 'fire', 'last', 'guard', 'bolt', 'wind', 'whirl', 'grove', 'ferry', 'dredge', 'spider', 'web', 'armyGong', 'armyBows', 'follows', 'blows'] as const) {
      const notice = hints.give(id)!;
      const says = [notice.title, notice.sub].map((line) => inWords(t, line)).join(' ');
      expect(says, id).not.toMatch(blade);
      expect(says.trim(), id).not.toBe('');
    }
    for (const line of ['ordeal', 'storm'] as const) expect(t(`notices.${line}`), line).not.toMatch(blade);
    for (const id of ['ride', 'point', 'formations', 'issen', 'drawn'] as const) expect(hints.give(id), id).toBeNull();
    hints.clear();
    expect(hints.give('ride')).not.toBeNull();
  });

  it('tell him what he is offered without a cut in it, in both languages', () => {
    const { gifts } = CALLINGS.fist;
    const bonds = (Object.keys(BONDS) as BondId[]).filter((id) => BONDS[id].pair.every((gift) => gifts.includes(gift)));
    const lines = [...gifts.flatMap((id) => [`gifts.${id}First`, `gifts.${id}Again`] as const), ...bonds.map((id) => `gifts.${id}` as const), ...OATH_ORDER.map((id) => `gifts.${id}Gives` as const)];
    for (const [locale, cut] of [['en', /cut|blade|sword|slash/i], ['vi', /chém|kiếm/i]] as const) {
      const t = voiced(speakers[locale], 'fist');
      for (const line of lines) {
        expect(t(line), line).not.toBe('');
        expect(t(line), line).not.toMatch(cut);
      }
    }
  });

  it('send the lightning that he has caught out with what really carries it', () => {
    const field = ring();
    field.dummy('husk', 0, 1.5);
    field.state.laden = 3;
    expect(only(field.run(1.5, { slash: true }), 'hit').length).toBeGreaterThan(0);
    expect(field.state.laden).toBe(3);
    field.tap({ thrust: true });
    field.run(1);
    expect(field.state.laden).toBeLessThan(3);
    for (const [locale, skills] of [['en', /skill/], ['vi', /chiêu/]] as const) {
      const t = voiced(speakers[locale], 'fist');
      for (const line of [t('notices.bolt'), t('fight.laden', { n: 1 }), t('fight.laden', { n: 3 })]) expect(line).toMatch(skills);
      expect(speakers[locale]('fight.laden', { n: 3 })).not.toMatch(skills);
      expect([t('notices.levinName'), speakers[locale]('notices.levinName')]).toEqual(['Lôi Quyền', LEVIN.name]);
    }
  });

  it('name every skill he has asked for when his run is gone through again', () => {
    const sim = recorded(createSim());
    sim.startRun({ seed: 7, calling: 'fist' });
    const asked = ['thrust', 'volley', 'wheel', 'chain', 'slash'] as const;
    for (const key of asked) for (let i = 0; i < 20; i++) sim.step({ ...IDLE, [key]: i === 0 });
    const core = createSim(),
      index = new ReplayIndex(core, sim.takeTape()!, 7);
    while (index.next()) index.events(core.drainEvents());
    const marks = index.marks.filter(({ category }) => category === 'Input').map((mark) => ('act' in mark ? mark.act : ''));
    expect(marks).toEqual(asked);
    const words = (locale: 'en' | 'vi') => asked.map((act) => voiced(speakers[locale], fighting(core.state.calling))(`run.${act}`));
    expect(words('en')).toEqual(['Song Kình', 'Hộ Thể', 'Địa Chấn', 'Liên Hoàn', 'strike']);
    expect(words('vi')).toEqual(['Song Kình', 'Hộ Thể', 'Địa Chấn', 'Liên Hoàn', 'đánh']);
    expect(speakers.vi('run.thrust')).toBe('Xuyên Vân');
  });

  it('come apart into a name and what it means', () => {
    expect(halvesOf('Song Kình (twin strike)')).toEqual(['Song Kình', 'twin strike']);
    expect(halvesOf('Song Kình')).toEqual(['Song Kình', '']);
    for (const face of Object.values(looks.fist.skills)) {
      expect(halvesOf(speakers.en(face!.name)).every(Boolean), face!.name).toBe(true);
      expect(halvesOf(speakers.vi(face!.name))[1], face!.name).toBe('');
    }
  });
});

describe('the board', () => {
  const ladder = () => {
    const hud = new HudStore();
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new TypeError('nobody'))));
    const board = new Ladder(hud);
    vi.mocked(fetch).mockClear();
    return { board, hud };
  };

  it('is asked for no ticket and shown no run of whoever it does not take, and says so at the end', () => {
    expect([isTaken('sword'), isTaken('fist')]).toEqual([true, false]);
    const { board, hud } = ladder();
    const seed = board.begin(false);
    expect(isDaily(seed)).toBe(false);
    expect(hud.get().entry).toEqual({ state: 'none' });
    board.finish({ wave: 3, points: 10, kills: 1, time: 5 }, new Uint8Array(4));
    expect(hud.get().entry).toEqual({ state: 'untaken' });
    expect(fetch).not.toHaveBeenCalled();
    expect(localStorage.getItem('hon-kiem.unsent')).toBeNull();
  });
});
