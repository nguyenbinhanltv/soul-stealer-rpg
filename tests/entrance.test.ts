/** Xuất Thế: the camera leaves him for a moment when a boss rises, and is back before that can cost him anything. */
import { describe, expect, it } from 'vitest';
import { FIRST_MET, GIANT, isBoss, LANTERNS } from '../src/game/config';
import { lordOf } from '../src/game/signs';
import { ROLES } from '../src/game/workshops/types';
import { createSim } from '../src/game/sim';
import type { EnemyKind } from '../src/game/types';
import { ENTRANCE, Entrance, hasEntrance, stage, towards } from '../src/render/entrance';
import type { Shot } from '../src/render/shot';
import { IDLE } from './bot';

const LORDS = (Object.keys(FIRST_MET) as EnemyKind[]).filter((kind) => isBoss({ kind }));
const blank = (): Shot => ({ distance: 0, pitch: 0, yaw: 0, lift: 0, aside: 0, fov: 0 });
const FRAME = 1 / 60;
const WHOLE = ENTRANCE.leaves + ENTRANCE.goes;

describe('the entrance of a boss', () => {
  it('is for bosses, and only for them', () => {
    for (const kind of Object.keys(FIRST_MET) as EnemyKind[]) expect(hasEntrance(kind), kind).toBe(isBoss({ kind }));
  });

  it('comes, stays and goes without a jump', () => {
    const entrance = new Entrance(1);
    let last = 0;
    let most = 0;
    let steps = 0;
    while (!entrance.over && steps++ < 600) {
      entrance.advance(FRAME);
      expect(Math.abs(entrance.presence - last)).toBeLessThan(0.08);
      last = entrance.presence;
      most = Math.max(most, last);
    }
    expect(most).toBe(1);
    expect(last).toBeCloseTo(0, 2);
    expect(steps * FRAME).toBeCloseTo(WHOLE, 1);
  });

  it('can be cut short at any moment, also without a jump', () => {
    for (const after of [0.05, 0.2, 0.4, 1, 1.9]) {
      const entrance = new Entrance(1);
      for (let t = 0; t < after; t += FRAME) entrance.advance(FRAME);
      let last = entrance.presence;
      entrance.leave();
      expect(entrance.stays).toBe(false);
      let left = 0;
      while (!entrance.over) {
        entrance.advance(FRAME);
        left += FRAME;
        expect(Math.abs(entrance.presence - last)).toBeLessThan(0.08);
        last = entrance.presence;
      }
      expect(left).toBeLessThan(ENTRANCE.goes + 0.05);
      expect(last).toBeCloseTo(0, 2);
    }
  });

  it('is over before a boss has had time to wind up its first blow', () => {
    // Wherever he stands when it rises, across the pond from him.
    for (const kind of LORDS) {
      for (let seed = 1; seed <= 24; seed++) {
        if (lordOf(seed, FIRST_MET[kind]) !== kind) continue;
        const sim = createSim();
        // FIRST_MET is the earliest floor on the original pond route, shared by the daily and sworn challenges.
        sim.startRun({ seed, pondOnly: true });
        sim.debug.gotoWave(FIRST_MET[kind]);
        expect(sim.state.enemies[0].kind).toBe(kind);
        for (let t = 0; t < ENTRANCE.leaves; t += FRAME) {
          sim.step(IDLE);
          expect(sim.state.telegraphs).toHaveLength(0);
          expect(sim.state.projectiles).toHaveLength(0);
        }
        // Until the camera is back there is at most a warning, never a blow.
        for (let t = 0; t < ENTRANCE.goes; t += FRAME) sim.step(IDLE);
        expect(sim.state.stats.damageTaken, `${kind} ${seed}`).toBe(0);
        expect(sim.state.enemies[0].anim, `${kind} ${seed}`).not.toBe('attack');
      }
    }
  }, 60_000);

  it('returns the view before any of the nine main Tower bosses can land a hit', () => {
    for (const seed of [1, 321, 327]) {
      const sim = createSim();
      sim.startRun({ seed });
      const { state } = sim;
      for (let wave = 5; wave <= 45; wave += 5) {
        sim.debug.gotoWave(wave);
        const site = state.workshop?.site;
        if (site) expect(state.enemies[0].workshopRole).toBe(ROLES[site][2]);
        const taken = state.stats.damageTaken;
        for (let t = 0; t < ENTRANCE.leaves; t += FRAME) {
          sim.step(IDLE);
          expect(state.telegraphs).toHaveLength(0);
          expect(state.projectiles).toHaveLength(0);
          expect(state.workshop?.casts ?? []).toHaveLength(0);
        }
        for (let t = 0; t < ENTRANCE.goes; t += FRAME) sim.step(IDLE);
        expect(state.stats.damageTaken, `seed ${seed}, floor ${wave}`).toBe(taken);
        expect(state.enemies[0].anim).not.toBe('attack');
      }
    }
  }, 60_000);

  it('never has a lantern in front of the lens, from whichever side he comes', () => {
    // They rise 6 m from the middle and look across it, all but one.
    const around = Array.from({ length: 63 }, (_, i) => ({ heading: i / 10, boss: { x: -Math.sin(i / 10) * 6, z: -Math.cos(i / 10) * 6 } }));
    for (const kind of LORDS) {
      for (const { heading, boss } of kind === 'giant' ? [{ heading: 0, boss: GIANT.home }] : around) {
        for (let t = ENTRANCE.comes; t <= ENTRANCE.leaves; t += 0.2) {
          const { distance, pitch, yaw } = stage(kind, heading, t, blank());
          const flat = Math.cos(pitch) * distance;
          const camera = { x: boss.x + Math.sin(yaw) * flat, z: boss.z + Math.cos(yaw) * flat };
          expect(Math.hypot(camera.x, camera.z)).toBeLessThan(7);
          for (const lantern of LANTERNS) {
            const share = Math.min(1, Math.max(0, ((lantern.x - camera.x) * (boss.x - camera.x) + (lantern.z - camera.z) * (boss.z - camera.z)) / flat ** 2));
            const off = Math.hypot(camera.x + (boss.x - camera.x) * share - lantern.x, camera.z + (boss.z - camera.z) * share - lantern.z);
            // Beside the boss there may be one.
            if (share < 0.7) expect(off, `${kind} at ${heading.toFixed(1)}`).toBeGreaterThan(lantern.radius);
          }
        }
      }
    }
  });

  it('turns the short way round', () => {
    expect(towards(0, Math.PI * 1.9, 1)).toBeCloseTo(-Math.PI * 0.1);
    expect(towards(0.2, 0.6, 0.5)).toBeCloseTo(0.4);
    expect(towards(3, -3, 1)).toBeCloseTo(Math.PI * 2 - 3);
  });
});
