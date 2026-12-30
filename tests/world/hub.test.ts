import { describe, expect, it } from 'vitest';
import { bearing, incoming, injury, targets, response } from '../../src/ui/worldHud';
import { HZ, type Frame, type Pose } from '../../src/world/protocol';
import { freshHero } from '../../src/world/build';
import { pt, distance } from '../../src/world/shore';
import { Notes, REFUSED } from '../../src/ui/notes';

const fighter = (id: string, kind: Pose['kind'], x = 0): Pose => ({
  id,
  kind,
  x,
  z: 0,
  hp: 50,
  max: 100,
  name: id,
  face: 0,
  warn: 0,
  anim: 'idle',
  until: 0,
  style: '',
  radius: 3,
});
const self = { ...fighter('player', 'ronin'), z: 2 };
const frame = { tick: 12, combat: true, events: [] } as unknown as Frame;
describe('World HUD', () => {
  it('uses geometry and only aimed wisps, never a friendly animation', () => {
    const a = { ...fighter('m2', 'brute'), warn: 27 };
    expect(incoming([a], frame, self)).toBe(true);
    expect(incoming([{ ...a, face: Math.PI }], frame, self)).toBe(false);
    expect(incoming([a], { ...frame, tick: 27 }, self)).toBe(false);
    expect(incoming([{ ...a, kind: 'ronin' }], frame, self)).toBe(false);
    const wisp = { ...a, kind: 'wisp' as const };
    expect(incoming([wisp], frame, self)).toBe(false);
    expect(incoming([wisp], { ...frame, aimed: ['m2'] }, self)).toBe(true);
  });
  it('does not exchange names and health when the chamber changes packet order', () => {
    const west = { ...fighter('m9', 'warden'), name: 'Hộ đăng tây', hp: 41 };
    const east = { ...fighter('m10', 'brute'), name: 'Hộ đăng đông', hp: 19 };
    const run = { ...frame, run: {} as Frame['run'] };
    expect(targets([east, self, west], run, self)).toEqual([west, east]);
    expect(targets([{ ...west, hp: 0 }, east], run, self)).toEqual([east]);
  });
  it('holds the nearer target through small differences and clears it out of combat', () => {
    const a = fighter('m1', 'husk', 1),
      b = fighter('m2', 'brute', 1.1);
    expect(targets([a, b], frame, self, b.id)).toEqual([b]);
    expect(targets([a, b], { ...frame, combat: false }, self)).toEqual([]);
    expect(targets([a, { ...b, x: 10 }], frame, self, b.id)).toEqual([a]);
  });
  it('retains local damage for a moment, including hits above the low threshold', () => {
    const hit = { type: 'hit' as const, hurt: true, amount: 38, x: 1, z: 1 };
    const mark = injury({ ...frame, events: [hit, { ...hit, remote: true }, { ...hit, hurt: false }] });
    expect(mark?.amount).toBe(38);
    expect(injury({ ...frame, tick: frame.tick + HZ }, mark)).toBe(mark);
    expect(injury({ ...frame, tick: frame.tick + 2 * HZ }, mark)).toBeUndefined();
    expect(injury(frame)).toBeUndefined();
  });
  it('does not offer a special art when it is closed', () => {
    expect(response(freshHero('An'), { ...frame, turn: 30, chase: 30 }, self)).toBeUndefined();
  });
  it('keeps a pin inside the compass and leaves the original point alone', () => {
    const to = pt(36, 48);
    expect(distance(pt(0, 0), bearing(pt(0, 0), to))).toBeCloseTo(29);
    expect(bearing(to, to)).toEqual(pt(0, 0));
    expect(to).toEqual(pt(36, 48));
  });
  it('does not restart the notice when the same refusal arrives again', () => {
    let shown = 0;
    const notes = new Notes(() => shown++);
    notes.add('Thiếu tro', REFUSED);
    notes.add('Thiếu tro', REFUSED);
    expect(shown).toBe(1);
    notes.dispose();
  });
});
