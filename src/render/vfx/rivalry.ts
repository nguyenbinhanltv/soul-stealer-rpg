/** What the ronin's reflection leaves in the air: its cuts from rim to rim, the smoke it goes in and out of, and the blades it plants. */
import { RIVAL } from '../../game/config';
import type { EnemyState, GameEvent, SimState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { longCut } from './cuts';
import { groundAt } from './ground';
import type { Kit } from './kit';
import { rand } from './math';
import { COLORS, INK } from './shading';
import type { SparkRecipe } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

const SOOT: SparkRecipe = { kind: 'wisp', life: [0.45, 0.95], size: [0.4, 0.8], speed: [0.8, 2.8], spread: 0.9, lift: [0.4, 1.8], scatter: 0.5, drag: 2.4, gravity: -0.8, glow: 1, cover: 0.75 };
const BLOTS: SparkRecipe = { kind: 'blot', life: [0.3, 0.6], size: [0.04, 0.09], speed: [2, 7], spread: 0.5, lift: [0.6, 2.6], scatter: 0.3, drag: 1, gravity: 12, glow: 1, cover: 0.9 };
const EMBERS: SparkRecipe = { kind: 'mote', life: [0.5, 1.1], size: [0.03, 0.07], speed: [0.4, 1.8], spread: 0.9, lift: [0.8, 2.6], scatter: 0.6, drag: 1, gravity: -0.6, glow: 2.2, cover: 0.4 };
const CHIPS: SparkRecipe = { kind: 'spark', life: [0.16, 0.36], size: [0.05, 0.1], speed: [4, 10], spread: 0.8, lift: [1, 4.5], scatter: 0.1, drag: 4, gravity: 9, glow: 2.4, cover: 0.5 };
const DROPS: SparkRecipe = { kind: 'drop', life: [0.35, 0.7], size: [0.03, 0.06], speed: [1, 2.6], spread: 0.5, lift: [2, 4.6], scatter: 0.3, drag: 0.5, gravity: 13, glow: 0.85, cover: 0.45 };

/** Share of a drawn stance at which the light runs along the steel: the last call to get off the strip. */
const GLEAM = 0.62;

export function createRivalry(kit: Kit): SceneSystem {
  const { ctx, clock, marks, glints, sparks, walls, debris } = kit;
  const { env } = ctx;

  const smoke = (x: number, z: number, count: number) => {
    sparks.burst(SOOT, count, x, 0.9, z, 0, 0.3, 0, INK);
    sparks.burst(EMBERS, count, x, 0.9, z, 0, 0.3, 0, COLORS.hostile);
  };

  const ring = (x: number, z: number, from: number, to: number, life: number, power: number, delay = 0) => {
    const mark = marks.add('ring', clock.now, life, x, z, Math.max(from, to));
    mark.born += delay;
    mark.from = Math.min(from, to);
    mark.line = 0.13;
    mark.tint.copy(COLORS.hostile);
    mark.power = power;
    mark.cover = 0.35;
  };

  const gleam = (x: number, y: number, z: number, size: number, delay: number) => {
    const star = glints.add('star', clock.now, 0.26, x, y, z, size);
    star.born += delay;
    star.turn = rand(-0.25, 0.25);
    star.tint.copy(COLORS.hostile);
    star.power = 1.5;
    star.heat = 0.8;
    star.cover = 0.45;
    star.pull = 0.9;
  };

  const windUp = ({ attack, duration, x, z }: Event<'enemyWindup'>, host: EnemyState) => {
    const { facing } = host;
    if (attack === 'iai') {
      // At its left hip, where the hand is.
      gleam(x + Math.cos(facing) * 0.3 + Math.sin(facing) * 0.2, 0.95, z - Math.sin(facing) * 0.3 + Math.cos(facing) * 0.2, 1.15, duration * GLEAM);
      ring(x, z, 0.4, 1.5, duration, 0.5);
    } else if (attack === 'swarm') sparks.burst(EMBERS, 16, x, 1.4, z, 0, 0.6, 0, COLORS.hostile, 1, 0, duration);
    else if (attack === 'art') {
      smoke(x, z, 7);
      sparks.burst(SOOT, 16, x, 0.8, z, 0, 0.3, 0, INK, 1.15, duration * 0.4, duration * 0.6);
    }
  };

  const strike = ({ attack, x, z }: Event<'enemyAttack'>, host: EnemyState) => {
    const dx = Math.sin(host.facing);
    const dz = Math.cos(host.facing);
    if (attack === 'evade') {
      smoke(x, z, 5);
      const splash = walls.add('crown', clock.now, 0.36, x, 0, z);
      splash.from = 0.24;
      splash.to = 0.55;
      splash.height = 0.5;
      splash.lean = 0.5;
      splash.tint.copy(COLORS.slash);
      splash.power = 0.7;
      splash.cover = 0.45;
      debris.burst(4, x, z, 0.5, 3.4);
    } else if (attack === 'iai') {
      sparks.burst(BLOTS, 10, x, 0.6, z, -dx, 0.3, -dz, INK);
      env.flash(x + dx * 2, 1.2, z + dz * 2, COLORS.hostile, 1.5, 0.35, 6);
    } else if (attack === 'art') {
      smoke(x, z, 14);
      ring(x, z, 0.3, 2.6, 0.7, 0.8);
      env.flash(x, 1.2, z, COLORS.hostile, 1.4, 0.6, 7);
    } else if (attack === 'cut') sparks.burst(BLOTS, 5, x + dx, 0.9, z + dz, dx, 0.2, dz, INK);
  };

  const cut = ({ x, z, facing, length, shadow }: Event<'rivalCut'>) => {
    longCut(kit, { x, z, facing, length, delay: 0, weight: shadow ? 0.9 : 1.35 });
    if (!shadow) return;
    sparks.burst(SOOT, 3, x, 0.9, z, Math.sin(facing), 0.1, Math.cos(facing), INK, 0.8);
    env.flash(x + (Math.sin(facing) * length) / 2, 1.2, z + (Math.cos(facing) * length) / 2, COLORS.hostile, 0.8, 0.25, 6);
  };

  const plant = ({ x, z }: Event<'fangLand'>, sim: Readonly<SimState>) => {
    ring(x, z, 0.15, 0.95, 0.4, 0.75);
    sparks.burst(CHIPS, 7, x, 0.1, z, 0, 0.7, 0, COLORS.hostile);
    if (groundAt(x, z, sim.biome) === 'water') sparks.burst(DROPS, 6, x, 0.05, z, 0, 0.6, 0, COLORS.slash);
    else {
      const crack = marks.add('crack', clock.now, 1.6, x, z, 0.85);
      crack.line = 0.035;
      crack.tint.copy(COLORS.hostile);
      crack.power = 1.1;
      crack.cover = 0.7;
    }
    debris.burst(3, x, z, 0.4, 3.4);
  };

  const recall = ({ x, z }: Event<'fangRecall'>) => {
    ring(x, z, 0.5, 2.4, 0.45, 0.9);
    gleam(x, 1.3, z, 1.3, 0.04);
    env.flash(x, 1.4, z, COLORS.hostile, 1.1, 0.4, 5);
  };

  const hostOf = (id: number, sim: Readonly<SimState>) => {
    const host = sim.rival?.enemyId === id ? sim.enemies.find((enemy) => enemy.id === id) : undefined;
    return host;
  };

  /** Where it stood when it was last looked at, to tell when it comes out of the smoke. */
  let away = false;

  return {
    name: 'vfx.rivalry',
    onEvent(event, sim) {
      switch (event.type) {
        case 'enemyWindup': {
          const host = hostOf(event.enemyId, sim);
          if (host) windUp(event, host);
          break;
        }
        case 'enemyAttack': {
          const host = hostOf(event.enemyId, sim);
          if (host) strike(event, host);
          break;
        }
        case 'rivalCut':
          cut(event);
          break;
        case 'fangLaunch':
          gleam(event.x, 2, event.z, 0.8, 0);
          break;
        case 'fangLand':
          plant(event, sim);
          break;
        case 'fangRecall':
          recall(event);
          break;
        default:
      }
    },
    update(_frame, sim) {
      const host = sim.rival && hostOf(sim.rival.enemyId, sim);
      const hidden = !!host && host.attack === 'art' && host.anim === 'attack' && host.animTime < RIVAL.art.first + (RIVAL.art.shadows - 1) * RIVAL.art.every;
      if (away && !hidden && host) {
        smoke(host.x, host.z, 10);
        gleam(host.x, 1, host.z, 1.4, 0.3);
      }
      away = hidden;
    },
    dispose() {},
  };
}
