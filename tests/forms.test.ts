import { describe, expect, it } from 'vitest';
import { FORMS, SLASH, TICK, TOSS } from '../src/game/config';
import { fireBolt } from '../src/game/hazards';
import type { PlayerInput } from '../src/game/types';
import type { World } from '../src/game/world';
import { Field, only } from './field';

/** He looks along +Z, and his next cut is the third. */
function third(field = new Field()): Field {
  Object.assign(field.state.player, { facing: 0, comboLeft: 1, nextCombo: 2, home: false });
  field.sheathe();
  return field;
}
const cut = (field: Field, step: Partial<PlayerInput> = {}) => {
  const events = [...field.tap({ slash: true, ...step }), ...field.run(SLASH.duration[2] + 0.05, step)];
  return { events, slash: only(events, 'slash')[0]!, hits: only(events, 'hit').filter(({ source }) => source === 'katana') };
};

describe('the three forms of the third cut', () => {
  it('follow his step, seen from whom he cuts', () => {
    const steps = [
      [{}, 'fall'],
      [{ moveZ: 1 }, 'thrust'],
      [{ moveZ: -1 }, 'whirl'],
      [{ moveX: 1 }, 'rise'],
      [{ moveX: -1 }, 'rise'],
      [{ moveX: 0.5, moveZ: 0.8 }, 'thrust'],
    ] as const;
    for (const [step, form] of steps) {
      const field = third();
      field.dummy('brute', 0, 2.4);
      expect(cut(field, step).slash).toMatchObject({ combo: 2, form });
    }
  });

  it('leave the first two cuts and the drawn one alone', () => {
    const field = third();
    field.state.player.nextCombo = 1;
    field.dummy('brute', 0, 2.4);
    expect(cut(field, { moveZ: 1 }).slash).toMatchObject({ combo: 1, form: 'fall', range: SLASH.range });
    Object.assign(field.state.player, { home: true, comboLeft: 1, nextCombo: 2, x: 0, z: 0 });
    expect(cut(field, { moveZ: 1 }).slash).toMatchObject({ drawn: true, form: 'fall' });
  });

  it('a thrust carries him in and goes through everyone in a line, and nobody beside it', () => {
    const field = third();
    const line = [2.4, 3.6, 4.8].map((z) => field.dummy('brute', 0, z));
    const beside = field.dummy('brute', 2.4, 2.4);
    const { hits } = cut(field, { moveZ: 1 });
    expect(hits.map(({ enemyId }) => enemyId).sort()).toEqual(line.map(({ id }) => id).sort());
    expect(beside.hp).toBe(beside.maxHp);
  });

  it('a thrust stops short of whom it is meant for', () => {
    const field = third();
    const { player } = field.state;
    const brute = field.dummy('brute', 0, 2);
    field.tap({ slash: true, moveZ: 1 });
    field.until(() => player.slashLanded, 1, { moveZ: 1 });
    expect(player.z).toBeGreaterThan(0.3);
    expect(brute.z - player.z - brute.radius).toBeGreaterThan(0.2);
  });

  it('a whirl takes him back and reaches those behind him', () => {
    const field = third();
    field.dummy('brute', 0, 2);
    const behind = field.dummy('brute', 0, -3.6);
    const { hits } = cut(field, { moveZ: -1 });
    expect(hits.some(({ enemyId }) => enemyId === behind.id)).toBe(true);
    expect(field.state.player.z).toBeLessThan(-0.7);
  });

  it('a rising cut throws the light ones up, and they come down where the water is', () => {
    const field = third();
    const husk = field.dummy('husk', 0, 1.6);
    const brute = field.dummy('brute', 0.9, 1.9);
    let top = 0;
    const events = [...field.tap({ slash: true, moveX: 1 })];
    for (let t = 0; t < 1.2; t += TICK) {
      events.push(...field.run(TICK, { moveX: t < 0.4 ? 1 : 0 }));
      top = Math.max(top, husk.y);
    }
    expect(only(events, 'tossed').map(({ enemyId }) => enemyId)).toEqual([husk.id]);
    expect(only(events, 'landed')).toMatchObject([{ enemyId: husk.id, alive: true }]);
    expect(top).toBeCloseTo(TOSS.height, 1);
    expect(husk).toMatchObject({ y: 0, thrown: 0 });
    expect(brute.y).toBe(0);
  });

  it('somebody who has flinched at the cuts before is thrown all the same, but not twice in a row', () => {
    const field = third();
    const husk = field.dummy('husk', 0, 1.6);
    const elite = field.dummy('husk', 0.8, 1.6);
    elite.trait = 'volatile';
    husk.steadyLeft = 1;
    const again = () => {
      Object.assign(field.state.player, { x: 0, z: 0, facing: 0, comboLeft: 1, nextCombo: 2, home: false });
      Object.assign(husk, { x: 0, z: 1.6 });
      Object.assign(elite, { x: 0.8, z: 1.6 });
      return only([...cut(field, { moveX: 1 }).events, ...field.run(0.6)], 'tossed').map(({ enemyId }) => enemyId);
    };
    expect(again()).toEqual([husk.id]);
    expect(again()).toEqual([]);
    field.run(TOSS.rest);
    expect(again()).toEqual([husk.id]);
  });

  it('whoever dies in the air still comes down', () => {
    const field = third();
    const husk = field.dummy('husk', 0, 1.6);
    field.tap({ slash: true, moveX: 1 });
    field.until(() => husk.y > 0.8, 1, { slash: true });
    husk.hp = 1;
    field.until(() => husk.anim === 'death', 1, { slash: true });
    expect(husk.y).toBeGreaterThan(0);
    expect(only(field.run(0.6), 'landed')).toMatchObject([{ enemyId: husk.id, alive: false }]);
  });

  /** Fire from behind him, this many seconds away. */
  const shoot = (field: Field, seconds: number) => {
    const { state } = field;
    fireBolt({ state, lastId: 9e5 } as World, { id: 9e5 }, 'wisp', state.player.x, 1.15, state.player.z - 6 * seconds, 0, 6, 0.28, 9);
  };

  it('a whirl turns fire from every side', () => {
    const field = third();
    const { player } = field.state;
    field.dummy('brute', 0, 2);
    shoot(field, 0.4);
    // The key has been down for a while, so he does not mean the fire.
    player.slashHeld = true;
    const { events, slash } = cut(field, { moveZ: -1 });
    expect(slash.form).toBe('whirl');
    expect(only(events, 'boltTurned')).toHaveLength(1);
    expect(player.hp).toBe(player.maxHp);
  });

  it('he waits for fire that he means to turn, and cannot step while hands hold him', () => {
    const field = third();
    shoot(field, 0.4);
    const { events, slash } = cut(field, { moveZ: -1 });
    expect(slash.form).toBe('fall');
    expect(only(events, 'boltTurned')).toHaveLength(1);

    const held = third();
    const ghost = held.dummy('mada', 0, 1.4);
    Object.assign(ghost, { anim: 'stagger', animDuration: 9 });
    held.state.player.heldBy = ghost.id;
    expect(cut(held, { moveZ: -1 }).slash.form).toBe('fall');
  });

  it('none of them strikes a single foe harder than the cut from above', () => {
    const { fall, ...others } = FORMS;
    for (const form of Object.values(others)) {
      expect(form.damage).toBeLessThan(fall.damage);
      expect(form.damage).toBeGreaterThan(fall.damage * 0.8);
    }
  });
});
