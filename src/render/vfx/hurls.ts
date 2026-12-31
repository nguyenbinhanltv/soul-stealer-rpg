/** Trùng Lãng: the furrow behind whoever a hard blow sends flying, and the wave that goes up where it strikes the next one. */
import { Color } from 'three';
import { HURL } from '../../game/config';
import type { EnemyState, GameEvent } from '../../game/types';
import type { FrameInfo, SceneSystem } from '../contracts';
import { groundAt } from './ground';
import type { Kit } from './kit';
import { rand } from './math';
import { COLORS, INK } from './shading';
import type { SparkRecipe } from './sparks';

type Collision = Extract<GameEvent, { type: 'collide' }>;

const SPRAY: SparkRecipe = { kind: 'drop', life: [0.3, 0.6], size: [0.025, 0.06], speed: [2, 5], spread: 0.3, lift: [1, 3.2], scatter: 0.15, drag: 0.6, gravity: 12, glow: 0.9, cover: 0.45 };
const DUST: SparkRecipe = { kind: 'puff', life: [0.35, 0.75], size: [0.24, 0.5], speed: [0.4, 1.8], spread: 0.7, lift: [0.2, 0.9], scatter: 0.25, drag: 2.6, gravity: -0.1, glow: 0.8, cover: 0.4 };
const BURST: SparkRecipe = { kind: 'spark', life: [0.16, 0.38], size: [0.05, 0.1], speed: [5, 13], spread: 0.75, lift: [0.4, 4], scatter: 0.1, drag: 4.5, gravity: 9, glow: 2.3, cover: 0.5 };
const BLOTS: SparkRecipe = { kind: 'blot', life: [0.3, 0.55], size: [0.035, 0.08], speed: [2.5, 7], spread: 0.6, lift: [0.5, 2.5], scatter: 0.1, drag: 1.4, gravity: 13, glow: 1, cover: 0.9 };
const PALE = new Color('#c9c3b8');

/** Drops, or puffs of dust, per metre of the way. */
const PER_METRE = { water: 16, stone: 6 };
/** Height at which two bodies meet. */
const CHEST = 0.85;

export function createHurls(kit: Kit): SceneSystem {
  const { ctx, clock, deep, walls, marks, glints, sparks, debris } = kit;
  const { env } = ctx;
  /** Those in flight, and what the last frame still owes them in drops. */
  const flying = new Map<number, number>();

  /** One long streak on the ground, and two in the air that run after the body. */
  const launch = ({ pushX, pushZ, radius, height }: EnemyState, x: number, z: number, speed: number) => {
    // Those whom a heavy fist drives back are driven through dust, see worldHeavy.ts.
    if (deep?.heavy?.ready) return;
    const { now } = clock;
    const dx = pushX / speed;
    const dz = pushZ / speed;
    const length = (speed - HURL.until) / HURL.drag + radius * 2;
    const furrow = marks.add('wake', now, 0.75, x + dx * (length / 2 - radius), z + dz * (length / 2 - radius), radius * 0.95);
    furrow.yaw = Math.atan2(dx, dz);
    furrow.length = length / 2;
    furrow.stroke = 0.45;
    furrow.tint.copy(COLORS.slash);
    furrow.power = 0.7;
    furrow.cover = 0.4;
    for (const side of [-1, 1]) {
      const aside = side * radius * 0.6;
      const y = height * (0.52 + 0.14 * side) + rand(-0.08, 0.08);
      const streak = glints.add('cut', now, 0.2, x + dz * aside - dx * 0.2, y, z - dx * aside - dz * 0.2, 0.045);
      streak.to.set(x + dz * aside + dx * length * 0.8, y, z - dx * aside + dz * length * 0.8);
      streak.stroke = 0.6;
      streak.tint.copy(COLORS.slash);
      streak.power = 0.5;
      streak.cover = 0.2;
    }
  };

  /** Water, or dust, thrown out to both sides. */
  const plough = ({ pushX, pushZ, radius }: EnemyState, x: number, z: number, speed: number, dt: number, owed: number) => {
    const dx = pushX / speed;
    const dz = pushZ / speed;
    const wet = groundAt(x, z, env.biome, env.uniforms.uWaterLevel.value > 0) === 'water';
    let due = owed + speed * dt * PER_METRE[wet ? 'water' : 'stone'];
    for (; due >= 1; due--) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const wide = side * rand(0.3, 0.9) * radius;
      sparks.burst(wet ? SPRAY : DUST, 1, x + dz * wide, 0.08, z - dx * wide, dz * side - dx * 0.4, 0.2, -dx * side - dz * 0.4, wet ? COLORS.slash : PALE);
    }
    return due;
  };

  /** Each one that a wave takes along makes it higher. */
  const collide = ({ x, z, dirX, dirZ, count, otherId }: Collision) => {
    if (otherId === 0) return;
    const { now } = clock;
    const size = 0.85 + 0.2 * count;
    const star = glints.add('star', now, 0.26, x, CHEST, z, size);
    star.turn = rand(0, 1.5);
    star.tint.copy(COLORS.soul);
    star.power = 1.05;
    star.cover = 0.4;
    star.pull = 1;
    const ring = glints.add('ring', now, 0.3, x, CHEST, z, 1.05 * size);
    ring.start = 0.3;
    ring.line = 0.11;
    ring.stroke = 0.3;
    ring.tint.copy(COLORS.soul);
    ring.power = 0.7;
    const crown = walls.add('crown', now, 0.46, x, 0, z);
    crown.from = 0.45;
    crown.to = 1.15 * size;
    crown.height = 0.55 + 0.3 * count;
    crown.lean = 0.6;
    crown.tint.copy(COLORS.slash);
    crown.power = 0.65;
    crown.cover = 0.4;
    const wave = marks.add('ring', now, 0.5, x, z, 1.9 * size);
    wave.from = 0.4;
    wave.line = 0.2;
    wave.tint.copy(COLORS.soul);
    wave.power = 0.5;
    wave.cover = 0.25;
    sparks.burst(BURST, 12 + 4 * count, x, CHEST, z, dirX, 0.3, dirZ, COLORS.slash);
    sparks.burst(BLOTS, 7, x, CHEST, z, dirX, 0.3, dirZ, INK);
    sparks.burst(SPRAY, 10, x, 0.1, z, dirX, 0.7, dirZ, COLORS.slash, 1.2);
    debris.burst(3 + count, x, z, 0.7, 4);
    env.flash(x, 1.1, z, COLORS.slash, 0.8 + 0.3 * count, 0.25, 4.5);
  };

  return {
    name: 'vfx.hurls',
    onEvent(event) {
      if (event.type === 'collide') collide(event);
      else if (event.type === 'runStart') flying.clear();
    },
    update({ foeAlpha: alpha, foeDt: dt }: FrameInfo, { enemies }) {
      for (const enemy of enemies) {
        const { id, pushX, pushZ, surge } = enemy;
        const speed = Math.hypot(pushX, pushZ);
        if (!surge || speed === 0) {
          flying.delete(id);
          continue;
        }
        const x = enemy.px + (enemy.x - enemy.px) * alpha;
        const z = enemy.pz + (enemy.z - enemy.pz) * alpha;
        if (!flying.has(id)) launch(enemy, x, z, speed);
        flying.set(id, plough(enemy, x, z, speed, dt, flying.get(id) ?? 0));
      }
    },
    dispose() {},
  };
}
