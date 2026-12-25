/** The ronin's reflection: when it comes, what it warns of, when it stands open, and what becomes of its blades. */
import { describe, expect, it } from 'vitest';
import { isBossWave, RIVAL } from '../src/game/config';
import { interrupt, isHittable } from '../src/game/enemies/common';
import type { AttackId, GameEvent, TelegraphState } from '../src/game/types';
import { lordOf } from '../src/game/signs';
import type { World } from '../src/game/world';
import { Field, only } from './field';

/** Ronin in the middle, the rival ready on the far side, and nothing else. */
function meet(hp = 1e7) {
  const field = new Field();
  field.sheathe();
  field.sim.debug.setInvulnerable(true);
  const rival = field.enemy('rival', 0, -5);
  rival.maxHp = rival.hp = hp;
  return { field, state: field.state, player: field.state.player, rival };
}
type Meeting = ReturnType<typeof meet>;

const winds = ({ rival }: Meeting, attack: AttackId) => () => rival.anim === 'windup' && rival.attack === attack;
const strikes = ({ rival }: Meeting, attack: AttackId) => () => rival.anim === 'attack' && rival.attack === attack;
const wake = (meeting: Meeting) => {
  const { field, rival } = meeting;
  rival.hp = rival.maxHp / 2;
  const events = field.until(strikes(meeting, 'roar'), 12);
  return events;
};

/** Whether a point is on a painted shape, or no further from it than `margin`. */
function isOn({ shape, x, z, facing, radius, width }: TelegraphState, point: { x: number; z: number }, margin: number): boolean {
  const dx = point.x - x;
  const dz = point.z - z;
  if (shape !== 'line') return Math.hypot(dx, dz) < radius + margin;
  const along = dx * Math.sin(facing) + dz * Math.cos(facing);
  return along > -margin && along < radius + margin && Math.abs(dx * Math.cos(facing) - dz * Math.sin(facing)) < width / 2 + margin;
}

