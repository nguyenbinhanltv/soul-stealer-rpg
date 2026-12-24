/** Moon toads: the gulp, the light of stolen souls that gives them away, and how it all comes out again. */
import { ENEMIES, TOAD } from '../../game/config';
import type { EnemyState, GameEvent } from '../../game/types';
import type { SceneSystem } from '../contracts';
import type { Kit } from './kit';
import { lerp, rand } from './math';
import { COLORS } from './shading';
import type { SparkRecipe } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

const SPIT: SparkRecipe = { kind: 'drop', life: [0.25, 0.5], size: [0.025, 0.05], speed: [3, 8], spread: 0.35, lift: [0.3, 1.8], scatter: 0.1, drag: 1, gravity: 12, glow: 0.8, cover: 0.45 };
const GULPED: SparkRecipe = { kind: 'mote', life: [0.35, 0.8], size: [0.04, 0.08], speed: [0.6, 2.6], spread: 1, lift: [0.4, 1.6], scatter: 0.2, drag: 2.2, gravity: -0.6, glow: 2.2, cover: 0.4 };
/** Rises from its back for as long as there is something in its belly. */
const SEEPING: SparkRecipe = { kind: 'wisp', life: [0.6, 1.1], size: [0.12, 0.22], speed: [0.1, 0.5], spread: 0.7, lift: [0.6, 1.3], scatter: 0.34, drag: 1.2, gravity: -0.5, glow: 1.1, cover: 0.25 };
const FREED: SparkRecipe = { kind: 'wisp', life: [0.5, 1.1], size: [0.24, 0.5], speed: [2, 5.5], spread: 0.9, lift: [1, 3], scatter: 0.3, drag: 2.4, gravity: -0.7, glow: 1.3, cover: 0.35 };
/** Souls that nobody will get back. */
const BURNT: SparkRecipe = { kind: 'mote', life: [0.6, 1.4], size: [0.04, 0.09], speed: [0.6, 3], spread: 0.8, lift: [1.6, 4.4], scatter: 0.45, drag: 1.4, gravity: -0.4, glow: 2.2, cover: 0.4 };
const SPRAY: SparkRecipe = { kind: 'drop', life: [0.3, 0.6], size: [0.025, 0.055], speed: [1, 3], spread: 0.7, lift: [1, 2.8], scatter: 0.35, drag: 0.7, gravity: 12, glow: 0.8, cover: 0.4 };

/** Wisps per second and soul. */
const SEEPS = 3.2;
/** When its feet touch the water, in seconds of a hop. */
const LANDS = 0.4;

export function createToads(kit: Kit): SceneSystem {
  const { ctx, clock, marks, glints, sparks } = kit;
  const { env } = ctx;
  const owed = new Map<number, number>();

  const ringOn = (x: number, z: number, radius: number, power: number, life: number) => {
    const ring = marks.add('ring', clock.now, life, x, z, radius);
    ring.from = 0.3;
    ring.line = 0.16;
    ring.power = power;
    ring.cover = 0.2;
    return ring;
  };

  const swallow = ({ x, y, z, souls }: Event<'swallow'>) => {
    const ring = glints.add('ring', clock.now, 0.26, x, y, z, 0.62 + 0.05 * souls);
    ring.start = 0.35;
    ring.line = 0.1;
    ring.tint.copy(COLORS.soul);
    ring.power = 1.1;
    sparks.burst(GULPED, 6 + 2 * souls, x, y, z, 0, 0.4, 0, COLORS.soul);
    env.flash(x, y, z, COLORS.soul, 0.8, 0.3, 3.5);
  };

  const spill = ({ x, y, z, souls }: Event<'spill'>) => {
    const star = glints.add('star', clock.now, 0.32, x, y, z, 1.5 + 0.06 * souls);
    star.turn = rand(0.2, 0.7);
    star.tint.copy(COLORS.soul);
    star.power = 1.5;
    star.pull = 1.2;
    sparks.burst(FREED, 6 + souls, x, y, z, 0, 0.6, 0, COLORS.soul);
    sparks.burst(GULPED, 10 + souls, x, y, z, 0, 0.6, 0, COLORS.soul, 1.2);
    ringOn(x, z, 2 + 0.08 * souls, 0.8, 0.5).tint.copy(COLORS.soul);
    env.flash(x, y, z, COLORS.soul, 1.8, 0.45, 6);
  };

  const croak = ({ x, z }: Event<'enemyAttack'>) => {
    sparks.burst(BURNT, 26, x, 0.9, z, 0, 1, 0, COLORS.hostile);
    env.flash(x, 1, z, COLORS.hostile, 1.6, 0.4, 6);
  };

  const splash = (x: number, z: number, amount: number) => {
    sparks.burst(SPRAY, amount, x, 0.06, z, 0, 0.6, 0, COLORS.slash);
    ringOn(x, z, 1.25, 0.2, 0.55).tint.copy(COLORS.slash);
  };

  const lash = ({ enemyId, x, z }: Event<'enemyAttack'>, enemies: readonly EnemyState[]) => {
    const toad = enemies.find(({ id }) => id === enemyId);
    if (!toad) return;
    const dirX = Math.sin(toad.facing);
    const dirZ = Math.cos(toad.facing);
    sparks.burst(SPIT, 8, x + dirX * 0.8, 0.6, z + dirZ * 0.8, dirX, 0.2, dirZ, COLORS.slash);
  };

  return {
    name: 'vfx.toads',
    onEvent(event, sim) {
      if (event.type === 'swallow') swallow(event);
      else if (event.type === 'spill') spill(event);
      else if (event.type === 'runStart') owed.clear();
      else if (event.type === 'enemyAttack') {
        if (event.attack === 'tongue') lash(event, sim.enemies);
        else if (event.attack === 'croak') croak(event);
        else if (event.attack === 'pounce') splash(event.x, event.z, 12);
      }
    },
    update({ foeAlpha, foeDt }, { enemies }) {
      for (const enemy of enemies) {
        if (enemy.kind !== 'toad') continue;
        const { anim, animTime, belly, id } = enemy;
        if (anim === 'death') {
          owed.delete(id);
          continue;
        }
        const x = lerp(enemy.px, enemy.x, foeAlpha);
        const z = lerp(enemy.pz, enemy.z, foeAlpha);
        if (anim === 'move' && animTime >= LANDS && animTime - foeDt < LANDS && foeDt > 0) splash(x, z, 5);
        if (belly === 0) continue;
        const size = enemy.radius / ENEMIES.toad.radius;
        marks.glow(x, z, (1.35 + 0.8 * (belly / TOAD.belly)) * size, COLORS.soul, 0.28 + 0.3 * (belly / TOAD.belly), 0.12);
        const due = (owed.get(id) ?? 0) + SEEPS * belly * foeDt;
        const count = Math.floor(due);
        owed.set(id, due - count);
        if (count > 0) sparks.burst(SEEPING, count, x, enemy.y + 0.85 * enemy.height, z, 0, 1, 0, COLORS.soul);
      }
    },
    dispose() {
      owed.clear();
    },
  };
}
