import { describe, expect, it } from 'vitest';
import { ENEMIES, ISSEN, LAST, TICK } from '../src/game/config';
import type { EnemyKind } from '../src/game/types';
import type { Enemy } from '../src/game/world';
import { Field, only, sum } from './field';

const LORDS = ['warden', 'rival', 'dragon', 'giant', 'fox'] as const;
const FORWARD = { dash: true, moveZ: 1 };

/** A lord ahead of the ronin whose strength the next cut has spent. The giant has a place of his own, and lays down his head in front of it. */
function humble(kind: EnemyKind = 'warden', away = 3) {
  const field = new Field();
  field.sheathe();
  const lord = field.dummy(kind, 0, away, 1);
  const { player } = field.state;
  Object.assign(player, { x: lord.x, z: lord.z - lord.radius - 1.2, facing: 0 });
  const events = field.until(() => lord.kneels > 0, 4, { slash: true });
  Object.assign(player, { x: lord.x, z: kind === 'giant' ? lord.z + away : 0, vx: 0, vz: 0 });
  field.until(() => player.action === 'idle');
  return { field, lord, player, events, forward: { dash: true, moveZ: Math.sign(lord.z - player.z) } };
}

const spend = (field: Field, lord: Enemy) => field.until(() => lord.anim === 'death', LAST.waits + 1);

describe('The last stroke', () => {
  it('is what every lord waits for on his knees, once his strength is spent', () => {
    for (const kind of LORDS) {
      const { field, lord, events } = humble(kind);
      expect(only(events, 'kneel')).toMatchObject([{ enemyId: lord.id, kind, seconds: LAST.waits }]);
      expect(only(events, 'kill')).toHaveLength(0);
      expect(lord.anim).toBe('stagger');
      const later = field.run(1);
      expect(lord.anim).toBe('stagger');
      expect(only(later, 'enemyWindup')).toHaveLength(0);
    }
  });

  it('is a dash through him from further away than usual, and he falls as the sword goes home', () => {
    for (const kind of LORDS) {
      const { field, lord, player, forward } = humble(kind, 9);
      expect(Math.abs(lord.z - player.z) - lord.radius).toBeGreaterThan(ISSEN.reach);
      const start = field.tap(forward);
      expect(only(start, 'issen')).toMatchObject([{ enemyIds: [lord.id] }]);
      expect(only(field.run(ISSEN.lands - TICK * 3), 'kill')).toHaveLength(0);
      const events = field.run(TICK * 5);
      expect(only(events, 'lastStroke')).toMatchObject([{ enemyId: lord.id, kind }]);
      expect(only(events, 'kill')).toMatchObject([{ enemyId: lord.id }]);
      expect(lord.anim).toBe('death');
    }
  });

  it('frees more souls than he would have left by himself', () => {
    const count = (stroke: boolean) => {
      const { field, lord } = humble();
      field.state.toll.charge = 0;
      const events = stroke ? field.tap(FORWARD) : [];
      events.push(...spend(field, lord), ...field.run(6));
      return sum(only(events, 'devour').map(({ value }) => value));
    };
    expect(count(false)).toBe(ENEMIES.warden.souls);
    expect(count(true)).toBe(ENEMIES.warden.souls + LAST.souls);
  });

  it('is his alone: neither the katana nor a flying blade touches him any more', () => {
    const { field, lord, player } = humble();
    field.sim.debug.grantBlade('pierce', 2);
    Object.assign(player, { x: lord.x, z: lord.z - lord.radius - 1 });
    const events = field.run(2, { slash: true, volley: true });
    expect(only(events, 'hit')).toHaveLength(0);
    expect(lord.hp).toBe(1);
  });

  it('need not come: after a while he falls by himself', () => {
    const { field, lord } = humble();
    const before = field.state.time;
    const events = spend(field, lord);
    expect(only(events, 'lastStroke')).toHaveLength(0);
    expect(only(events, 'kill')).toMatchObject([{ enemyId: lord.id }]);
    expect(field.state.time - before).toBeLessThanOrEqual(LAST.waits);
  });

  it('does not leave him standing on the neck of a dragon', () => {
    for (let i = 0; i < 12; i++) {
      const { field, lord, player } = humble('dragon', 1);
      const angle = (i / 12) * Math.PI * 2;
      Object.assign(player, { x: lord.x + Math.sin(angle) * 5, z: lord.z + Math.cos(angle) * 5 });
      expect(only(field.tap({ dash: true, moveX: -Math.sin(angle), moveZ: -Math.cos(angle) }), 'issen')).toHaveLength(1);
      field.run(ISSEN.lands);
      const behind = Math.cos(lord.facing - Math.atan2(player.x - lord.x, player.z - lord.z));
      expect(behind).toBeGreaterThan(-0.75);
    }
  });

  it('still counts if he sets off at the very last moment', () => {
    const { field, lord } = humble();
    field.until(() => lord.kneels <= TICK * 2, LAST.waits);
    const events = field.tap(FORWARD);
    events.push(...spend(field, lord));
    expect(only(events, 'lastStroke')).toHaveLength(1);
  });

  it('has been dealt already when One Flash itself takes the last of his strength', () => {
    const field = new Field();
    field.sheathe();
    const lord = field.dummy('warden', 0, 3, 1);
    Object.assign(lord, { anim: 'stagger', animTime: 0, animDuration: 2 });
    const events = field.tap(FORWARD);
    events.push(...field.run(ISSEN.lasts));
    expect(only(events, 'kneel')).toHaveLength(0);
    expect(only(events, 'lastStroke')).toHaveLength(1);
    expect(lord.anim).toBe('death');
  });

  it('is not for lesser ones, who fall at once', () => {
    const field = new Field();
    const brute = field.dummy('brute', 0, 2.4, 1);
    const events = field.until(() => brute.anim === 'death', 4);
    expect(only(events, 'kneel')).toHaveLength(0);
  });

  it('leaves him on his knees if the ronin falls first', () => {
    const { field, lord, player } = humble();
    player.hp = 0.001;
    const husk = field.enemy('husk', 0.9, 0);
    husk.cooldown = 0;
    field.until(() => field.state.phase === 'dead', LAST.waits - 0.5);
    field.run(LAST.waits + 1);
    expect(lord.anim).toBe('stagger');
    expect(lord.kneels).toBeGreaterThan(0);
  });

  it('stops the clock of a duel when he goes down, and wins it when he falls', () => {
    const field = new Field();
    field.sim.startDuel('warden', 5);
    const { state } = field;
    field.until(() => (state.duel?.time ?? 0) > 0.5);
    const lord = state.enemies.find(({ kind }) => kind === 'warden')!;
    Object.assign(lord, { hp: 1, speed: 0, cooldown: 1e6 });
    Object.assign(state.player, { x: lord.x, z: lord.z - lord.radius - 1 });
    field.sim.debug.setInvulnerable(true);
    field.until(() => lord.kneels > 0, 6, { slash: true });
    const { time } = state.duel!;
    const events = field.run(1);
    expect(state.duel).toMatchObject({ time, won: false });
    events.push(...field.until(() => state.duel?.won === true, LAST.waits + 1));
    expect(only(events, 'duelWon')).toHaveLength(1);
    expect(state.duel!.time).toBeCloseTo(time, 1);
  });
});
