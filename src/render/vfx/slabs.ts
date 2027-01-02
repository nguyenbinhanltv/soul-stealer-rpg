/**
 * Where a stone brute strikes, its two fists press the ink out of the floor: a blot under each of them and broad jets ahead, where the
 * blow goes. All of it lies on the ground, so the ring that runs out from there stays the only thing that stands. A few blocks fly.
 */
import { Color } from 'three';
import type { EnemyState, GameEvent, SimState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { groundAt } from './ground';
import type { Kit } from './kit';
import { rand } from './math';
import { writer } from './pounces';
import type { ShardRecipe } from './shards';
import type { SparkRecipe } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

/** The stone that it is made of, the floor in winter, and the dust of both. */
const STONE = new Color('#6f7072');
const ICE = new Color('#a9c4d6');
export const DUST_COLOR = new Color('#b9b2a6');
/** Jets of ink ahead of the blow: how many, radians to either side of where the brute looks, and how long, in shares of its radius. */
const JETS = { many: 5, wide: 1.5, long: [0.85, 1.05], life: 1.1 } as const;
/** Fire in the seams of the ink: next to none, for the ring behind it is the fire. */
const COOL = 0.15;
/** Metres from the middle to either fist. */
const FISTS = 0.42;
/** From which share of the windup on the floor jumps, and seconds from one stone that does to the next. */
const TREMBLES = { from: 0.45, every: 0.05 };

const HOPS: ShardRecipe = { life: [0.35, 0.55], size: [0.03, 0.07], stretch: [0.8, 1.3], speed: [0.1, 0.5], spread: 1, lift: [1.1, 2.2], scatter: 0.1, gravity: 12, tumble: true, glow: 0 };
export const BLOCKS: ShardRecipe = { life: [0.8, 1.4], size: [0.07, 0.17], stretch: [0.85, 1.3], speed: [2, 5], spread: 0.45, lift: [2.6, 5.6], scatter: 0.3, gravity: 17, tumble: true, glow: 0 };
export const DUST: SparkRecipe = { kind: 'puff', life: [0.5, 1], size: [0.4, 0.8], speed: [1, 3], spread: 0.7, lift: [0.3, 1.2], scatter: 0.3, drag: 2.8, gravity: -0.1, glow: 0.95, cover: 0.6 };

/** The brute whose fists have just come down here, if they are those of one. */
export const slammerAt = ({ x, z }: Readonly<{ x: number; z: number }>, sim: Readonly<SimState>): EnemyState | undefined =>
  sim.enemies.find((foe) => foe.kind === 'brute' && foe.anim === 'attack' && foe.attack === 'slam' && Math.hypot(foe.x - x, foe.z - z) < 2.4);

/** Both of its fists in the floor. */
export const fistsOf = ({ x, z }: Readonly<{ x: number; z: number }>, facing: number, each: (x: number, z: number, side: number) => void): void => {
  for (const side of [1, -1]) each(x + Math.cos(facing) * side * FISTS, z - Math.sin(facing) * side * FISTS, side);
};

export function createSlabs(kit: Kit): SceneSystem {
  const { clock, ctx, shards, sparks } = kit;
  const { env } = ctx;
  const lay = writer(kit);
  let hopped = 0;

  const tintAt = (x: number, z: number) => (groundAt(x, z, env.biome, env.uniforms.uWaterLevel.value > 0) === 'ice' ? ICE : STONE);

  const slam = (e: Event<'groundImpact'>, { facing }: EnemyState) => {
    const { x, z, radius } = e;
    for (let i = 0; i < JETS.many; i++) {
      const u = (2 * i) / (JETS.many - 1) - 1;
      // The longest go where the blow goes.
      const long = radius * rand(...JETS.long) * (1.1 - 0.4 * u * u);
      lay('spray', x, z, facing + u * JETS.wide + rand(-0.12, 0.12), radius * 0.15, long, JETS.life, 0.015 * Math.abs(u)).seams = COOL;
    }
    fistsOf(e, facing, (fx, fz, side) => {
      const way = facing + side * 0.9;
      const blot = lay('blot', fx, fz, way, 0, radius * 0.75, JETS.life);
      blot.print.root = 0.5;
      blot.seams = COOL;
      blot.starts = 0.5;
      sparks.burst(DUST, 4, fx, 0.15, fz, Math.sin(way), 0.35, Math.cos(way), DUST_COLOR);
      shards.burst(BLOCKS, 3, fx, 0.1, fz, Math.sin(way), 0.7, Math.cos(way), tintAt(fx, fz), 1.25);
    });
  };

  /** Small stones jump on the spot that it is about to hit. */
  const tremble = (sim: Readonly<SimState>) => {
    if (clock.now - hopped < TREMBLES.every) return;
    for (const foe of sim.enemies) {
      if (foe.kind !== 'brute' || foe.anim !== 'windup' || foe.animTime < foe.animDuration * TREMBLES.from) continue;
      const warning = sim.telegraphs.find(({ ownerId }) => ownerId === foe.id);
      if (!warning) continue;
      hopped = clock.now;
      const angle = rand(0, Math.PI * 2);
      const far = Math.sqrt(Math.random()) * 1.7;
      const [x, z] = [warning.x + Math.sin(angle) * far, warning.z + Math.cos(angle) * far];
      shards.burst(HOPS, 2, x, 0.03, z, 0, 1, 0, tintAt(x, z), 0.7 + 0.5 * (foe.animTime / foe.animDuration));
    }
  };

  return {
    name: 'vfx.slabs',
    onEvent(event, sim) {
      if (event.type !== 'groundImpact' || !event.hostile) return;
      const foe = slammerAt(event, sim);
      if (!foe) return;
      slam(event, foe);
    },
    update(_, sim) {
      tremble(sim);
    },
    dispose() {},
  };
}
