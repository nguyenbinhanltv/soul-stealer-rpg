/** What the boat of the dead stirs up: mist along its hull, light on the water under its lanterns, a soul torn free of its paper, and the pole that comes up from below. */
import { Color } from 'three';
import { FERRY } from '../../game/config';
import { lampAt } from '../../game/ferry';
import type { FerryState, GameEvent } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { groundAt } from './ground';
import type { Kit } from './kit';
import { rand, smooth } from './math';
import { COLORS } from './shading';
import type { ShardRecipe } from './shards';
import type { SparkRecipe } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

const MIST: SparkRecipe = { kind: 'puff', life: [1.6, 3], size: [0.5, 1.15], speed: [0.1, 0.5], spread: 0.8, lift: [0.02, 0.22], scatter: 0.7, drag: 1.2, gravity: -0.05, glow: 0.8, cover: 0.24 };
const SPRAY: SparkRecipe = { kind: 'drop', life: [0.35, 0.85], size: [0.025, 0.07], speed: [1, 3.6], spread: 0.6, lift: [2.4, 6], scatter: 0.35, drag: 0.5, gravity: 12, glow: 0.85, cover: 0.45 };
const SOULS: SparkRecipe = { kind: 'mote', life: [0.7, 1.6], size: [0.03, 0.075], speed: [0.3, 1.6], spread: 0.9, lift: [0.4, 1.6], scatter: 0.15, drag: 1.8, gravity: -0.5, glow: 2.4, cover: 0.3 };
const FLECKS: SparkRecipe = { ...SOULS, life: [1.2, 2.4], size: [0.018, 0.04], speed: [0.02, 0.2], lift: [0.15, 0.5], glow: 1.7 };
const STREAKS: SparkRecipe = { kind: 'spark', life: [0.15, 0.4], size: [0.035, 0.07], speed: [4, 10], spread: 0.3, lift: [0.2, 1.8], scatter: 0.1, drag: 4, gravity: 3, glow: 2.2, cover: 0.45 };
const CHIPS: ShardRecipe = { life: [0.6, 1.2], size: [0.02, 0.06], stretch: [0.8, 1.6], speed: [1.2, 4], spread: 0.7, lift: [2.4, 5.5], scatter: 0.4, gravity: 14, tumble: true, glow: 0 };

const MIST_COLOR = new Color('#9fb4c4');
const PAPER = new Color('#cdbb8c');
const STONE = new Color('#6b7076');
const ICE = new Color('#bfe0ee');
/** Metres between two cracks where it breaks its way through the ice. */
const BREAKS = 1.1;

