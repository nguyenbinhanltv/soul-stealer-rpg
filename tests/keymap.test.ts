/** One table of commands for every mode, and what he has chosen for himself carried into it. */
import { createElement } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { buttonsOf, changed, choose, codesOf, commandsIn, COMMANDS, groundOf, HANDS, keymapOf, ownKey, readBinds, secondOf, TOWER, WORLD, type Binds, type Command, type Ground, type Hand } from '../src/engine/commands';
import { handOf } from '../src/engine/hands';
import { InputController, type InputHandlers } from '../src/engine/input';
import { ACTIONS, ownKey as oldKey, rebind, type Action, type KeyChoice } from '../src/engine/keys';
import { DEFAULTS, flags } from '../src/flags';
import { load, speakers } from '../src/i18n';
import type { Language } from '../src/i18n/language';
import { MODES } from '../src/modes';
import { nameOf, tidings } from '../src/ui/habits';
import { ControlList } from '../src/ui/parts/ControlList';
import { hud, INITIAL_HUD } from '../src/ui/store';
import { controlsIn } from '../src/ui/WorldEntry';
import type { Calling } from '../src/world/callings';
import { slotsOf } from '../src/world/skills';
import { linesFor } from '../src/ui/words';
import { stage } from './world/stage';

const FIST: Hand = { ground: 'world', slots: slotsOf('fist') };
const hands = { tower: TOWER, world: WORLD, fist: FIST };
const fresh = (chosen: { keys?: KeyChoice; binds?: Binds }, hand: Hand) => keymapOf({ keys: {}, ...chosen }, { ...hand }, true);
/** Those that did the same with the old keys, in the words of the new table. */
const HEIRS: Record<keyof typeof hands, Record<Action, Command>> = (() => {
  const same = { up: 'up', left: 'left', down: 'down', right: 'right', dash: 'dash', slash: 'slash', toggleAuto: 'toggleAuto' } as const;
  const pages = { wheel: 'map', myriad: 'party', formation: 'interact', cycleTarget: 'book' } as const;
  return {
    tower: { ...same, volley: 'e', wheel: 'r', myriad: 'myriad', formation: 'formation', cycleTarget: 'cycleTarget' },
    world: { ...same, volley: 'e', ...pages },
    fist: { ...same, volley: 'q', ...pages },
  };
})();
const alone = (hand: Hand, chosen: { keys?: KeyChoice; binds?: Binds }) => {
  const own = commandsIn(hand.ground).map((command) => ownKey(fresh(chosen, hand), command));
  expect(new Set(own).size, JSON.stringify(chosen)).toBe(own.length);
};

describe('the table of commands', () => {
  it('has the keys of the plan', () => {
    const keysIn = (hand: Hand) => Object.fromEntries(commandsIn(hand.ground).map((command) => [command, codesOf(fresh({}, hand), command)]));
    const both = {
      ...{ up: ['KeyW', 'ArrowUp'], left: ['KeyA', 'ArrowLeft'], down: ['KeyS', 'ArrowDown'], right: ['KeyD', 'ArrowRight'] },
      ...{ dash: ['Space', 'ShiftLeft', 'ShiftRight'], slash: ['KeyJ'], q: ['KeyQ'], e: ['KeyE', 'KeyK'], r: ['KeyR', 'KeyL'], f: ['KeyF'] },
      ...{ book: ['KeyB'], map: ['KeyG'], toggleAuto: ['KeyT'] },
    };
    expect(keysIn(TOWER)).toEqual({ ...both, myriad: ['KeyX', 'KeyO'], formation: ['KeyC', 'KeyI'], cycleTarget: ['KeyZ'] });
    expect(keysIn(WORLD)).toEqual({ ...both, interact: ['KeyC', 'KeyI'], party: ['KeyH'] });
    expect(MODES.map(groundOf)).toEqual(['tower', 'world', 'world']);
  });

  it('offers a slot only where it has a skill', () => {
    const slots = (hand: Hand) => fresh({}, hand).offered.filter((command) => command.length === 1);
    expect([slots(TOWER), slots(WORLD), slots(FIST), slots({ ground: 'world', slots: slotsOf('seal') })]).toEqual([['q', 'e', 'r'], ['e'], ['q'], ['e']]);
    expect([secondOf(TOWER), secondOf(FIST)]).toEqual(['e', 'q']);
  });

  it('has the buttons of the plan', () => {
    const on = (hand: Hand) => Object.fromEntries((['q', 'e', 'r', 'f', 'interact', 'formation', 'map', 'cycleTarget'] as const).map((command) => [command, buttonsOf(fresh({}, hand), command)[0]]));
    expect(on(WORLD)).toEqual({ q: 'l1', e: 'r1', r: 'r2', f: 'north', interact: 'east' });
    expect(on(TOWER)).toEqual({ q: 'l1', e: 'r1', r: 'r2', f: 'north', formation: 'east', cycleTarget: 'l3' });
  });

  it('is the old one, key for key and button for button, without the switch', () => {
    const choice = rebind(rebind({}, 'dash', 'KeyE')!.choice, 'myriad', 'KeyZ')!.choice;
    for (const keys of [{}, choice])
      for (const [name, hand] of Object.entries(hands)) {
        const map = keymapOf({ keys, binds: { q: 'KeyN' } }, { ...hand }, false);
        const heirs = HEIRS[name as keyof typeof hands];
        expect(map.offered).toEqual(ACTIONS.map((action) => heirs[action]));
        for (const action of ACTIONS) expect(ownKey(map, heirs[action]), action).toBe(oldKey(keys, action));
        expect(Object.entries(map.pads)).toEqual(
          (['west slash', 'south dash', 'r1 volley', 'r2 volley', 'north wheel', 'l2 myriad', 'east formation', 'l1 cycleTarget', 'r3 toggleAuto'] as const).map((row) => {
            const [button, action] = row.split(' ') as [string, Action];
            return [button, heirs[action]];
          }),
        );
      }
  });
});

