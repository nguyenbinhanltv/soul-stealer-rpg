import { expect, it } from 'vitest';
import { BARRED } from '../src/audio/cues';
import { refusalOf } from '../src/engine/fighters';
import { flags, type Flags } from '../src/flags';
import { WHEEL } from '../src/game/config';
import { looks } from '../src/ui/crafts';
import { Field, only } from './field';

/** A quiet pond with somebody to throw at, a fan of three and so much fervor. */
function prepare(fervor: number): Field {
  const field = new Field();
  field.arm(['slash', 2], ['pierce', 1], ['crush', 2]);
  field.sheathe();
  field.state.soul.fervor = fervor;
  field.dummy('brute', 0, 8);
  field.tap();
  return field;
}
const E = (field: Field) => refusalOf(field.state, 'e');
const R = (field: Field) => refusalOf(field.state, 'r');
/** Whether a press brings anything about before the rules forget it. */
const throws = (field: Field) => only(field.run(0.25, { volley: true }), 'volleyLaunch').length > 0;
const forms = (field: Field) => only(field.run(0.25, { wheel: true }), 'wheelForm').length > 0;

it('says that fervor is short as long as the wheel cannot be formed', () => {
  const cold = prepare(WHEEL.lapses - 0.05);
  expect([E(cold), R(cold)]).toEqual([null, 'heat']);
  expect(forms(cold)).toBe(false);
  const warm = prepare(WHEEL.ready + 0.2);
  expect(R(warm)).toBeNull();
  expect(forms(warm)).toBe(true);
  // From now on both keys let it go.
  expect([E(warm), R(warm)]).toEqual([null, null]);
});

it('says that the blades rest, but not while a press brings them home or is kept until they are ready', () => {
  const field = prepare(0);
  expect(E(field)).toBeNull();
  expect(throws(field)).toBe(true);
  expect(E(field)).toBeNull();
  let waited = 0;
  while (field.state.volley.phase !== 'cooldown' && waited++ < 1200) field.tap();
  expect(field.state.volley.phase).toBe('cooldown');
  expect(E(field)).toBe('rest');
  expect(throws(field)).toBe(false);
  while (E(field) === 'rest' && waited++ < 2400) field.tap();
  // The press that is no longer refused comes to something, if he holds on to it for the rest of the time.
  expect(only(field.run(0.4, { volley: true }), 'volleyLaunch')).not.toHaveLength(0);
});

it('leaves his Q alone, and is silent once the switch is shut', () => {
  const field = prepare(0);
  expect(refusalOf(field.state, 'q')).toBeNull();
  const open = flags as Flags;
  open.refusals = false;
  try {
    expect([E(field), R(field)]).toEqual([null, null]);
  } finally {
    open.refusals = true;
  }
});

it('has the words of the open world for it, and a knock that comes from nowhere and is lower than the music', () => {
  expect(looks.sword.reasons.heat).toBe('world.noHeat');
  expect(BARRED.x).toBeUndefined();
  expect(BARRED.rate).toBeLessThan(1);
});