describe('the rival', () => {
  it('takes turns with the other lords', () => {
    const lords = [5, 10, 15, 20, 25, 30, 35].map((wave) => {
      const field = new Field({ waves: true });
      field.sim.debug.gotoWave(wave);
      field.run(0.1);
      expect(isBossWave(wave)).toBe(true);
      expect(field.state.enemies).toHaveLength(1);
      expect(field.state.rival !== null).toBe(lordOf(1, wave) === 'rival');
      return field.state.enemies[0].kind;
    });
    expect(lords).toEqual(['warden', 'dragon', 'giant', 'rival', 'dragon', 'giant', 'rival']);
  });

  it('bears his name on the bar and his best blades on its back', () => {
    const field = new Field();
    field.arm(['slash', 1], ['crush', 4], ['pierce', 2]);
    field.enemy('rival', 0, -6);
    const { boss, rival } = field.state;
    expect(boss).toMatchObject({ name: RIVAL.name, epithet: RIVAL.epithet, phase: 1 });
    expect(rival?.blades.map(({ archetype, tier }) => [archetype, tier])).toEqual([['crush', 4], ['pierce', 2], ['slash', 1]]);
  });

  it('strikes only where it has painted, and long enough before', () => {
    const meeting = meet();
    const { field, state, player, rival } = meeting;
    wake(meeting);
    field.sim.debug.setInvulnerable(false);
    const seen = new Set<AttackId>();
    let hits = 0;
    for (let i = 0; i < 80 * 60; i++) {
      player.hp = player.maxHp;
      const under = state.telegraphs.filter((shape) => isOn(shape, player, 0.8)).map(({ time, duration }) => ({ time, duration }));
      const walk = Math.sin(i / 97) * 3;
      const events = field.tap({ moveX: Math.sin(walk), moveZ: Math.cos(walk) });
      if (rival.anim === 'attack' && rival.attack) seen.add(rival.attack);
      for (const _ of only(events, 'playerHit')) {
        hits++;
        expect(under.some(({ time, duration }) => duration >= 0.35 && duration - time < 0.05), `a ${rival.attack} out of nowhere`).toBe(true);
      }
    }
    expect(hits).toBeGreaterThan(5);
    for (const attack of ['art', 'cut', 'iai', 'reap', 'swarm'] as const) expect(seen).toContain(attack);
  });

  it('stands open after everything it does', () => {
    const meeting = meet();
    const { field, rival } = meeting;
    for (let i = 0; i < 6; i++) {
      field.until(() => rival.anim === 'attack' && rival.attack !== 'evade');
      field.until(() => rival.anim === 'recover');
      expect(rival.animDuration).toBeGreaterThan(0.9);
      field.run(0.3);
      const { x, z } = rival;
      field.run(rival.animDuration - 0.4);
      expect(rival.anim).toBe('recover');
      expect(isHittable(rival)).toBe(true);
      expect(Math.hypot(rival.x - x, rival.z - z)).toBeLessThan(0.3);
      field.until(() => rival.anim !== 'recover');
    }
  });

  it('steps up to him for its slashes, and goes on only while he is near', () => {
    const meeting = meet();
    const { field, player, rival } = meeting;
    const cuts = (events: GameEvent[]) => only(events, 'enemyWindup').filter(({ attack }) => attack === 'cut').length;
    field.until(winds(meeting, 'cut'), 40);
    expect(cuts(field.until(() => rival.anim === 'recover'))).toBe(1);
    field.until(winds(meeting, 'cut'), 40);
    field.until(strikes(meeting, 'cut'));
    Object.assign(player, { x: -rival.x * 1.5, z: rival.z > 0 ? -7 : 7 });
    expect(cuts(field.until(() => rival.anim === 'recover'))).toBe(0);
  });

  it('goes through him to the end of its strip', () => {
    const meeting = meet();
    const { field, state, rival } = meeting;
    field.until(winds(meeting, 'iai'), 40);
    field.until(() => rival.animTime > rival.animDuration - 0.03);
    const [strip] = state.telegraphs;
    const [pass] = only(field.until(strikes(meeting, 'iai')), 'rivalCut');
    expect(pass).toMatchObject({ facing: strip.facing, length: strip.radius, shadow: false });
    field.run(RIVAL.iai + 0.05);
    const along = (rival.x - strip.x) * Math.sin(strip.facing) + (rival.z - strip.z) * Math.cos(strip.facing);
    expect(along).toBeCloseTo(strip.radius - strip.width / 2, 1);
  });

  it('plants its blades around him and calls them home through his back', () => {
    const meeting = meet();
    const { field, state, rival } = meeting;
    const blades = () => state.rival?.blades ?? [];
    field.until(winds(meeting, 'swarm'), 40);
    const out = field.until(winds(meeting, 'reap'));
    expect(only(out, 'fangLaunch')).toHaveLength(RIVAL.blades[0]);
    expect(only(out, 'fangLand')).toHaveLength(RIVAL.blades[0]);
    expect(blades().map(({ phase }) => phase)).toEqual(['hold', 'hold', 'hold']);
    // One strip from each, and all of them end in its hand.
    expect(state.telegraphs).toHaveLength(3);
    for (const { x, z, facing, radius } of state.telegraphs) {
      expect(Math.hypot(x + Math.sin(facing) * radius - rival.x, z + Math.cos(facing) * radius - rival.z)).toBeLessThan(0.1);
    }
    expect(only(field.until(strikes(meeting, 'reap')), 'fangRecall')).toMatchObject([{ count: 3 }]);
    field.run(0.5);
    expect(blades().map(({ phase }) => phase)).toEqual(['orbit', 'orbit', 'orbit']);
  });

  it('dashes clear of a volley, but only while it is waiting', () => {
    const meeting = meet();
    const { field, state, rival } = meeting;
    field.arm(['slash', 2], ['pierce', 2], ['crush', 2]);
    const free = () => state.volley.phase === 'ready' && state.lockId === rival.id;
    // Its first moments are for free, and so is every moment of an attack.
    field.until(() => free() && rival.anim === 'move', 60);
    if (rival.mind?.who === 'rival') Object.assign(rival.mind, { evadeRest: 0, rest: 5 });
    field.tap({ volley: true });
    field.until(strikes(meeting, 'evade'), 1);
    const from = { x: rival.x, z: rival.z };
    expect(isHittable(rival)).toBe(false);
    field.run(RIVAL.evade + 0.02);
    expect(Math.hypot(rival.x - from.x, rival.z - from.z)).toBeGreaterThan(2);
    field.until(() => free() && rival.anim === 'recover', 60);
    if (rival.mind?.who === 'rival') rival.mind.evadeRest = 0;
    const { hp } = rival;
    field.tap({ volley: true });
    field.until(() => rival.hp < hp, 1);
    expect(rival.anim).toBe('recover');
  });

  it('drops everything when its balance breaks', () => {
    const meeting = meet();
    const { field, state, rival } = meeting;
    field.until(() => state.rival?.blades.some(({ phase }) => phase === 'hold') === true, 60);
    interrupt({ state } as World, rival, 'stagger', 1);
    expect(state.telegraphs).toEqual([]);
    field.run(0.6);
    expect(state.rival?.blades.map(({ phase }) => phase)).toEqual(['orbit', 'orbit', 'orbit']);
    expect(rival.anim).toBe('stagger');
  });

  it('remembers all of his blades at half its health, and turns to shadows', () => {
    const meeting = meet();
    const { field, state, rival } = meeting;
    expect(only(wake(meeting), 'bossPhase')).toEqual([{ type: 'bossPhase', phase: 2 }]);
    expect(state.rival?.blades).toHaveLength(RIVAL.blades[1]);
    field.until(strikes(meeting, 'art'));
    field.tap();
    expect(isHittable(rival)).toBe(false);
    expect(state.lockId).toBe(0);
    const cuts = only(field.until(() => rival.anim === 'recover'), 'rivalCut');
    // As many as were promised, and only the last of them is no shadow.
    expect(cuts.map(({ shadow }) => shadow)).toEqual([...Array(RIVAL.art.shadows - 1).fill(true), false]);
    expect(rival.animDuration).toBeGreaterThan(1.4);
    field.tap();
    expect(state.lockId).toBe(rival.id);
  });

  it('takes its blades and its strips with it', () => {
    const meeting = meet(4000);
    const { field, state, rival } = meeting;
    field.until(() => state.rival?.blades.some(({ phase }) => phase === 'hold') === true, 60);
    field.sim.debug.hurtBoss(1);
    field.tap();
    expect(rival.anim).toBe('death');
    expect(state.telegraphs).toEqual([]);
    expect(state.rival?.blades).toEqual([]);
    field.until(() => state.enemies.length === 0);
    field.tap();
    expect(state.rival).toBeNull();
  });
});
