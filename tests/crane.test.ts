/** Linh Hạc, the spirit crane that watches his back. */
import { describe, expect, it } from 'vitest';
import { CRANE, TICK } from '../src/game/config';
import { length } from '../src/game/math';
import type { GameEvent } from '../src/game/types';
import { Field, only } from './field';

/** He stands in the middle and looks along +Z, with the crane above him and ready. */
function guarded(ready = true) {
  const field = new Field();
  field.sheathe();
  field.state.blades.length = 0;
  Object.assign(field.state.player, { x: 0, z: 0, vx: 0, vz: 0, facing: 0 });
  field.sim.debug.setInvulnerable(true);
  field.sim.debug.callCrane();
  field.run(6);
  field.state.crane.restLeft = ready ? 0 : 1e6;
  return { field, crane: field.state.crane, player: field.state.player };
}

const strikes = (events: readonly GameEvent[]) => only(events, 'craneStrike');

describe('the spirit crane', () => {
  it('comes flying in once his first boss has fallen, and not before', () => {
    const field = new Field();
    expect(only(field.run(2), 'craneCome')).toHaveLength(0);
    expect(field.state.crane.phase).toBe('away');
    field.state.stats.bossKills = 1;
    expect(only(field.run(8), 'craneCome')).toHaveLength(1);
    expect(field.state.crane.y).toBeCloseTo(CRANE.circle.height, 0);
  });

  it('circles above him, leaning into the turn, and keeps up when he moves on', () => {
    const { field, crane, player } = guarded(false);
    const seen: number[] = [];
    for (let i = 0; i < 10; i++) {
      field.run(1);
      const away = length(crane.x - player.x, crane.z - player.z);
      expect(away).toBeGreaterThan(CRANE.circle.radius * 0.6);
      expect(away).toBeLessThan(CRANE.circle.radius * 1.5);
      expect(Math.abs(crane.y - CRANE.circle.height)).toBeLessThan(CRANE.circle.bob + 0.1);
      seen.push(crane.heading);
    }
    expect(Math.abs(seen[9] - seen[0])).toBeGreaterThan(Math.PI * 2);
    expect(Math.abs(crane.bank)).toBeGreaterThan(0.2);
    player.x = player.px = 12;
    field.run(2);
    expect(length(crane.x - player.x, crane.z - player.z)).toBeLessThan(CRANE.circle.radius * 1.6);
  });

  it('never jumps: it moves on smoothly from tick to tick', () => {
    const { field, crane } = guarded();
    field.enemy('husk', 1.5, -6);
    for (let i = 0; i < 12 / TICK; i++) {
      field.tap();
      expect(length(crane.x - crane.px, crane.z - crane.pz)).toBeLessThan(1.6);
      expect(Math.abs(crane.y - crane.py)).toBeLessThan(0.6);
    }
  });

  it('strikes down whoever is about to hit him from behind, before the blow falls', () => {
    const { field, crane } = guarded();
    const husk = field.enemy('husk', 0.2, -1.4);
    const events = field.until(() => crane.phase === 'strikes', 8);
    expect(only(events, 'craneStoop')).toMatchObject([{ enemyId: husk.id, guards: true }]);
    expect(strikes(events)).toMatchObject([{ enemyId: husk.id, guards: true }]);
    expect(husk.anim).toBe('stagger');
    expect(husk.warning).toBeNull();
    expect(only(events, 'playerHit')).toHaveLength(0);
  });

  it('leaves whoever stands in front of him to him', () => {
    const { field } = guarded();
    const husk = field.enemy('husk', 0, 1.6);
    const events = field.until(() => husk.anim === 'windup', 8);
    events.push(...field.until(() => husk.anim !== 'windup', 3));
    expect(only(events, 'craneStoop').filter(({ guards }) => guards)).toHaveLength(0);
  });

  it('looks for prey of its own when nobody threatens him, lanterns first', () => {
    const { field, crane } = guarded();
    const husk = field.enemy('husk', 0, 5);
    const wisp = field.enemy('wisp', 6, 4);
    for (const foe of [husk, wisp]) Object.assign(foe, { cooldown: 60, speed: 0 });
    const events = field.until(() => crane.phase === 'strikes', CRANE.patience + 2);
    expect(strikes(events)).toMatchObject([{ enemyId: wisp.id, guards: false }]);
  });

  it('rests between two strikes', () => {
    const { field } = guarded();
    for (let i = 0; i < 3; i++) Object.assign(field.enemy('brute', -3 + i * 3, 6), { cooldown: 60, speed: 0, hp: 1e6, maxHp: 1e6 });
    const times: number[] = [];
    for (let i = 0; i < 40 / TICK; i++) if (strikes(field.tap()).length > 0) times.push(field.state.time);
    expect(times.length).toBeGreaterThan(3);
    for (let i = 1; i < times.length; i++) expect(times[i] - times[i - 1]).toBeGreaterThan(CRANE.rest + CRANE.rises);
  });

  it('turns away if somebody else was quicker', () => {
    const { field, crane } = guarded();
    const husk = field.enemy('husk', 5, 4);
    Object.assign(husk, { cooldown: 60, speed: 0 });
    field.until(() => crane.phase === 'stoops', CRANE.patience + 2);
    husk.anim = 'death';
    husk.animDuration = 1;
    const events = field.run(4);
    expect(strikes(events)).toHaveLength(0);
    expect(crane.phase).toBe('soars');
  });

  it('stays above him when he falls, and is gone with the next run', () => {
    const { field, crane } = guarded();
    field.sim.debug.setInvulnerable(false);
    field.state.player.hp = 1;
    field.enemy('brute', 0, 1.5);
    field.state.crane.restLeft = 1e6;
    field.until(() => field.state.phase === 'dead', 20);
    field.run(3);
    expect(crane.phase).toBe('soars');
    field.sim.startRun({ seed: 2 });
    expect(crane.phase).toBe('away');
  });
});
