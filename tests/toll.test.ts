import { describe, expect, it } from 'vitest';
import { GATE, LANTERNS, MADA, OFFER, PLAYER, SOUL, TICK, TOLL } from '../src/game/config';
import type { PlayerInput } from '../src/game/types';
import type { Enemy } from '../src/game/world';
import { Field, only, sum } from './field';

const { x: X, z: Z, radius: R } = TOLL;

/** Nobody about, and he stands before the bell on its left. */
function before(gap = 0.9): Field {
  const field = new Field();
  field.state.blades.length = 0;
  Object.assign(field.state.player, { x: X - R - PLAYER.radius - gap, z: Z, vx: 0, vz: 0, facing: Math.PI / 2, autoSlash: false });
  return field;
}

const RIGHT: Partial<PlayerInput> = { moveX: 1 };
const dash = (field: Field) => field.tap({ ...RIGHT, dash: true });

describe('the great bell', () => {
  it('stands clear of the lanterns, the gates and the lotuses', () => {
    for (const lantern of LANTERNS) expect(Math.hypot(X - lantern.x, Z - lantern.z)).toBeGreaterThan(R + lantern.radius + 2 * PLAYER.radius);
    for (const angle of GATE.angles) expect(Math.hypot(X - Math.sin(angle) * GATE.distance, Z - Math.cos(angle) * GATE.distance)).toBeGreaterThan(5);
    const field = new Field();
    field.sim.debug.offer();
    for (const lotus of field.state.offer!.lotuses) expect(Math.hypot(X - lotus.x, Z - lotus.z)).toBeGreaterThan(R + OFFER.radius + PLAYER.radius);
  });

  it('stops him, and sounds when he dashes into it, but not when he walks', () => {
    const field = before();
    expect(only(field.run(1.2, RIGHT), 'toll')).toHaveLength(0);
    expect(Math.hypot(X - field.state.player.x, Z - field.state.player.z)).toBeCloseTo(R + PLAYER.radius, 3);
    const events = [...dash(field), ...field.run(0.3, RIGHT)];
    expect(only(events, 'toll')).toMatchObject([{ by: 'dash', full: true }]);
    expect(field.state.toll.charge).toBe(0);
  });

  it('is left alone by a dash that goes past it', () => {
    const field = before();
    field.state.player.z = Z - R - PLAYER.radius - 0.02;
    expect(only([...dash(field), ...field.run(0.3, RIGHT)], 'toll')).toHaveLength(0);
  });

  it('sounds under his sword, and only clanks until it has its voice back', () => {
    const field = before(0.3);
    const cut = () => only([...field.tap({ slash: true }), ...field.run(0.6)], 'toll');
    expect(cut()).toMatchObject([{ by: 'cut', full: true }]);
    expect(cut()).toMatchObject([{ by: 'cut', full: false }]);
    // It gathers its voice in a fight, not while he waits for one.
    field.run(4);
    expect(field.state.toll.charge).toBe(0);
    field.state.wave.phase = 'fighting';
    field.state.wave.remaining = 1;
    field.dummy('husk', -12, 0);
    expect(only(field.run(TOLL.rest + 0.1), 'tollReady')).toHaveLength(1);
    expect(cut()).toMatchObject([{ full: true }]);
  });

  it('throws everyone off balance, the near ones first', () => {
    const field = before();
    const near = field.dummy('husk', 4, 2);
    const giant = field.dummy('brute', 0, -4);
    const far = field.dummy('kasa', -9, 0);
    dash(field);
    const reeled: Enemy[] = [];
    field.until(() => {
      for (const foe of [near, giant, far]) if (foe.anim === 'stagger' && !reeled.includes(foe)) reeled.push(foe);
      return reeled.length === 3;
    }, 2);
    expect(reeled).toEqual([near, giant, far]);
    expect(near.hp).toBe(near.maxHp);
    expect(near.tolled).toBeGreaterThan(0);
    field.run(TOLL.reels + 0.1);
    expect(giant.anim).not.toBe('stagger');
  });

  it('breaks off the blow of a giant, and puts out the fire of a lantern', () => {
    const field = before();
    const giant = field.enemy('brute', X - R - 2.4, Z + 1.2);
    field.until(() => giant.anim === 'windup', 6);
    const { state } = field;
    state.projectiles.push({ id: 9999, ownerId: 0, kind: 'wisp', x: -3, y: 1, z: 0, px: -3, py: 1, pz: 0, vx: 0.01, vz: 0, radius: 0.3, age: 0, damage: 5, spent: false });
    dash(field);
    field.until(() => giant.anim === 'stagger', 1);
    expect(state.telegraphs).toHaveLength(0);
    field.until(() => state.projectiles.length === 0, 1.5);
  });

  it('fetches a ghost up from the water and makes it let go of him', () => {
    const field = before();
    const ghost = field.dummy('mada', -2, 0, 500);
    dash(field);
    const events = field.until(() => ghost.anim === 'stagger', 2);
    expect(only(events, 'dredge')).toMatchObject([{ enemyId: ghost.id }]);
    expect(ghost.animDuration).toBe(MADA.reels);
  });

  it('makes a toad give back what it has swallowed', () => {
    const field = before();
    const toad = field.dummy('toad', 0, 0);
    Object.assign(toad, { belly: 4, digestLeft: 60 });
    dash(field);
    expect(only(field.run(1.2), 'spill')).toMatchObject([{ enemyId: toad.id, souls: 6 }]);
  });

  it('shakes the balance of a boss, but does not break it at once', () => {
    const field = before();
    field.sim.debug.setInvulnerable(true);
    field.sim.debug.gotoWave(5);
    field.until(() => field.state.boss !== null && field.state.enemies[0].anim === 'idle', 12);
    const boss = field.state.enemies[0];
    const { poise } = boss.mind!;
    Object.assign(field.state.player, { x: X - R - PLAYER.radius - 0.5, z: Z });
    field.until(() => boss.steadyLeft === 0, 4);
    dash(field);
    field.until(() => boss.tolled > 0, 2);
    expect(boss.mind!.poise).toBeGreaterThanOrEqual(poise + TOLL.poise - 1);
    expect(boss.anim).not.toBe('stagger');
  });

  it('gets one more soul out of whoever falls while it rings in their ears', () => {
    const souls = (tolled: number) => {
      const field = before();
      const husk = field.dummy('husk', 0, 0, 1);
      husk.tolled = tolled;
      Object.assign(field.state.player, { x: -1.2, z: 0 });
      field.tap({ slash: true });
      field.until(() => husk.anim === 'death', 1);
      return sum(field.state.orbs.map((orb) => orb.value));
    };
    expect(souls(0)).toBe(1);
    expect(souls(2)).toBe(1 + TOLL.souls);
    expect(SOUL.baseNeed).toBeGreaterThan(TOLL.souls);
  });

  it('sounds when somebody is thrown against it, and under a fist that meant him', () => {
    const thrown = new Field();
    thrown.state.blades.length = 0;
    Object.assign(thrown.state.player, { x: -6, z: 6, autoSlash: false });
    const husk = thrown.dummy('husk', X - R - 1.4, Z);
    Object.assign(husk, { pushX: 9, surge: { left: 3, struck: [husk.id] } });
    expect(only(thrown.run(0.6), 'toll')).toMatchObject([{ by: 'foe', full: true }]);

    const field = before(0.2);
    const giant = field.enemy('brute', X - R - 2.6, Z + 1);
    const events = field.until(() => giant.tolled > 0, 8);
    expect(only(events, 'toll')).toMatchObject([{ by: 'blow', full: true }]);
  });

  it('is whole again at the start of the next run', () => {
    const field = before();
    dash(field);
    field.run(3 * TICK);
    expect(field.state.toll).toMatchObject({ charge: 0 });
    field.sim.startRun({ seed: 4 });
    expect(field.state.toll).toEqual({ charge: 1, age: -1 });
  });
});
