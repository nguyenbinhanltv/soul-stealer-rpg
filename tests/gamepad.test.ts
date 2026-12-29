import { afterEach, describe, expect, it, vi } from 'vitest';
import { brandOf, leanOf, PAD, PadReader, type PadButton, type PadSource } from '../src/engine/gamepad';
import { InputController, type InputHandlers } from '../src/engine/input';

class FakePad {
  axes = [0, 0, 0, 0];
  down = new Set<PadButton>();
  mapping: GamepadMappingType = 'standard';
  connected = true;
  constructor(
    readonly index = 0,
    readonly id = 'Xbox Wireless Controller',
  ) {}
  get buttons() {
    const names = Object.entries(PAD) as [PadButton, number][];
    return Array.from({ length: 17 }, (_, i) => {
      const pressed = names.some(([name, at]) => at === i && this.down.has(name));
      return { pressed, touched: pressed, value: pressed ? 1 : 0 };
    });
  }
}

const readerOf = (...pads: FakePad[]) => new PadReader(() => pads as unknown as PadSource[]);

describe('a gamepad', () => {
  it('has a dead middle, and goes all the way before the very end', () => {
    expect(leanOf(0.12, -0.1)).toEqual({ x: 0, z: 0 });
    expect(leanOf(0, -0.96)).toEqual({ x: 0, z: -1 });
    const half = leanOf(0.4, 0.4);
    expect(half.x).toBeCloseTo(half.z, 9);
    expect(Math.hypot(half.x, half.z)).toBeGreaterThan(0.4);
    expect(Math.hypot(half.x, half.z)).toBeLessThan(0.6);
  });

  it('tells a press from a button that is still down', () => {
    const pad = new FakePad();
    const reader = readerOf(pad);
    pad.down.add('south');
    reader.poll();
    expect([reader.pressed('south'), reader.held('south')]).toEqual([true, true]);
    reader.poll();
    expect([reader.pressed('south'), reader.held('south')]).toEqual([false, true]);
    pad.down.clear();
    reader.poll();
    expect([reader.anyPressed, reader.held('south'), reader.active]).toEqual([false, false, false]);
  });

  it('walks with the cross as well as with the stick', () => {
    const pad = new FakePad();
    const reader = readerOf(pad);
    pad.down.add('left').add('up');
    reader.poll();
    expect([reader.x, reader.z]).toEqual([-1, -1]);
    pad.axes = [1, 0, 0, 0];
    pad.down.clear();
    reader.poll();
    expect([reader.x, reader.z]).toEqual([1, 0]);
  });

  it('looks about with the right stick, which does not walk', () => {
    const pad = new FakePad();
    const reader = readerOf(pad);
    pad.axes = [0, 0, -1, 0];
    reader.poll();
    expect([reader.x, reader.z, reader.lookZ, reader.active]).toEqual([0, 0, 0, true]);
    expect(reader.lookX).toBe(-1);
    pad.connected = false;
    reader.poll();
    expect([reader.lookX, reader.active]).toEqual([0, false]);
  });

  it('takes one step through a menu, then goes on after a while', () => {
    const pad = new FakePad();
    const reader = readerOf(pad);
    pad.axes = [0.1, 0.9, 0, 0];
    const steps: (string | null)[] = [];
    for (let i = 0; i < 40; i++) {
      reader.poll();
      steps.push(reader.walk(1 / 60));
    }
    expect(steps[0]).toBe('ArrowDown');
    const taken = steps.flatMap((step, i) => (step ? [i] : []));
    expect(taken).toHaveLength(3);
    expect(taken[1]).toBeGreaterThan(20);
    pad.axes = [0, 0, 0, 0];
    reader.poll();
    expect(reader.walk(1 / 60)).toBeNull();
  });

  it('is whichever was touched last, and says so when it is gone', () => {
    const first = new FakePad(0);
    const second = new FakePad(1, 'DualSense Wireless Controller (Vendor: 054c Product: 0ce6)');
    const reader = readerOf(first, second);
    reader.poll();
    expect(reader.connected).toBe(false);
    first.down.add('west');
    reader.poll();
    expect([reader.brand, reader.held('west')]).toEqual(['xbox', true]);
    first.down.clear();
    second.down.add('east');
    reader.poll();
    expect([reader.brand, reader.pressed('east')]).toEqual(['playstation', true]);
    second.connected = false;
    reader.poll();
    expect([reader.connected, reader.held('east'), reader.x, reader.z]).toEqual([false, false, 0, 0]);
  });

  it('is left alone if the browser does not know its layout', () => {
    const pad = new FakePad();
    pad.mapping = '';
    pad.down.add('south');
    const reader = readerOf(pad);
    reader.poll();
    expect([reader.connected, reader.anyPressed]).toEqual([false, false]);
    expect([brandOf('Sony Interactive DualShock 4'), brandOf('Pro Controller')]).toEqual(['playstation', 'xbox']);
  });
});

