import { expect, it, vi } from 'vitest';
import { encodeFrame, decodeFrame } from '../../src/world/wire';
import { freshHero } from '../../src/world/build';
import { Zone } from '../../src/world/zone';
import { Interest } from '../../server/world/interest';
import type { Effect } from '../../src/world/protocol';
import { WorldLink, serverNow } from '../../src/net/world';
import recorded from '../fixtures/world/frames.json';

it('round-trips compact frames including zero-damage parries and attribute changes at the map edges', () => {
  const z = new Zone('shore', 'frames'),
    p = z.join('p', freshHero('Trúc')),
    s = new Interest();
  const first = s.frame(z, p, 9);
  first.motion = [
    [0, -15400, 11200, -314, 70001, 'guard', 1234567, 987654, 3.5],
    [455, 0, 1, 2, 3, 'idle', 0, 0, 0],
  ];
  first.events = [
    { type: 'parry', amount: 0, x: -50.5, z: 30 },
    { type: 'cast', family: 'crush', x: 0, z: 0, to: { x: -10.12, z: 0 } },
    { type: 'hit', amount: 12, x: -1, z: 0, hurt: true, remote: true },
    { type: 'bolt', x: 2, z: 1, amount: 64777 },
    { type: 'fall', x: 2, z: 1, to: { x: 0, z: 0 } },
  ];
  const bytes = encodeFrame(first);
  if (typeof bytes === 'string') throw Error('expected binary');
  const packet = new Uint8Array(28 + bytes.byteLength);
  packet.set(bytes, 20);
  expect(decodeFrame(packet.subarray(20, 20 + bytes.byteLength))).toEqual(first);
  expect(() => decodeFrame(bytes.subarray(0, -1))).toThrow();
  first.tick = 2 ** 32;
  expect(JSON.parse(encodeFrame(first) as string)).toEqual(first);
});
it('knows every kind of event there is', () => {
  // The compiler asks for a new kind here, and the page would draw nothing for one that wire.ts does not list.
  const kinds: Record<Effect['type'], true> = {
    ...{ hit: true, heal: true, cast: true, parry: true, dash: true, soul: true, swing: true, fall: true, death: true, bolt: true },
    ...{ rush: true, palm: true, ascend: true, pulse: true, fade: true, shield: true, broken: true, act: true },
  };
  const z = new Zone('shore', 'kinds'),
    f = new Interest().frame(z, z.join('p', freshHero('Trúc')), 9);
  f.events = (Object.keys(kinds) as Effect['type'][]).map((type) => ({ type, x: 1, z: 2 }));
  expect(decodeFrame(encodeFrame(f) as Uint8Array).events).toEqual(f.events);
});
/** Frames of an array master who draws while a fighter beside her dashes out of his own rush: how it begins, how the rush is
 * broken off, and the first beat of the circle. Those of version 2 were written by the server from before there was a third. */
it.each([2, 3] as const)('writes and reads version %i byte for byte as it was recorded', (v) => {
  for (const { bytes, frame } of recorded[`v${v}`]) {
    const read = decodeFrame(new Uint8Array(Buffer.from(bytes, 'base64')));
    expect(JSON.parse(JSON.stringify(read))).toEqual(frame);
    expect(Buffer.from(encodeFrame(read) as Uint8Array).toString('base64')).toBe(bytes);
  }
  const told = recorded[`v${v}`].flatMap((r) => r.frame.events as Partial<Effect>[]).filter((e) => e.skill);
  expect(told.length > 0).toBe(v === 3);
});
it('refuses a frame of version 3 that is cut off or names a skill it does not list', () => {
  const whole = new Uint8Array(Buffer.from(recorded.v3[0].bytes, 'base64'));
  // One row less than it promises, and any other length.
  for (const n of [1, 13, 14]) expect(() => decodeFrame(whole.subarray(0, -n)), String(n)).toThrow('Invalid world frame');
  const wrong = whole.slice();
  wrong[wrong.length - 11] = 9;
  expect(() => decodeFrame(wrong)).toThrow('Invalid world frame');
});
it('always re-sends a complete state at 2s intervals even after a restore between frame boundaries', () => {
  const z = new Zone('shore', 'clock'),
    p = z.join('p', freshHero('Hạ')),
    s = new Interest();
  z.t = 19;
  expect(s.frame(z, p, 0).full).toBe(true);
  for (let i = 1; i <= 60; i++) {
    z.t += 4;
    expect(s.frame(z, p, i).full).toBe(i % 30 === 0);
  }
});
it('counts waits on the clock of the server, whatever the clock of the device says', () => {
  const sockets: Partial<WebSocket>[] = [];
  const now = vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
  vi.stubGlobal('window', { addEventListener() {}, setTimeout() {} });
  vi.stubGlobal('location', { href: 'http://localhost/', protocol: 'http:' });
  const Socket = class {
    static OPEN = 1;
    close() {}
    constructor() {
      sockets.push(this);
    }
  };
  vi.stubGlobal('WebSocket', Socket);
  try {
    const link = new WorldLink(
      () => {},
      () => {},
    );
    link.connect();
    const welcome = (at?: number) =>
      sockets[0].onmessage!.call(
        null as never,
        { data: JSON.stringify({ op: 'welcome', me: 'a', epoch: 'e', hero: freshHero('An'), at }) } as MessageEvent,
      );
    welcome(700_000);
    expect(serverNow()).toBe(700_000);
    now.mockReturnValue(1_005_000);
    expect(serverNow()).toBe(705_000);
    // The release before this one sends no time.
    welcome();
    expect(serverNow()).toBe(705_000);
    link.dispose();
  } finally {
    now.mockRestore();
    vi.unstubAllGlobals();
  }
});
