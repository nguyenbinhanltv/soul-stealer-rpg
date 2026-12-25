/** The keys he fights with: he may choose each of them, and no action is ever left without one. */
import { describe, expect, it, vi } from 'vitest';
import { ACTIONS, canBind, keysOf, nameOfKey, ownKey, readKeys, readLayout, rebind, type KeyChoice } from '../src/engine/keys';

const all = (choice: KeyChoice) => ACTIONS.flatMap((action) => keysOf(choice, action));
const everyKeyOnce = (choice: KeyChoice) => expect(new Set(all(choice)).size).toBe(all(choice).length);

describe('the keys', () => {
  it('are the usual ones until he chooses', () => {
    expect(ACTIONS.map((action) => ownKey({}, action))).toEqual(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyE', 'KeyR', 'KeyX', 'KeyC', 'KeyJ', 'KeyQ', 'KeyF']);
    expect(keysOf({}, 'dash')).toEqual(['Space', 'ShiftLeft', 'ShiftRight']);
    everyKeyOnce({});
    for (const code of all({})) expect(canBind(code), code).toBe(true);
  });

  it('change places when he takes one that is in use', () => {
    const bound = rebind({}, 'dash', 'KeyE');
    expect(bound).toEqual({ choice: { dash: 'KeyE', volley: 'Space' }, swapped: 'volley' });
    everyKeyOnce(bound!.choice);
    // And back again: nothing is left to keep.
    expect(rebind(bound!.choice, 'volley', 'KeyE')).toEqual({ choice: {}, swapped: 'dash' });
  });

  it('take the second key of another action without a word, and give it back', () => {
    const { choice, swapped } = rebind({}, 'cycleTarget', 'ShiftLeft')!;
    expect(swapped).toBeNull();
    expect(keysOf(choice, 'dash')).toEqual(['Space', 'ShiftRight']);
    everyKeyOnce(choice);
    expect(keysOf(rebind(choice, 'cycleTarget', 'KeyQ')!.choice, 'dash')).toHaveLength(3);
  });

  it('never leave an action without one, whatever he does', () => {
    const codes = [...all({}), 'KeyZ', 'KeyT', 'Numpad5', 'Comma'];
    let choice: KeyChoice = {};
    for (let i = 0; i < 600; i++) {
      choice = rebind(choice, ACTIONS[(i * 7) % ACTIONS.length], codes[(i * 31 + (i >> 3)) % codes.length])!.choice;
      everyKeyOnce(choice);
      expect(readKeys(JSON.parse(JSON.stringify(choice)))).toEqual(choice);
    }
  });

  it('leave alone those that menus and the browser need', () => {
    for (const code of ['Escape', 'Enter', 'Tab', 'KeyP', 'KeyM', 'KeyV', 'Digit1', 'F3', 'F5', 'Backquote', 'MetaLeft', 'ControlLeft', 'AltLeft', 'CapsLock', '', 'constructor']) expect(rebind({}, 'dash', code), code).toBeNull();
  });

  it('are the usual ones when what was kept makes no sense', () => {
    for (const kept of [null, 7, 'KeyE', [], { dash: 5 }, { jump: 'KeyZ' }, { dash: 'Escape' }, { dash: 'KeyE' }, { dash: 'KeyZ', volley: 'KeyZ' }]) expect(readKeys(kept)).toEqual({});
    expect(readKeys({ dash: 'KeyZ', jump: 'KeyT', wheel: 'KeyR' })).toEqual({ dash: 'KeyZ' });
  });

  it('are called what is written on them', async () => {
    expect(['KeyW', 'Space', 'ShiftRight', 'ArrowUp', 'Digit7', 'Numpad5', 'Semicolon'].map(nameOfKey)).toEqual(['W', 'Space', 'Shift', '↑', '7', 'Num 5', ';']);
    vi.stubGlobal('navigator', { keyboard: { getLayoutMap: async () => new Map([['KeyW', 'z'], ['Semicolon', 'm']]) } });
    await readLayout();
    expect(['KeyW', 'Semicolon', 'KeyE', 'Space'].map(nameOfKey)).toEqual(['Z', 'M', 'E', 'Space']);
    vi.stubGlobal('navigator', { keyboard: { getLayoutMap: () => Promise.reject(new Error('blocked')) } });
    await expect(readLayout()).resolves.toBeUndefined();
    vi.unstubAllGlobals();
    await readLayout();
    expect(nameOfKey('KeyW')).toBe('W');
  });
});
