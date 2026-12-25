/** Bodies moving through water and air: enemies rising, the ronin's dash, a close dodge, still water, a wound. */
import { Color } from 'three';
import { ELITE, ENEMIES, isBoss, PLAYER } from '../../game/config';
import type { GameEvent, SimState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { BLESSING_COLORS } from '../palette';
import type { Kit } from './kit';
import { rand } from './math';
import { COLORS, INK } from './shading';
import type { ShardRecipe } from './shards';
import type { SparkRecipe } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

const DROPS: SparkRecipe = { kind: 'drop', life: [0.4, 0.8], size: [0.03, 0.065], speed: [0.8, 2.6], spread: 0.5, lift: [2.6, 5.4], scatter: 0.3, drag: 0.4, gravity: 13, glow: 0.85, cover: 0.45 };
const SPRAY: SparkRecipe = { kind: 'drop', life: [0.25, 0.5], size: [0.025, 0.055], speed: [3, 8], spread: 0.3, lift: [1, 3.2], scatter: 0.2, drag: 1, gravity: 13, glow: 0.9, cover: 0.4 };
const MIST: SparkRecipe = { kind: 'puff', life: [0.4, 0.75], size: [0.35, 0.6], speed: [0.6, 1.8], spread: 0.8, lift: [0.1, 0.5], scatter: 0.3, drag: 3, gravity: -0.1, glow: 1, cover: 0.34 };
const BITS: SparkRecipe = { kind: 'spark', life: [0.16, 0.34], size: [0.05, 0.1], speed: [4, 10], spread: 0.6, lift: [0, 2], drag: 5, gravity: 8, glow: 2.2, cover: 0.5 };
const SMOKE: SparkRecipe = { kind: 'wisp', life: [1.2, 2.2], size: [0.3, 0.5], speed: [0.2, 0.8], spread: 0.9, lift: [0.5, 1.3], scatter: 0.3, drag: 1, gravity: -0.5, glow: 0.9, cover: 0.3 };
const BLOTS: SparkRecipe = { kind: 'blot', life: [0.4, 0.8], size: [0.04, 0.09], speed: [1.5, 5], spread: 0.9, lift: [1, 3], scatter: 0.2, drag: 1, gravity: 12, glow: 1, cover: 0.9 };
const WOUND: ShardRecipe = { life: [0.28, 0.55], size: [0.03, 0.07], stretch: [3.5, 7], speed: [4, 11], spread: 0.7, lift: [0.5, 3], scatter: 0.12, gravity: 9, tumble: false, glow: 1.7 };

/** Drops that rose from the pond and stay in the air. */
const HANGING: SparkRecipe = { kind: 'drop', life: [0.9, 1.7], size: [0.035, 0.08], speed: [0.2, 1.4], spread: 1, lift: [1.6, 6.5], scatter: 3.4, drag: 4.5, gravity: 0.15, glow: 1.25, cover: 0.5 };

const MIST_COLOR = new Color('#cfdbe4');
/** Seconds after the sim's spawn event at which most of the body breaks the surface. */
const SURFACE = [0, 0.16];
/** And after which one who comes down on a thread has arrived. */
const LANDS = 0.62;

export function createMotions(kit: Kit): SceneSystem {
  const { ctx, clock, walls, marks, glints, sparks, shards, debris } = kit;
  const { env, anchors } = ctx;

  const crown = (x: number, z: number, radius: number, height: number, life: number, delay: number, power: number) => {
    const wall = walls.add('crown', clock.now, life, x, 0, z);
    wall.born += delay;
    wall.from = radius * 0.55;
    wall.to = radius * 1.25;
    wall.height = height;
    wall.lean = 0.5;
    wall.tint.copy(COLORS.slash).lerp(COLORS.soul, 0.25);
    wall.power = power;
    wall.cover = 0.45;
  };

  /** The pond opens and lets someone out. */
  const rise = (e: Event<'enemySpawn'>) => {
    const { radius, height } = ENEMIES[e.kind];
    const size = e.trait ? ELITE.size : 1;
    const boss = isBoss(e);
    const r = radius * size;
    if (e.kind === 'spider') {
      // She comes from above, and only touches the water.
      crown(e.x, e.z, r * 0.9, height * 0.3, 0.45, LANDS, 0.6);
      return;
    }
    for (const delay of SURFACE) crown(e.x, e.z, r * (delay ? 0.8 : 1.15), height * (delay ? 0.55 : 0.4), boss ? 0.95 : 0.6, delay, 0.75);
    sparks.burst(DROPS, 8 + 14 * r, e.x, 0, e.z, 0, 0.3, 0, COLORS.slash, 0.75 + r * 0.45, 0, 0.22);
    sparks.burst(MIST, 2 + 3 * r, e.x, 0.15, e.z, 0, 0, 0, MIST_COLOR, 0.7 + r * 0.6, 0.05, 0.15);
    const ring = marks.add('ring', clock.now, 0.75, e.x, e.z, r * 2.6);
    ring.from = r * 0.6;
    ring.line = 0.16;
    ring.tint.copy(COLORS.slash);
    ring.power = 0.42;
    ring.cover = 0.15;
    if (boss) {
      debris.burst(24, e.x, e.z, 2.4, 6);
      env.flash(e.x, 1.6, e.z, COLORS.hostile, 1.6, 1.1, 8);
    }
  };

  /** Water flies where he sets off; the lines in the air follow him, see trails.ts. */
  const dash = (e: Event<'dash'>, sim: Readonly<SimState>) => {
    // He brakes at the end, so he gets a little less far than his speed promises.
    const length = PLAYER.dashSpeed * e.duration * 0.87;
    crown(e.x, e.z, 0.42, 0.55, 0.36, 0, 0.9);
    const life = e.duration * 2.1;
    const wake = marks.add('wake', clock.now, life, e.x + e.dirX * length * 0.5, e.z + e.dirZ * length * 0.5, 0.42);
    wake.length = length * 0.55;
    wake.stroke = e.duration / life;
    wake.yaw = Math.atan2(e.dirX, e.dirZ);
    wake.tint.copy(COLORS.soul);
    wake.power = 0.85;
    wake.cover = 0.3;
    sparks.burst(SPRAY, 12, e.x, 0.05, e.z, -e.dirX, 0.35, -e.dirZ, COLORS.slash);
    sparks.burst(MIST, 3, e.x, 0.2, e.z, -e.dirX, 0.1, -e.dirZ, MIST_COLOR);
    debris.burst(5, e.x, e.z, 0.5, 3.4);
    if (sim.blessings.gale > 0) gale(e, length);
  };

  /** The wind that cuts beside him: two long blades of air, and leaves of light torn along. */
  const gale = (e: Event<'dash'>, length: number) => {
    for (const side of [-1, 1]) {
      for (const [out, height, delay] of [[0.75, 0.85, 0.02], [1.05, 1.35, 0.07]]) {
        const x = e.x + e.dirZ * side * out;
        const z = e.z - e.dirX * side * out;
        const cut = glints.add('cut', clock.now, 0.34, x - e.dirX * 0.4, height, z - e.dirZ * 0.4, 0.13);
        cut.born += delay;
        cut.to.set(x + e.dirX * length * 1.1, height * 0.9, z + e.dirZ * length * 1.1);
        cut.tint.copy(BLESSING_COLORS.gale);
        cut.power = 1.25;
        cut.cover = 0.4;
      }
    }
    sparks.burst(BITS, 14, e.x + e.dirX * length * 0.4, 0.9, e.z + e.dirZ * length * 0.4, e.dirX, 0.2, e.dirZ, BLESSING_COLORS.gale, 1, 0, e.duration);
  };

  /** A close call: one quick brush circle around him. */
  const dodge = () => {
    const ring = glints.add('ring', clock.now, 0.36, 0, 0, 0, 1.15);
    ring.follow = anchors.chest;
    ring.start = 0.55;
    ring.line = 0.085;
    ring.stroke = 0.45;
    ring.tint.copy(COLORS.soul);
    ring.power = 1.1;
  };

  /** The pond goes still: a swell runs out from him, and the drops it throws up do not come down again. */
  const still = (e: Event<'still'>) => {
    for (const [i, reach] of [5.5, 11].entries()) {
      const ring = marks.add('ring', clock.now, 0.9 + i * 0.5, e.x, e.z, reach);
      ring.from = 0.5;
      ring.line = 0.34 - i * 0.12;
      ring.tint.copy(COLORS.soul);
      ring.power = 0.95 - i * 0.3;
      ring.cover = 0.25;
    }
    crown(e.x, e.z, 1.5, 0.9, 0.55, 0, 0.9);
    sparks.burst(HANGING, 46, e.x, 0.05, e.z, 0, 1, 0, COLORS.slash);
    env.flash(e.x, 1.4, e.z, COLORS.soul, 2, 0.7, 9);
  };

  const wounded = (e: Event<'playerHit'>) => {
    const { chest } = anchors;
    shards.burst(WOUND, 18, chest.x, chest.y, chest.z, e.dirX, 0.15, e.dirZ, COLORS.hostile);
    sparks.burst(BITS, 7, chest.x, chest.y, chest.z, e.dirX, 0.1, e.dirZ, COLORS.hostile);
    const star = glints.add('star', clock.now, 0.22, chest.x, chest.y, chest.z, 1.35);
    star.turn = rand(0.4, 1.1);
    star.tint.copy(COLORS.hostile);
    star.power = 1.5;
    star.heat = 0.25;
    star.cover = 0.6;
    star.pull = 0.8;
    env.flash(chest.x, chest.y, chest.z, COLORS.hostile, 1.2, 0.3, 3.5);
  };

  /** What he had gathered leaves him. */
  const fallen = () => {
    const { chest, root } = anchors;
    sparks.burst(BLOTS, 18, chest.x, chest.y, chest.z, 0, 0.2, 0, INK);
    sparks.burst(SMOKE, 16, chest.x, 0.8, chest.z, 0, 0.5, 0, COLORS.soul, 1, 0.2, 1.4);
    const ring = marks.add('ring', clock.now, 1.1, root.x, root.z, 3.2);
    ring.from = 0.4;
    ring.line = 0.3;
    ring.tint.copy(COLORS.soul);
    ring.power = 0.6;
  };

  return {
    name: 'vfx.motions',
    onEvent(event, sim) {
      switch (event.type) {
        case 'enemySpawn':
          return rise(event);
        case 'dash':
          return dash(event, sim);
        case 'dodge':
          return dodge();
        case 'still':
          return still(event);
        case 'playerHit':
          return wounded(event);
        case 'playerDeath':
          return fallen();
        default:
      }
    },
    update() {},
    dispose() {},
  };
}
