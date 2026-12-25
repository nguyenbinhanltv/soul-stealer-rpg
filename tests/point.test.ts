import { describe, expect, it } from 'vitest';
import { BLADES, PLAYER, POINT, TICK, UNDOING, VOLLEY } from '../src/game/config';
import type { BladeArchetype, BladeTier } from '../src/game/types';
import { Field, only } from './field';

const HOLD = { volley: true, volleyHeld: true };
const HELD = { volleyHeld: true };

/** Three blades that do not merge, and his sword at rest. */
function armed(...blades: readonly (readonly [BladeArchetype, BladeTier])[]): Field {
  const field = new Field();
  field.arm(...(blades.length > 0 ? blades : ([['slash', 1], ['pierce', 1], ['crush', 1]] as const)));
  field.sheathe();
  return field;
}

/** Holds on until every blade has its mark. */
function pointAll(field: Field) {
  const events = field.tap(HOLD);
  events.push(...field.until(() => field.state.blades.every(({ markId }) => markId !== 0), 3, HELD));
  return events;
}

describe('sword fingers', () => {
  it('leave a tap alone, however slow the finger', () => {
    const flights = [0, POINT.after - 3 * TICK].map((seconds) => {
      const field = armed();
      field.dummy('brute', 0, 8);
      const events = [...field.tap(HOLD), ...field.run(seconds, HELD), ...field.run(2.5 - seconds)];
      expect(only(events, 'mark')).toHaveLength(0);
      return events.filter(({ type }) => type === 'bladeLaunch' || type === 'hit' || type === 'bladeImpact');
    });
    expect(flights[0].length).toBeGreaterThan(5);
    expect(flights[1]).toEqual(flights[0]);
  });

  it('mark one foe after another, and hold the blades until he lets go', () => {
    const field = armed();
    const foes = [[-4, 5], [0, 7], [4, 5]].map(([x, z]) => field.dummy('husk', x, z));
    const at: number[] = [];
    let events = field.tap(HOLD);
    for (let i = 1; i < 90; i++) {
      const now = field.tap(HELD);
      if (only(now, 'mark').length > 0) at.push(i * TICK);
      events = events.concat(now);
    }
    const marks = only(events, 'mark');
    expect(new Set(marks.map(({ enemyId }) => enemyId))).toEqual(new Set(foes.map(({ id }) => id)));
    expect(marks.map(({ order }) => order)).toEqual([0, 1, 2]);
    expect(at[0]).toBeCloseTo(POINT.after, 1);
    expect(at[2] - at[0]).toBeCloseTo(2 * POINT.gap, 1);
    expect(only(events, 'bladeLaunch')).toHaveLength(0);
    expect(field.state.volley.phase).toBe('pointing');
    expect(field.state.player.action).toBe('point');

    const after = [...field.tap(), ...field.run(1.6)];
    expect(only(after, 'loosed')).toEqual([{ type: 'loosed', count: 3 }]);
    expect(only(after, 'bladeLaunch')).toHaveLength(3);
    expect(new Set(only(after, 'markStruck').map(({ enemyId }) => enemyId)).size).toBe(3);
    expect(field.state.blades.every(({ markId }) => markId === 0)).toBe(true);
  });

  it('make the blow heavier, once, and only on the one who bears the mark', () => {
    const field = armed(['pierce', 1]);
    const target = field.dummy('brute', 0, 7);
    pointAll(field);
    expect(field.state.blades[0].markId).toBe(target.id);
    // He steps in between.
    const other = field.dummy('brute', 0, 3.5);
    const events = [...field.tap(), ...field.until(() => field.state.volley.phase === 'ready')];
    const hits = only(events, 'hit');
    const plain = BLADES.pierce.damage;
    expect(hits.find(({ enemyId, source }) => enemyId === other.id && source === 'pierce')).toMatchObject({ damage: plain, crit: false });
    expect(hits.find(({ enemyId, source }) => enemyId === target.id && source === 'pierce')).toMatchObject({ damage: Math.round(plain * POINT.force), crit: true });
    expect(hits.filter(({ source }) => source === 'recall').every(({ crit }) => !crit)).toBe(true);
    expect(only(events, 'markStruck')).toMatchObject([{ enemyId: target.id }]);
  });

  it('give every blade the foe it undoes', () => {
    const field = armed();
    const foes = { slash: field.dummy('husk', 3, 6), pierce: field.dummy('wisp', -3, 6), crush: field.dummy('brute', 0, 8) };
    pointAll(field);
    for (const { archetype, markId } of field.state.blades) {
      expect(UNDOING[foes[archetype].kind].by).toBe(archetype);
      expect(markId).toBe(foes[archetype].id);
    }
  });

  it('share one foe if there is only one', () => {
    const field = armed();
    const { id } = field.dummy('brute', 2, 6);
    pointAll(field);
    expect(field.state.blades.map(({ markId }) => markId)).toEqual([id, id, id]);
  });

  it('slow his step and stay his sword', () => {
    const field = armed();
    field.tap({ toggleAuto: true });
    field.dummy('brute', 0, 2.4);
    field.tap(HOLD);
    const events = field.run(1, { ...HELD, moveX: 1 });
    const { vx, vz } = field.state.player;
    expect(Math.hypot(vx, vz)).toBeCloseTo(PLAYER.speed * 0.6, 1);
    expect(only(events, 'slash')).toHaveLength(0);
    field.dummy('brute', field.state.player.x, field.state.player.z + 2);
    expect(only(field.run(1), 'slash').length).toBeGreaterThan(0);
  });

  it('do not hold them for ever', () => {
    const field = armed();
    field.dummy('brute', 0, 7);
    const events = [...field.tap(HOLD), ...field.run(POINT.after + POINT.most + 0.5, HELD)];
    expect(only(events, 'loosed')).toHaveLength(1);
    expect(only(events, 'bladeLaunch')).toHaveLength(3);
    // The key is still down, but it takes a new press to throw them again.
    expect(only(field.run(8, HELD), 'volleyLaunch')).toHaveLength(0);
  });

  it('let them go when he dashes or is struck', () => {
    for (const hurt of [false, true]) {
      const field = armed();
      field.dummy('brute', 0, 7);
      pointAll(field);
      if (hurt) field.state.player.action = 'hurt';
      const events = field.tap(hurt ? HELD : { ...HELD, dash: true });
      expect(only(events, 'loosed')).toHaveLength(1);
      expect(field.state.player.action).toBe(hurt ? 'hurt' : 'dash');
      expect(only(field.run(1.5, HELD), 'markStruck')).toHaveLength(3);
    }
  });

  it('pass a mark on when its bearer dies, and wait while there is nobody', () => {
    const field = armed(['pierce', 1]);
    const first = field.dummy('husk', 0, 6);
    pointAll(field);
    const second = field.dummy('husk', 1.5, 7);
    Object.assign(first, { anim: 'death', animTime: 0, animDuration: 1, hp: 0 });
    field.run(0.1, HELD);
    expect(field.state.blades[0].markId).toBe(second.id);
    field.state.enemies.length = 0;
    field.run(0.3, HELD);
    expect(field.state.blades[0].markId).toBe(0);
    const third = field.dummy('husk', -2, 5);
    field.run(0.1, HELD);
    expect(field.state.blades[0].markId).toBe(third.id);
  });

  it.each(['peacock', 'bell', 'geese'] as const)('send each blade its own way out of the %s', (id) => {
    const field = armed();
    field.until(() => field.state.formation.id === id, 3, { formation: field.state.formation.id !== id });
    field.run(1);
    const foes = [[-5, 3], [0, 8], [5, 3]].map(([x, z]) => field.dummy('husk', x, z));
    pointAll(field);
    const events = [...field.tap(), ...field.until(() => field.state.volley.phase === 'ready')];
    expect(new Set(only(events, 'markStruck').map(({ enemyId }) => enemyId))).toEqual(new Set(foes.map((foe) => foe.id)));
    expect(field.state.volley.cooldownLeft).toBe(0);
    // The next one is the formation's own again.
    const next = field.tap({ volley: true });
    expect(only(next, 'volleyLaunch')).toHaveLength(1);
    expect(only(field.run(VOLLEY.aimTime + 0.5), 'bladeLaunch')).toHaveLength(3);
  });

  it('go ahead without a mark where nobody is', () => {
    const field = armed();
    const events = [...field.tap(HOLD), ...field.run(0.8, HELD), ...field.run(1)];
    expect(only(events, 'mark')).toHaveLength(0);
    expect(only(events, 'loosed')).toEqual([{ type: 'loosed', count: 0 }]);
    expect(only(events, 'bladeLaunch')).toHaveLength(3);
  });
});