describe('the start button in a menu', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** What reaches an open menu that offers one primary button. */
  function start(className: string, inside = '') {
    const pad = new FakePad();
    const seen: string[] = [];
    const menu = Object.assign(new EventTarget(), {
      contains: () => false,
      matches: (selector: string) => className.split(' ').includes(selector.slice(1)),
      querySelector: (selector: string) =>
        ['.button--primary', inside].includes(selector) ? { click: () => seen.push('commit') } : null,
      click: () => seen.push('click'),
    });
    menu.addEventListener('keydown', (event) => seen.push((event as KeyboardEvent).key));
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('navigator', { getGamepads: () => [pad] });
    vi.stubGlobal('document', { querySelectorAll: () => [menu], activeElement: null });
    vi.stubGlobal(
      'KeyboardEvent',
      class extends Event {
        key: string;
        constructor(type: string, init: KeyboardEventInit) {
          super(type, init);
          this.key = init.key!;
        }
      },
    );
    const nothing = () => {};
    const handlers = { onPadPress: nothing, onDevice: nothing, onLook: nothing } as unknown as InputHandlers;
    const input = new InputController(new EventTarget() as HTMLElement, handlers);
    pad.axes = [0, 0, 0, 1];
    input.poll(1);
    pad.axes = [0, 0, 0, 0];
    seen.length = 0;
    pad.down.add('start');
    input.poll(1 / 60);
    input.poll(1 / 60);
    input.dispose();
    return seen;
  }

  it('goes on from the title and the pause', () => {
    expect(start('menu title')).toEqual(['commit']);
  });

  it('closes a page and never buys what it asks about', () => {
    expect(start('menu settings hub-sheet hub-page')).toEqual(['Escape']);
  });

  it('still answers the one question of a sheet that cannot be closed', () => {
    expect(start('menu settings hub-sheet')).toEqual(['commit']);
  });

  it('never deletes a fighter', () => {
    expect(start('menu title world-entry', '[data-erase]')).toEqual([]);
  });
});

describe('the shoulder buttons', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('turn to the group beside the one that is open, and throw nothing when the page closes', () => {
    const pad = new FakePad();
    const menu = Object.assign(new EventTarget(), { contains: () => false, matches: () => true, querySelector: () => null, click: () => {} });
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('navigator', { getGamepads: () => [pad] });
    vi.stubGlobal('document', { querySelectorAll: () => [menu], activeElement: null });
    const nothing = () => {},
      onGroup = vi.fn();
    const handlers = { onPadPress: nothing, onDevice: nothing, onLook: nothing, onGroup } as unknown as InputHandlers;
    const input = new InputController(new EventTarget() as HTMLElement, handlers);
    // A page that has just come up does not listen yet.
    pad.down.add('l1');
    input.poll(1 / 60);
    expect(onGroup).not.toHaveBeenCalled();
    pad.down.clear();
    input.poll(1);
    for (const button of ['r1', 'l1'] as const) {
      pad.down.add(button);
      input.poll(1 / 60);
      input.poll(1 / 60);
      pad.down.delete(button);
      input.poll(1 / 60);
    }
    expect(onGroup.mock.calls).toEqual([[1], [-1]]);
    pad.down.add('r1');
    input.poll(1 / 60);
    input.enabled = true;
    input.poll(1 / 60);
    expect(input.sample()).toMatchObject({ volley: false, volleyHeld: false });
    input.dispose();
  });
  it('go through what is offered in a fight with the cross, once for each press and only while it is', () => {
    const pad = new FakePad();
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('navigator', { getGamepads: () => [pad] });
    const nothing = () => {},
      onGroup = vi.fn();
    let offered = false;
    const handlers = { onPadPress: nothing, onDevice: nothing, onLook: nothing, onGroup, choosing: () => offered } as unknown as InputHandlers;
    const input = new InputController(new EventTarget() as HTMLElement, handlers);
    input.enabled = true;
    const tap = (button: 'left' | 'right' | 'up') => {
      pad.down.add(button);
      for (let i = 0; i < 3; i++) input.poll(1 / 60);
      pad.down.delete(button);
      input.poll(1 / 60);
    };
    tap('right');
    expect(onGroup).not.toHaveBeenCalled();
    offered = true;
    for (const button of ['right', 'left', 'up'] as const) tap(button);
    expect(onGroup.mock.calls).toEqual([[1], [-1]]);
    // Whoever keeps it down has still chosen once.
    pad.down.add('right');
    for (let i = 0; i < 120; i++) input.poll(1 / 60);
    expect(onGroup).toHaveBeenCalledTimes(3);
    input.dispose();
  });
  it('choose nothing with the stick, whoever runs at the other one before, during and after the pause', () => {
    const pad = new FakePad();
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('navigator', { getGamepads: () => [pad] });
    const nothing = () => {},
      onGroup = vi.fn();
    let offered = false;
    const handlers = { onPadPress: nothing, onDevice: nothing, onLook: nothing, onGroup, choosing: () => offered } as unknown as InputHandlers;
    const input = new InputController(new EventTarget() as HTMLElement, handlers);
    input.enabled = true;
    const run = (seconds: number) => {
      for (let i = 0; i < seconds * 60; i++) input.poll(1 / 60);
    };
    pad.axes[0] = 1;
    run(1);
    offered = true;
    run(5);
    // Let go in the middle of it, and pushed the other way at its very end.
    pad.axes[0] = 0;
    run(1);
    pad.axes[0] = -1;
    run(0.8);
    offered = false;
    run(1);
    expect(onGroup).not.toHaveBeenCalled();
    // He runs all the same.
    expect(input.sample().moveX).toBe(-1);
    input.dispose();
  });
});

