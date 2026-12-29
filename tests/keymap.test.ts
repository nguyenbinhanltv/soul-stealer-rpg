/** One table of commands for every mode, and what he has chosen for himself carried into it. */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { buttonsOf, carry, changed, choose, codesOf, commandsIn, COMMANDS, groundOf, keymapOf, ownKey, readBinds, secondOf, TOWER, WORLD, type Binds, type Command, type Ground, type Hand } from '../src/engine/commands';
import { InputController, type InputHandlers } from '../src/engine/input';
import { ACTIONS, ownKey as oldKey, rebind, type Action, type KeyChoice } from '../src/engine/keys';
import { load, speakers } from '../src/i18n';
import { MODES } from '../src/modes';
import { tidings } from '../src/ui/habits';
import { hud, INITIAL_HUD } from '../src/ui/store';
import { slotsOf } from '../src/world/skills';
import { voice } from '../src/world/voice';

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
    expect([slots(TOWER), slots(WORLD), slots(FIST), slots({ ground: 'world', slots: slotsOf('seal') })]).toEqual([['e', 'r'], ['e'], ['q'], ['e']]);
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
    expect(carry({ wheel: 'KeyN' })).toEqual({ 'tower.r': 'KeyN', 'world.map': 'KeyN' });
  });

  it('is kept as it was for whoever turns the switch off again', () => {
    const before = { keys: { wheel: 'KeyN' } as KeyChoice };
    const { change } = choose(before, WORLD, 'dash', 'Comma', true)!;
    expect(change).toEqual({ binds: expect.objectContaining({ dash: 'Comma' }) });
    expect(ownKey(keymapOf({ ...before, ...change }, { ...TOWER }, false), 'r')).toBe('KeyN');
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

  it('never leaves a command without one, nor two of a mode on the same', () => {
    const codes = [...new Set((['tower', 'world'] as Ground[]).flatMap((ground) => commandsIn(ground).flatMap((command) => [...codesOf(fresh({}, { ground, slots: ['e'] }), command)]))), 'KeyN', 'Numpad5', 'Comma'];
    let binds: Binds = {};
    for (let i = 0; i < 600; i++) {
      const hand = i % 3 ? WORLD : TOWER;
      const list = commandsIn(hand.ground);
      const command = list[(i * 7) % list.length], code = codes[(i * 31 + (i >> 3)) % codes.length];
      binds = choose({ keys: {}, binds }, hand, command, code, true)!.change.binds!;
      expect(ownKey(fresh({ binds }, hand), command)).toBe(code);
      for (const each of [TOWER, WORLD]) alone(each, { binds });
      expect(readBinds(JSON.parse(JSON.stringify(binds)))).toEqual(binds);
    }
  });

  it('leaves alone those that menus and the browser need', () => {
    for (const code of ['Escape', 'KeyP', 'KeyM', 'KeyV', 'Digit1', 'F5']) expect(choose({ keys: {} }, WORLD, 'q', code, true)).toBeNull();
  });
});

it('follows from the old choice where what was kept makes no sense', () => {
  // The last one has one key twice: on the skill that is always there, and on the book.
  for (const kept of [null, 7, 'KeyE', [], { q: 'KeyB' }, { 'world.map': 'KeyE' }]) expect(readBinds(kept), JSON.stringify(kept)).toBeUndefined();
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
    // Both are still empty there.
    expect(hear(TOWER, ['KeyQ', 'KeyF']).sample).toMatchObject({ volley: false, wheel: false, cycleTarget: false, toggleAuto: false });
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
  beforeAll(async () => void (await Promise.all([load('en'), load('vi')])));
  beforeEach(() => {
    const drawer = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => drawer.get(key) ?? null, setItem: (key: string, value: string) => void drawer.set(key, value) });
    hud.set(INITIAL_HUD);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('is said once in each mode, and once more for a gamepad', () => {
    expect(tidings(speakers.en, true)).toBe('Next target Z · Auto attack T');
    expect(tidings(speakers.en, true)).toBe('');
    hud.set({ hand: FIST });
    expect(tidings(speakers.vi, true, voice('fist'))).toBe('Song Kình Q · Bản đồ G · Đồng hành H · Quyền phổ B · Tự đánh T');
    hud.set({ hand: { ground: 'world', slots: slotsOf('sword') }, pad: 'playstation' });
    expect(tidings(speakers.en, true)).toBe('Map Create · Company Create · Arts Create');
    expect(tidings(speakers.en, true)).toBe('');
  });

  it('names the key he has now, not the usual one', () => {
    hud.set({ settings: { ...INITIAL_HUD.settings, binds: { toggleAuto: 'KeyN' } } });
    expect(tidings(speakers.en, true)).toBe('Next target Z · Auto attack N');
  });

  it('is never said to somebody who had no old keys to unlearn', () => {
    expect(tidings(speakers.en, false)).toBe('');
    expect(tidings(speakers.en, true)).toBe('');
  });
});