describe('what he has chosen', () => {
  // Free, the usual key of something new, the usual key of something old, and a second key.
  for (const code of ['KeyN', 'KeyB', 'KeyG', 'KeyZ', 'KeyT', 'KeyQ', 'KeyF', 'KeyH', 'KeyR', 'Space', 'KeyK', 'ShiftLeft'])
    it(`still does the same on ${code}, whichever of the old actions it was`, () => {
      for (const action of ACTIONS) {
        const keys = rebind({}, action, code)!.choice;
        for (const [name, hand] of Object.entries(hands)) {
          const map = fresh({ keys }, hand);
          for (const [chosen, key] of Object.entries(keys)) expect(ownKey(map, HEIRS[name as keyof typeof hands][chosen as Action]), `${name} ${chosen}`).toBe(key);
          alone(hand, { keys });
        }
      }
    });

  it('all counts, however much of it there is', () => {
    const codes = ['KeyQ', 'KeyE', 'KeyR', 'KeyF', 'KeyB', 'KeyG', 'KeyH', 'KeyZ', 'KeyT', 'KeyN', 'Comma', 'KeyC'];
    let keys: KeyChoice = {};
    for (let i = 0; i < 300; i++) {
      keys = rebind(keys, ACTIONS[(i * 7) % ACTIONS.length], codes[(i * 5 + (i >> 2)) % codes.length])!.choice;
      for (const [name, hand] of Object.entries(hands)) {
        for (const action of Object.keys(keys) as Action[]) expect(ownKey(fresh({ keys }, hand), HEIRS[name as keyof typeof hands][action])).toBe(keys[action]);
        alone(hand, { keys });
      }
    }
  });

  it('gives the key of the wheel to the wheel in the tower and to the map in the open world', () => {
    const chosen = { keys: { wheel: 'KeyN' } as KeyChoice };
    expect([ownKey(fresh(chosen, TOWER), 'r'), ownKey(fresh(chosen, TOWER), 'map')]).toEqual(['KeyN', 'KeyG']);
    expect([ownKey(fresh(chosen, WORLD), 'map'), ownKey(fresh(chosen, WORLD), 'r')]).toEqual(['KeyN', 'KeyR']);
  });

  it('is kept as it was for whoever turns the switch off again', () => {
    const before = { keys: { wheel: 'KeyN' } as KeyChoice };
    const { change } = choose(before, WORLD, 'dash', 'Comma', true)!;
    expect(change).toEqual({ binds: expect.objectContaining({ dash: 'Comma' }) });
    expect(ownKey(keymapOf({ ...before, ...change }, { ...TOWER }, false), 'r')).toBe('KeyN');
  });

  it('is still his, whatever he fights as, after he has changed other keys elsewhere', () => {
    const old = { keys: { volley: 'KeyU' } as KeyChoice };
    // Each of the places where he can change one, and what it must leave alone in all of them.
    for (const here of [TOWER, WORLD, FIST]) {
      const chosen = { ...old, ...choose(old, here, 'toggleAuto', 'KeyN', true)!.change };
      expect(chosen).toEqual({ ...old, binds: { toggleAuto: 'KeyN' } });
      for (const hand of [TOWER, WORLD, FIST]) expect([ownKey(fresh(chosen, hand), secondOf(hand)), ownKey(fresh(chosen, hand), 'toggleAuto')]).toEqual(['KeyU', 'KeyN']);
    }
  });

  it('gives way to what he chooses for the same skill later, the usual key included', () => {
    const old = { keys: { volley: 'KeyU' } as KeyChoice };
    const rush = { ...old, ...choose(old, FIST, 'q', 'KeyQ', true)!.change };
    expect([ownKey(fresh(rush, FIST), 'q'), ownKey(fresh(rush, WORLD), 'e')]).toEqual(['KeyQ', 'KeyU']);
    // The Tower goes with it, for all who may fight there.
    const keysOf = (chosen: typeof old) => (['sword', 'fist', 'seal'] as const).map((calling) => (['q', 'e'] as const).map((slot) => ownKey(fresh(chosen, HANDS[calling]), slot)).join(' '));
    for (const tower_classes of [false, true]) {
      Object.assign(flags, { tower_classes });
      expect(keysOf({ ...old, ...choose(old, FIST, 'q', 'KeyQ', true)!.change })).toEqual(['KeyQ KeyU', 'KeyQ KeyE', 'KeyQ KeyU']);
      const { change } = choose(rush, FIST, 'q', 'KeyU', true)!;
      expect(change).toEqual({ binds: {} });
      expect(keysOf({ ...old, ...change })).toEqual(['KeyQ KeyU', 'KeyU KeyE', 'KeyQ KeyU']);
      // What he has chosen for the Tower alone stays there.
      const both = { ...old, ...choose(old, TOWER, 'q', 'KeyN', true)!.change };
      expect(keysOf({ ...both, ...choose(both, FIST, 'q', 'KeyU', true)!.change })).toEqual(['KeyN KeyU', 'KeyN KeyE', 'KeyN KeyU']);
    }
    Object.assign(flags, DEFAULTS);
  });

  it('is not lost to him because a swordsman takes the key of a slot that is empty for him', () => {
    const old = { keys: { volley: 'KeyU' } as KeyChoice };
    for (const [here, command] of [[TOWER, 'cycleTarget'], [WORLD, 'book']] as const) {
      const chosen = { ...old, ...choose(old, here, command, 'KeyQ', true)!.change };
      expect([ownKey(fresh(chosen, here), command), ownKey(fresh(chosen, WORLD), 'e'), ownKey(fresh(chosen, FIST), 'q')]).toEqual(['KeyQ', 'KeyU', 'KeyU']);
    }
  });
});

