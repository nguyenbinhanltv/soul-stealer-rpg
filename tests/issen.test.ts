import { describe, expect, it } from 'vitest';
import { ARENA, ISSEN, PLAYER, STILL, TICK } from '../src/game/config';
import { interrupt } from '../src/game/enemies/common';
import { isBare } from '../src/game/issen';
import type { EliteTrait, EnemyKind } from '../src/game/types';
import type { Enemy, World } from '../src/game/world';
import { Field, only } from './field';

function reel(field: Field, enemy: Enemy, seconds = 1): Enemy {
  interrupt({ state: field.state, events: [] } as unknown as World, enemy, 'stagger', seconds);
  return enemy;
}

/** Somebody who reels, 3 m ahead of the ronin. */
function meet(kind: EnemyKind, { trait, z = 3 }: { trait?: EliteTrait; z?: number } = {}) {
  const field = new Field();
  field.sheathe();
  const { player } = field.state;
  const prey = reel(field, field.enemy(kind, 0, z, trait));
  return { field, player, prey };
}

const FORWARD = { dash: true, moveZ: 1 };

describe('One Flash', () => {
  it('is what a dash at a reeling enemy becomes, and leaves him behind it', () => {
    const { field, player, prey } = meet('brute');
    const events = field.tap(FORWARD);
    expect(only(events, 'dash')).toHaveLength(0);
    expect(only(events, 'issen')).toMatchObject([{ enemyIds: [prey.id], dirX: 0, dirZ: 1 }]);
    expect(player.action).toBe('issen');
    field.run(ISSEN.draw + ISSEN.pass + TICK * 2);
    expect(player.z - prey.z).toBeCloseTo(prey.radius + ISSEN.beyond, 1);
    expect(player.x).toBeCloseTo(0);
  });

  it('tells only once the sword is home, and gives the dash back', () => {
    const { field, player, prey } = meet('brute');
    field.tap(FORWARD);
    expect(only(field.run(ISSEN.lands - TICK * 3), 'hit')).toHaveLength(0);
    expect(player.dashCooldownLeft).toBeGreaterThan(0);
    const events = field.run(TICK * 4);
    expect(only(events, 'hit')).toMatchObject([{ enemyId: prey.id, source: 'issen', crit: true }]);
    expect(only(events, 'issenLand')).toMatchObject([{ count: 1 }]);
    expect(player.dashCooldownLeft).toBe(0);
    expect(prey.maxHp - prey.hp).toBeGreaterThanOrEqual(Math.floor(prey.maxHp * ISSEN.share.brute));
  });

  it('fells toads and umbrellas, and takes a part from elites and lords', () => {
    for (const kind of ['toad', 'kasa'] as const) {
      const { field, prey } = meet(kind);
      Object.assign(prey, { hp: 1e5, maxHp: 1e5 });
      field.tap(FORWARD);
      expect(only(field.run(ISSEN.lasts), 'kill')).toMatchObject([{ enemyId: prey.id }]);
    }
    for (const [kind, trait, least, most] of [
      ['husk', 'volatile', ISSEN.share.elite, 0.5],
      ['warden', undefined, ISSEN.share.boss, 0.1],
      ['rival', undefined, ISSEN.share.boss, 0.1],
    ] as const) {
      const { field, prey } = meet(kind, { trait });
      Object.assign(prey, { hp: 1e6, maxHp: 1e6 });
      field.tap(FORWARD);
      field.run(ISSEN.lasts);
      const taken = 1 - prey.hp / prey.maxHp;
      expect(taken).toBeGreaterThan(least - 1e-9);
      expect(taken).toBeLessThan(most);
    }
  });

  it('opens nobody twice, even if the cut itself staggers them', () => {
    const { field, prey } = meet('brute');
    field.tap(FORWARD);
    field.run(ISSEN.lands + TICK * 2);
    expect(prey.anim).toBe('stagger');
    expect(isBare(prey)).toBe(false);
  });

  it('drags the blade wheel along', () => {
    const { field, player } = meet('brute', { z: ISSEN.reach + 0.5 });
    const { soul, wheel, volley } = field.state;
    soul.fervor = 1;
    field.run(TICK * 2);
    field.tap({ wheel: true });
    expect(volley.phase).toBe('wheel');
    field.tap(FORWARD);
    expect(player.action).toBe('issen');
    for (let left = ISSEN.lasts; left > 0; left -= TICK) {
      field.run(TICK);
      expect(Math.hypot(wheel.x - player.x, wheel.z - player.z)).toBeLessThan(3);
    }
  });

  it('is a dash like any other when nobody worth it reels within reach', () => {
    const cases: [string, () => ReturnType<typeof meet>][] = [
      ['too small', () => meet('husk')],
      ['too far', () => meet('brute', { z: ISSEN.reach + 2 })],
      ['steady', () => {
        const met = meet('brute');
        Object.assign(met.prey, { anim: 'idle', animDuration: 0 });
        return met;
      }],
    ];
    for (const [why, arrange] of cases) {
      const { field } = arrange();
      expect(only(field.tap(FORWARD), 'dash'), why).toHaveLength(1);
    }
    const { field } = meet('brute');
    expect(only(field.tap({ dash: true, moveZ: -1 }), 'dash'), 'the other way').toHaveLength(1);
  });

  it('cuts the same enemy once for each time it reels', () => {
    const { field, player, prey } = meet('brute');
    Object.assign(prey, { hp: 1e6, maxHp: 1e6 });
    field.tap(FORWARD);
    field.run(ISSEN.lands);
    prey.animDuration = 5;
    expect(isBare(prey)).toBe(false);
    field.run(ISSEN.lasts);
    expect(player.action).not.toBe('issen');
    expect(only(field.tap({ dash: true, moveZ: -1 }), 'dash')).toHaveLength(1);
    reel(field, prey);
    expect(isBare(prey)).toBe(true);
  });

  it('goes on from one to the next without a pause', () => {
    const { field } = meet('brute');
    const second = reel(field, field.enemy('brute', 3.5, 5.5), 3);
    field.tap(FORWARD);
    field.run(ISSEN.lands - TICK * 4);
    const events = field.run(TICK * 12, { dash: true, moveX: 1 });
    expect(only(events, 'issen')).toMatchObject([{ enemyIds: [second.id] }]);
  });

  it('takes along everyone who reels on the way, and nobody else', () => {
    const { field, prey } = meet('toad', { z: 4 });
    const other = reel(field, field.enemy('toad', 0.6, 1.8));
    const steady = field.dummy('husk', -0.4, 2);
    field.tap(FORWARD);
    const events = field.run(ISSEN.lasts);
    expect(only(events, 'kill').map(({ enemyId }) => enemyId).sort()).toEqual([prey.id, other.id].sort());
    expect(steady.hp).toBe(steady.maxHp);
  });

  it('cannot be interrupted, neither by a blow nor by calling the blades', () => {
    const { field, player, prey } = meet('brute');
    const claw = field.enemy('husk', 0.9, 0.4);
    field.until(() => claw.warning !== null && claw.warning.duration - claw.warning.time < 0.2);
    Object.assign(player, { x: 0, z: 0 });
    reel(field, prey);
    field.tap({ ...FORWARD, volley: true });
    for (let t = 0; t < ISSEN.lands - TICK * 3; t += TICK) {
      field.tap({ volley: true, wheel: true });
      expect(player.action).toBe('issen');
    }
    expect(only(field.run(ISSEN.lasts), 'issenLand')).toHaveLength(1);
    expect(player.hp).toBe(player.maxHp);
  });

  it('slows everybody else until it tells', () => {
    const { field } = meet('brute');
    const husk = field.enemy('husk', -10, -4);
    field.tap(FORWARD);
    field.run(TICK * 3);
    const { animTime } = husk;
    const { clock } = field.state.still;
    field.run(TICK * STILL.span * 3);
    expect(field.state.still.clock - clock).toBeCloseTo(TICK * 3);
    expect(husk.animTime - animTime).toBeLessThan(TICK * 4);
    field.run(ISSEN.lasts);
    expect(field.state.still.span).toBe(1);
    expect(field.state.still.left).toBe(0);
  });

  it('finds a place to stand even behind one with its back to the rim', () => {
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2;
      const field = new Field();
      field.sheathe();
      const { player } = field.state;
      const away = ARENA.radius - 1;
      const prey = reel(field, field.enemy('brute', Math.sin(angle) * away, Math.cos(angle) * away));
      Object.assign(player, { x: Math.sin(angle) * (away - 3), z: Math.cos(angle) * (away - 3) });
      expect(only(field.tap({ dash: true, moveX: Math.sin(angle), moveZ: Math.cos(angle) }), 'issen')).toHaveLength(1);
      field.run(ISSEN.lands);
      expect(Math.hypot(player.x, player.z)).toBeLessThanOrEqual(ARENA.radius - PLAYER.radius + 1e-6);
      expect(Math.hypot(player.x - prey.x, player.z - prey.z)).toBeGreaterThan(prey.radius);
    }
  });

  it('feeds his fervor', () => {
    const { field } = meet('brute');
    field.tap(FORWARD);
    const before = field.state.soul.fervor;
    field.run(ISSEN.lands + TICK);
    expect(field.state.soul.fervor - before).toBeGreaterThan(ISSEN.fervor * 0.8);
  });
});