export function createFerryEffects(kit: Kit): SceneSystem {
  const { clock, ctx, glints, marks, scraps, shards, sparks, walls } = kit;
  const { env } = ctx;
  let id = 0;
  let broken = 0;

  const ring = (x: number, z: number, from: number, to: number, life: number, power: number, tint: Color) => {
    const mark = marks.add('ring', clock.now, life, x, z, to);
    mark.from = from;
    mark.line = 0.12;
    mark.tint.copy(tint);
    mark.power = power;
    mark.cover = 0.25;
  };

  const cut = ({ dirX, dirZ, left, souls, x, y, z }: Event<'lampCut'>) => {
    const halo = glints.add('ring', clock.now, 0.3, x, y, z, left > 0 ? 0.95 : 1.5);
    halo.start = 0.15;
    halo.line = 0.06;
    halo.stroke = 0.3;
    halo.tint.copy(COLORS.soul);
    halo.power = 1.2;
    halo.pull = 0.6;
    const star = glints.add('star', clock.now, 0.2, x, y, z, 0.75);
    star.tint.copy(COLORS.soul);
    star.power = 1.3;
    star.cover = 0.4;
    star.pull = 0.7;
    const stroke = glints.add('cut', clock.now, 0.2, x - dirZ * 0.7, y + 0.5, z + dirX * 0.7, 0.045);
    stroke.to.set(x + dirZ * 0.7, y - 0.35, z - dirX * 0.7);
    stroke.tint.copy(COLORS.slash);
    stroke.power = 1.2;
    stroke.cover = 0.45;
    stroke.pull = 0.6;
    scraps.burst(9, x, y, z, dirX, 0.5, dirZ, 3.4, 0.11, PAPER);
    sparks.burst(SOULS, 6 + 3 * souls, x, y, z, dirX, 0.4, dirZ, COLORS.soul);
    sparks.burst(STREAKS, 7, x, y, z, dirX, 0.2, dirZ, COLORS.slash);
    env.flash(x, y, z, COLORS.soul, 1.7, 0.4, 5);
  };

  const strike = ({ radius, x, z }: Event<'poleStrike'>) => {
    const ground = groundAt(x, z, env.biome);
    const column = walls.add('crown', clock.now, 0.55, x, 0, z);
    column.from = 0.25;
    column.to = radius * 0.8;
    column.height = 1.5;
    column.lean = 0.35;
    column.tint.copy(COLORS.hostile);
    column.power = 0.9;
    column.cover = 0.5;
    ring(x, z, 0.2, radius, 0.4, 1, COLORS.hostile);
    if (ground === 'water') {
      sparks.burst(SPRAY, 20, x, 0.05, z, 0, 0.8, 0, COLORS.slash);
      ring(x, z, 0.3, radius * 1.7, 0.8, 0.3, COLORS.slash);
    } else {
      shards.burst(CHIPS, 16, x, 0.05, z, 0, 0.8, 0, ground === 'ice' ? ICE : STONE);
      const crack = marks.add('crack', clock.now, 2.4, x, z, radius * 0.8);
      crack.tint.copy(COLORS.hostile);
      crack.power = 0.7;
      crack.cover = 0.5;
    }
    env.flash(x, 0.8, z, COLORS.hostile, 1.5, 0.35, 5);
  };

  /** Mist runs along its sides, thickest where it has just come out of it. */
  const drift = (ferry: Readonly<FerryState>, dt: number, edge: number) => {
    const [aheadX, aheadZ] = [Math.sin(ferry.facing), Math.cos(ferry.facing)];
    if (rand() > dt * (5 + 22 * edge)) return;
    const along = rand(-4, 3.6);
    const side = rand() < 0.5 ? -0.8 : 0.8;
    sparks.burst(MIST, 1, ferry.x + aheadX * along - aheadZ * side, rand(0.05, 0.05 + 1.3 * edge), ferry.z + aheadZ * along + aheadX * side, -aheadX, 0, -aheadZ, MIST_COLOR);
  };

  const breakIce = (ferry: Readonly<FerryState>) => {
    const gone = ferry.way * ferry.side * FERRY.course.radius;
    if (Math.abs(gone - broken) < BREAKS) return;
    broken = gone;
    const x = ferry.x + Math.sin(ferry.facing) * 3.6;
    const z = ferry.z + Math.cos(ferry.facing) * 3.6;
    if (groundAt(x, z, env.biome) !== 'ice') return;
    const crack = marks.add('crack', clock.now, 3.2, x, z, 1.15);
    crack.yaw = rand(0, 6);
    crack.tint.copy(COLORS.slash);
    crack.power = 0.35;
    crack.cover = 0.35;
    shards.burst(CHIPS, 5, x, 0.05, z, Math.sin(ferry.facing), 0.5, Math.cos(ferry.facing), ICE, 0.8);
  };

  return {
    name: 'vfx.ferry',
    onEvent(event) {
      if (event.type === 'lampCut') cut(event);
      else if (event.type === 'poleStrike') strike(event);
      else if (event.type === 'ferryCome') sparks.burst(MIST, 16, event.x, 0.6, event.z, 0, 0.1, 0, MIST_COLOR, 1.5);
      else if (event.type === 'ferryGone') id = 0;
    },
    update({ simDt, time }, { ferry }) {
      if (!ferry || ferry.waits > 0) return;
      if (id !== ferry.id) {
        id = ferry.id;
        broken = -Infinity;
      }
      const here = smooth(0, 3.4, (FERRY.course.from - Math.abs(ferry.way)) * FERRY.course.radius);
      ferry.lamps.forEach((gone, lamp) => {
        if (gone >= 0) return;
        const { x, z } = lampAt(ferry, lamp);
        marks.glow(x, z, 0.85, COLORS.soul, here * (0.36 + 0.05 * Math.sin(time * 4.1 + lamp * 2)), 0.05 * here);
        if (rand() < simDt * 1.4) sparks.burst(FLECKS, 1, x, FERRY.height + 0.2, z, 0, 1, 0, COLORS.soul);
      });
      if (simDt === 0) return;
      drift(ferry, simDt, 1 - here);
      breakIce(ferry);
    },
    dispose() {},
  };
}