describe('choosing a key', () => {
  it('holds in the other mode as well', () => {
    for (const here of [TOWER, WORLD]) {
      const { change, swapped } = choose({ keys: {} }, here, 'e', 'KeyG', true)!;
      expect([change, swapped]).toEqual([{ binds: { e: 'KeyG', map: 'KeyE' } }, 'map']);
      for (const hand of [TOWER, WORLD]) expect([ownKey(fresh(change, hand), 'e'), ownKey(fresh(change, hand), 'map')]).toEqual(['KeyG', 'KeyE']);
    }
  });

  it('changes places in each mode with what has the key there', () => {
    // C forms the blades in the tower, and in the open world it is the key for whoever stands before him.
    const { change, swapped } = choose({ keys: {} }, TOWER, 'dash', 'KeyC', true)!;
    expect([change, swapped]).toEqual([{ binds: { dash: 'KeyC', formation: 'Space', interact: 'Space' } }, 'formation']);
    // And back again: nothing is left to keep.
    expect(choose({ keys: {}, ...change }, WORLD, 'dash', 'Space', true)).toEqual({ change: { binds: {} }, swapped: 'interact' });
  });

  // Also on top of old choices, and with a calling whose skill has another place.
  it.each<KeyChoice>([{}, { volley: 'KeyU' }, { volley: 'KeyQ', cycleTarget: 'KeyE', wheel: 'KeyB' }])('never leaves a command without one, nor two of a mode on the same, after %o', (keys) => {
    const codes = [...new Set((['tower', 'world'] as Ground[]).flatMap((ground) => commandsIn(ground).flatMap((command) => [...codesOf(fresh({}, { ground, slots: ['e'] }), command)]))), 'KeyN', 'Numpad5', 'Comma'];
    let binds: Binds = {};
    for (let i = 0; i < 600; i++) {
      const hand = [TOWER, WORLD, FIST, WORLD][i % 4];
      const list = commandsIn(hand.ground).filter((command) => command.length > 1 || hand.slots.includes(command as 'q'));
      const command = list[(i * 7) % list.length], code = codes[(i * 31 + (i >> 3)) % codes.length];
      const before = fresh({ keys, binds }, hand);
      const { change, swapped } = choose({ keys, binds }, hand, command, code, true)!;
      binds = change.binds!;
      const after = fresh({ keys, binds }, hand);
      // What he sees is what he asked for, and nothing else has moved here. Only the skill whose old key he kept goes back to
      // that as soon as something chosen with another calling no longer has it.
      for (const each of list) {
        const now = ownKey(after, each);
        if (each !== secondOf(hand) || now !== keys.volley) expect(now, `${i} ${each}`).toBe(each === command ? code : ownKey(before, each === swapped ? command : each));
      }
      for (const each of [TOWER, WORLD, FIST]) alone(each, { keys, binds });
      expect(readBinds(JSON.parse(JSON.stringify(binds)))).toEqual(binds);
    }
  });

  it('leaves alone those that menus and the browser need', () => {
    for (const code of ['Escape', 'KeyP', 'KeyM', 'KeyV', 'Digit1', 'F5']) expect(choose({ keys: {} }, WORLD, 'q', code, true)).toBeNull();
  });
});