describe('a page that is laid out for a gamepad', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  /** A menu while a gamepad is in hand, and what the page has been told to be laid out for. */
  function held() {
    vi.useFakeTimers();
    const pad = new FakePad();
    const page = new EventTarget();
    const told: (string | null)[] = [];
    vi.stubGlobal('window', page);
    vi.stubGlobal('navigator', { getGamepads: () => [pad] });
    vi.stubGlobal('document', { querySelectorAll: () => [], activeElement: null });
    const nothing = () => {},
      onPadLost = vi.fn();
    const handlers = { onPadPress: nothing, onDevice: (brand: string | null) => told.push(brand), onLook: nothing, onPadLost } as unknown as InputHandlers;
    const input = new InputController(new EventTarget() as HTMLElement, handlers);
    const move = (on: boolean) => {
      if (on) pad.down.add('down');
      else pad.down.clear();
      input.poll(1 / 60);
    };
    const send = (type: string, more: object, to: EventTarget = page) => to.dispatchEvent(Object.assign(new Event(type), more));
    const finger = { pointerType: 'touch' };
    /** A finger comes down on `what`, as the window hears of it. The end of it is sent to `what` alone. */
    const touch = (what: EventTarget) => page.dispatchEvent(Object.defineProperty(Object.assign(new Event('pointerdown'), finger), 'target', { value: what }));
    move(true);
    move(false);
    expect(told).toEqual(['xbox']);
    return { pad, input, told, move, send, touch, finger, onPadLost };
  }

  it('stays as it is under a finger, until its click has come', () => {
    const { told, send, touch, finger, input } = held(),
      button = new EventTarget();
    touch(button);
    vi.advanceTimersByTime(2000);
    expect(told).toEqual(['xbox']);
    send('pointerup', finger);
    send('touchend', { touches: [] }, button);
    expect(told).toEqual(['xbox']);
    vi.advanceTimersByTime(1000);
    expect(told).toEqual(['xbox', null]);
    input.dispose();
  });

  it('waits for the second of two quick taps, for the last of two fingers, and for one that scrolls', () => {
    const { told, send, touch, finger, input } = held(),
      button = new EventTarget(),
      list = new EventTarget();
    touch(button);
    send('touchend', { touches: [] }, button);
    vi.advanceTimersByTime(200);
    touch(list);
    touch(button);
    vi.advanceTimersByTime(1000);
    send('touchend', { touches: [{}] }, button);
    vi.advanceTimersByTime(1000);
    // The browser scrolls with the other from here on, and tells nothing more of it as a pointer.
    send('pointercancel', finger);
    vi.advanceTimersByTime(1000);
    expect(told).toEqual(['xbox']);
    send('touchend', { touches: [] }, list);
    vi.advanceTimersByTime(1000);
    expect(told).toEqual(['xbox', null]);
    input.dispose();
  });

  it('follows the gamepad again when the finger goes whose control has left the page', () => {
    const { told, send, touch, move, input } = held(),
      stick = new EventTarget();
    touch(stick);
    // He falls, and the stick goes from under his thumb. What is sent to it does not come to the window any more.
    send('touchend', { touches: [] }, stick);
    vi.advanceTimersByTime(1000);
    expect(told).toEqual(['xbox', null]);
    move(true);
    expect(told).toEqual(['xbox', null, 'xbox']);
    input.dispose();
  });

  it('waits for both fingers on one control, and says nothing more once the game is over', () => {
    const { told, send, touch, input } = held(),
      stick = new EventTarget();
    touch(stick);
    touch(stick);
    send('touchend', { touches: [{}] }, stick);
    vi.advanceTimersByTime(1000);
    expect(told).toEqual(['xbox']);
    send('touchcancel', { touches: [] }, stick);
    vi.advanceTimersByTime(1000);
    expect(told).toEqual(['xbox', null]);
    touch(stick);
    input.dispose();
    send('touchend', { touches: [] }, stick);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('stays as it is under a mouse button as well', () => {
    const { told, send, input } = held();
    send('pointerdown', { pointerType: 'mouse', buttons: 1 });
    vi.advanceTimersByTime(1000);
    expect(told).toEqual(['xbox']);
    send('pointerup', { pointerType: 'mouse', buttons: 0 });
    vi.advanceTimersByTime(1000);
    expect(told).toEqual(['xbox', null]);
    input.dispose();
  });

  it('learns from the next move of the mouse that a button went up behind a menu of the browser', () => {
    const { told, send, input } = held();
    send('pointerdown', { pointerType: 'mouse', buttons: 2 });
    vi.advanceTimersByTime(1000);
    expect(told).toEqual(['xbox']);
    send('pointermove', { pointerType: 'mouse', buttons: 0 });
    vi.advanceTimersByTime(300);
    send('pointermove', { pointerType: 'mouse', buttons: 0 });
    vi.advanceTimersByTime(100);
    expect(told).toEqual(['xbox', null]);
    input.dispose();
  });

  it('is not laid out for a gamepad that moves while a finger is down', () => {
    const { told, send, touch, move, input } = held(),
      button = new EventTarget();
    touch(button);
    send('touchend', { touches: [] }, button);
    vi.advanceTimersByTime(1000);
    touch(button);
    move(true);
    expect(told).toEqual(['xbox', null]);
    send('touchend', { touches: [] }, button);
    vi.advanceTimersByTime(1000);
    expect(told).toEqual(['xbox', null, 'xbox']);
    input.dispose();
  });

  it('does not stop the game for a gamepad that goes after he has touched the glass', () => {
    const { pad, send, finger, input, onPadLost } = held();
    send('pointerdown', finger);
    pad.connected = false;
    input.poll(1 / 60);
    expect(onPadLost).not.toHaveBeenCalled();
    input.dispose();
  });
});

describe('the select button', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('has a button of its own that does nothing else, in a fight and not in a menu', () => {
    const pad = new FakePad();
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('navigator', { getGamepads: () => [pad] });
    vi.stubGlobal('document', { querySelectorAll: () => [], activeElement: null });
    const nothing = () => {},
      onSelect = vi.fn();
    const handlers = { onPadPress: nothing, onDevice: nothing, onLook: nothing, onSelect } as unknown as InputHandlers;
    const input = new InputController(new EventTarget() as HTMLElement, handlers);
    const press = () => {
      pad.down.add('select');
      input.poll(1 / 60);
      input.poll(1 / 60);
      pad.down.clear();
      input.poll(1 / 60);
    };
    press();
    expect(onSelect).not.toHaveBeenCalled();
    input.enabled = true;
    const idle = JSON.stringify(input.sample());
    press();
    expect(onSelect).toHaveBeenCalledOnce();
    expect(JSON.stringify(input.sample())).toBe(idle);
    input.dispose();
  });
  it('may do nothing at all', () => {
    const pad = new FakePad();
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('navigator', { getGamepads: () => [pad] });
    const handlers = { onPadPress: () => {}, onDevice: () => {} } as unknown as InputHandlers;
    const input = new InputController(new EventTarget() as HTMLElement, handlers);
    input.enabled = true;
    pad.down.add('select');
    expect(() => input.poll(1 / 60)).not.toThrow();
    input.dispose();
  });
});
