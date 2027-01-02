/** The plain blows of a match take turns from side to side, see render/worldTurns.ts. */
import { expect, it } from 'vitest';
import type { Effect, Frame, Pose } from '../../src/world/protocol';
import { Turns } from '../../src/render/worldTurns';

const ronin = (more: Partial<Pose> = {}): Pose => ({ id: 'me', kind: 'ronin', x: 0, z: 0, face: 0, hp: 100, maxHp: 100, anim: 'slash_1', until: 0, warn: 0, ...more }) as Pose;
const blow = (strikes: number, more: Partial<Pose> = {}) => ronin({ warn: strikes, until: strikes + 20, ...more });
const swing = (more: Partial<Effect> = {}): Effect => ({ type: 'swing', amount: 1, x: 0, z: 0, to: { x: 0, z: 2 }, ...more });
const frame = (tick: number, ...events: Effect[]) => ({ op: 'frame', tick, events, duel: { opponents: ['foe'] } }) as unknown as Frame;

it('shows the second of two blows that follow each other from the other side, and the third as the first', () => {
  const turns = new Turns();
  expect([50, 110, 170].map((strikes) => turns.shown(blow(strikes), strikes - 40).anim)).toEqual(['slash_1', 'slash_2', 'slash_1']);
});
it('keeps to it until the blow is over', () => {
  const turns = new Turns();
  turns.shown(blow(50), 10);
  for (const [tick, warn] of [[70, 110], [109, 110], [111, 0], [129, 0]]) expect(turns.shown(blow(110, { warn }), tick).anim).toBe('slash_2');
});
it('has the blow that his own page begins ahead of the region from the side it will come from', () => {
  const turns = new Turns();
  expect(turns.shown(ronin({ until: 77 }), 5).anim).toBe('slash_1');
  turns.shown(blow(50), 10);
  expect(turns.shown(ronin({ until: 99 }), 65).anim).toBe('slash_2');
  expect(turns.shown(blow(110), 66).anim).toBe('slash_2');
});
it('takes the blow that his own page winds up and the one of the region for the same', () => {
  const turns = new Turns();
  for (const [strikes, side] of [[50, 'slash_1'], [110, 'slash_2'], [170, 'slash_1']] as const)
    for (const off of [-8, -7, 0, 0]) expect(turns.shown(blow(strikes + off), strikes - 40).anim).toBe(side);
});
it('begins anew after a while, and for everybody by himself', () => {
  const turns = new Turns();
  turns.shown(blow(50), 10);
  expect(turns.shown(blow(60, { id: 'foe' }), 20).anim).toBe('slash_1');
  expect(turns.shown(blow(260), 200).anim).toBe('slash_1');
});
it('calls the blow of the region by the same number, and nothing else', () => {
  const turns = new Turns(),
    foe = blow(0, { id: 'foe', x: 0.5, z: 2 });
  for (const strikes of [50, 110]) turns.shown(blow(strikes), strikes - 40);
  for (const strikes of [52, 112]) turns.shown({ ...foe, warn: strikes, until: strikes + 20 }, strikes - 40);
  const heard = (tick: number, e: Effect) => turns.receive(frame(tick, e), 'me', [ronin(), foe])[0].amount;
  expect(heard(110, swing())).toBe(2);
  expect(heard(112, swing({ remote: true, hostile: true, x: 0.5, z: 2 }))).toBe(2);
  // Somebody else, another time, or another form.
  expect(heard(112, swing({ remote: true, x: 9, z: 9 }))).toBe(1);
  expect(heard(50, swing())).toBe(1);
  expect(heard(110, swing({ form: 'wide' }))).toBe(1);
  expect(heard(110, { ...swing(), type: 'hit' })).toBe(1);
});
it('takes no note of anybody by only asking how he is known', () => {
  const turns = new Turns();
  for (const strikes of [50, 110]) expect(turns.known(blow(strikes), strikes - 40).anim).toBe('slash_1');
  expect(turns.receive(frame(110, swing()), 'me', [ronin()])[0].amount).toBe(1);
});
it('leaves alone whatever is no plain blow of somebody who plays', () => {
  const turns = new Turns();
  turns.shown(blow(50), 10);
  for (const a of [blow(110, { anim: 'cast' }), blow(110, { kind: 'brute' as Pose['kind'] })]) expect(turns.shown(a, 70)).toBe(a);
});