it('follows from the old choice where what was kept makes no sense', () => {
  // The last two have one key twice.
  for (const kept of [null, 7, 'KeyE', [], { q: 'KeyB', book: 'KeyB' }, { 'world.map': 'KeyE', e: 'KeyE' }]) expect(readBinds(kept), JSON.stringify(kept)).toBeUndefined();
  // What only has the usual key of something else is a choice, and the other one makes way.
  for (const kept of [{ q: 'KeyB' }, { 'world.map': 'KeyE' }]) {
    expect(readBinds(kept)).toEqual(kept);
    for (const hand of [TOWER, WORLD, FIST]) alone(hand, { binds: kept });
  }
  expect(readBinds({ q: 'KeyN', jump: 'KeyN', 'arena.map': 'KeyN', map: 'Escape', dash: 5 })).toEqual({ q: 'KeyN' });
  expect(readBinds({})).toEqual({});
  expect(COMMANDS).toHaveLength(18);
});

it('says which commands have another key than before, and only those', () => {
  const news = (hand: Hand, keys: KeyChoice = {}, pad = false) => changed({ keys }, hand, pad);
  expect(news(TOWER)).toEqual(['cycleTarget', 'toggleAuto']);
  expect(news(WORLD)).toEqual(['map', 'party', 'book', 'toggleAuto']);
  // His rush has gone from E to Q.
  expect(news(FIST)).toEqual(['q', 'map', 'party', 'book', 'toggleAuto']);
  // Whoever has chosen a key keeps it, so there is nothing to tell him.
  expect(news(WORLD, { wheel: 'KeyN', toggleAuto: 'Comma' })).toEqual(['party', 'book']);
  expect(news(TOWER, {}, true)).toEqual(['r', 'cycleTarget']);
  expect(news(WORLD, {}, true)).toEqual(['map', 'party', 'book']);
});

describe('what reaches the game', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** Presses these keys and reads the next sample. */
  function hear(hand: Hand, codes: string[], handlers: Partial<InputHandlers> = {}, enabled = true) {
    const target = new EventTarget();
    vi.stubGlobal('window', target);
    vi.stubGlobal('HTMLInputElement', class {});
    const input = new InputController(new EventTarget() as HTMLElement, { onDevice() {}, ...handlers } as InputHandlers);
    input.bind(fresh({}, hand));
    input.enabled = enabled;
    for (const code of codes) target.dispatchEvent(Object.assign(new Event('keydown'), { code }));
    const sample = input.sample();
    const held = (['q', 'e', 'r', 'f'] as const).filter(input.holding);
    const took = COMMANDS.filter((command) => !['up', 'left', 'down', 'right'].includes(command) && input.took(command as 'q'));
    input.dispose();
    return { sample, held, took };
  }

  it('is a volley and a wheel in the tower, under the names of its rules', () => {
    expect(hear(TOWER, ['KeyE', 'KeyR']).sample).toMatchObject({ volley: true, volleyHeld: true, wheel: true, cycleTarget: false, toggleAuto: false });
    expect(hear(TOWER, ['KeyQ']).sample).toMatchObject({ thrust: true, volley: false, wheel: false, cycleTarget: false, toggleAuto: false });
    // Nothing is on this one yet.
    expect(Object.values(hear(TOWER, ['KeyF']).sample).some((value) => value === true)).toBe(false);
    expect(hear(TOWER, ['KeyZ', 'KeyT']).sample).toMatchObject({ cycleTarget: true, toggleAuto: true });
  });

  it('is a slot in the open world, and how long it is held', () => {
    expect(hear(WORLD, ['KeyQ', 'KeyF'])).toMatchObject({ took: ['q', 'f'], held: ['q', 'f'], sample: { volley: false, wheel: false } });
  });

  it('is a page at once, also while another one is open', () => {
    const onPage = vi.fn();
    expect(hear(WORLD, ['KeyB', 'KeyG', 'KeyH'], { onPage }).took).toEqual([]);
    expect(onPage.mock.calls).toEqual([['book'], ['map'], ['party']]);
    onPage.mockClear();
    hear(WORLD, ['KeyG', 'KeyE'], { onPage }, false);
    expect(onPage.mock.calls).toEqual([['map']]);
  });
});

describe('two offers at once on a gamepad', () => {
  afterEach(() => vi.unstubAllGlobals());

  function hold(frames: number, two: boolean) {
    let down = false;
    const pad = { id: 'Xbox', index: 0, mapping: 'standard', connected: true, axes: [0, 0, 0, 0], get buttons() { return Array.from({ length: 17 }, (_, i) => ({ pressed: i === 1 && down, value: 0 })); } };
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('navigator', { getGamepads: () => [pad] });
    const onSecond = vi.fn();
    const input = new InputController(new EventTarget() as HTMLElement, { onDevice() {}, onPadPress() {}, onSecond, offersTwo: () => two } as unknown as InputHandlers);
    input.bind(fresh({}, WORLD));
    input.enabled = true;
    const first: number[] = [];
    for (let i = 0; i < 60; i++) {
      down = i < frames;
      input.poll(1 / 60);
      input.sample();
      if (input.took('interact')) first.push(i);
    }
    input.dispose();
    return { first, second: onSecond.mock.calls.length };
  }

  it('takes the first on letting go and the second after holding', () => {
    expect(hold(6, true)).toEqual({ first: [6], second: 0 });
    expect(hold(40, true)).toEqual({ first: [], second: 1 });
  });

  it('does not make anybody wait for a single one', () => {
    expect(hold(40, false)).toEqual({ first: [0], second: 0 });
  });
});

describe('the line about changed keys', () => {
  let drawer: Map<string, string>;
  beforeAll(async () => void (await Promise.all([load('en'), load('vi')])));
  beforeEach(() => {
    drawer = new Map();
    vi.stubGlobal('localStorage', { getItem: (key: string) => drawer.get(key) ?? null, setItem: (key: string, value: string) => void drawer.set(key, value) });
    hud.set(INITIAL_HUD);
    Object.assign(flags, { keys: true });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    Object.assign(flags, DEFAULTS);
  });
  /** What he is told, and that he has read it. */
  const read = (language: Language, veteran = true, calling?: Calling) => {
    const news = tidings(veteran);
    news?.read();
    return news && news.line(linesFor(speakers[language], calling));
  };

  it('is said once in each mode, and once more for a gamepad', () => {
    expect(read('en')).toBe('Next target Z · Auto attack T');
    expect(read('en')).toBeNull();
    hud.set({ hand: handOf('fist') });
    expect(read('vi', true, 'fist')).toBe('Song Kình Q · Bản đồ G · Đồng hành H · Quyền phổ B · Tự đánh T');
    hud.set({ hand: handOf('sword'), pad: 'playstation' });
    expect(tidings(true)!.title(speakers.en)).toBe('Buttons have changed');
    expect(read('en')).toBe('Map Create · Company Create · Arts Create');
    expect(read('en')).toBeNull();
  });

  it('says to a thumb where the buttons went, once in each mode', () => {
    const line = (language: Language) => tidings(true, true)!.line(speakers[language]);
    expect([line('vi'), line('en')]).toEqual(['Chém ở góc dưới, Lướt ngay bên trái', 'Slash is in the lower corner, dash to its left']);
    tidings(true, true)!.read();
    expect(tidings(true, true)).toBeNull();
    hud.set({ hand: handOf('seal') });
    expect(line('vi')).toBe('Vẽ phù ở góc dưới, Lướt ngay bên trái · chạm vòng tròn phía trên để mở bản đồ');
    // In the tower the two who came later have never had them anywhere else.
    drawer.clear();
    hud.set({ hand: HANDS.fist });
    expect(tidings(true, true)).toBeNull();
    expect([...drawer]).toEqual([]);
    hud.set({ hand: handOf('seal') });
    // With a gamepad in the other hand it is about that one.
    hud.set({ pad: 'xbox' });
    expect(tidings(true, true)!.title(speakers.en)).toBe('Buttons have changed');
  });

  it('comes again until he has had the time to read it', () => {
    const news = tidings(true)!;
    expect(tidings(true)).not.toBeNull();
    expect([...drawer]).toEqual([]);
    news.read();
    expect(tidings(true)).toBeNull();
    // Two that stood on the screen after one another are written down once.
    news.read();
    expect([...drawer.values()]).toEqual(['tower']);
  });

  it('names the key he has now, not the usual one', () => {
    hud.set({ settings: { ...INITIAL_HUD.settings, binds: { toggleAuto: 'KeyN' } } });
    expect(read('en')).toBe('Next target Z · Auto attack N');
  });

  it('calls the blow of every calling what stands on its button', () => {
    for (const calling of ['sword', 'fist', 'seal'] as const)
      for (const language of ['vi', 'en'] as const) expect(speakers[language](nameOf('slash', handOf(calling)))).toBe(linesFor(speakers[language], calling)('craft.cut'));
  });

  it('calls the skill of every calling by its own name', () => {
    const names = (language: Language) => (['sword', 'fist', 'seal'] as const).map((calling) => speakers[language](nameOf(secondOf(handOf(calling)), handOf(calling)) as 'keys.fistSkill'));
    expect(names('vi')).toEqual(['Phi kiếm', 'Song Kình', 'Bày Trận']);
    expect(names('en')).toEqual(['Phi Kiếm (flying blade)', 'Song Kình (twin strike)', 'Bày Trận (lay a circle)']);
    Object.assign(flags, { keys: false });
    expect(names('en')).toEqual(['Flying blade', 'Flying blade', 'Flying blade']);
  });

  it('is never said to somebody who had no old keys to unlearn', () => {
    expect(tidings(false)).toBeNull();
    expect(tidings(true)).toBeNull();
  });
});

describe('the list of keys in the open world', () => {
  beforeAll(async () => void (await Promise.all([load('en'), load('vi')])));
  beforeEach(() => {
    hud.set(INITIAL_HUD);
    Object.assign(flags, { keys: false });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    Object.assign(flags, DEFAULTS);
  });
  /** Every row as he reads it. */
  async function rows(calling: Calling | undefined, touch: boolean, decided = true) {
    const controls = controlsIn(linesFor(speakers.vi, calling), decided);
    const page = await stage(() => createElement(ControlList, { mode: 'world', controls, touch, compact: true, hand: handOf(calling) }));
    const list = page.each('DT').map((name) => [name, name.nextSibling].map((each) => each!.textContent).join(' '));
    await page.leave();
    return list;
  }

  it('has the skill of his class where it stands', async () => {
    const before = await rows(undefined, false);
    expect(before).toContain('Phi kiếm E');
    Object.assign(flags, { keys: true });
    expect(await rows('fist', false)).toContain('Song Kình Q');
    expect(await rows('seal', false)).toContain('Bày Trận E');
    // As long as nobody knows what he will fight as, it promises him no key.
    expect((await rows(undefined, false, false)).join()).not.toMatch(/Phi kiếm|\b[QE]\b/);
    Object.assign(flags, { keys: false });
    expect(await rows(undefined, false)).toEqual(before);
  });

  it('says how to reach the pages with a gamepad and with a thumb', async () => {
    hud.set({ pad: 'xbox' });
    expect(await rows('sword', false)).toContain('Bản đồ Y');
    Object.assign(flags, { keys: true });
    const pads = await rows('sword', false);
    expect(pads).toContain('Mở lại trang vừa xem View');
    expect(pads.join()).not.toMatch(/Bản đồ|Kiếm phổ|Đồng hành/);
    hud.set({ pad: null });
    expect(await rows('sword', true)).toContain('Bản đồ Chạm vòng tròn phía trên');
    Object.assign(flags, { keys: false });
    expect((await rows('sword', true)).join()).not.toContain('Bản đồ');
  });
});
