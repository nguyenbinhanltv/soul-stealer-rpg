/**
 * Where a stone brute strikes, the floor answers. Its two fists go in side by side, and what they press down comes up again round
 * them: crags that lean away from the blow, red in their clefts for a moment, and sink back. If a ring runs out from there, it lifts
 * lower ones behind its front, so that nobody takes them for the ring itself.
 */
import { Color } from 'three';
import type { EnemyState, GameEvent, ShockwaveState, SimState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { groundAt } from './ground';
import { Growths } from './growths';
import type { Kit } from './kit';
import { hash, rand } from './math';
import { COLORS } from './shading';
import type { ShardRecipe } from './shards';
import { scaledCount, type SparkRecipe } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

/** The stone that it is made of, the floor in winter, and the dust of both. */
const STONE = new Color('#6f7072');
const ICE = new Color('#a9c4d6');
export const DUST_COLOR = new Color('#b9b2a6');
/** Crags round the blow: how many, in which share of its radius, and radians to either side of where the brute looks. Behind them it stands itself. */
const CRAGS = { many: 9, at: 0.68, wide: 2.0, height: [0.95, 1.5], girth: [0.85, 1.15], lean: [0.6, 0.95], life: [0.8, 1.05] } as const;
/** Those that the ring lifts: where, how many, and seconds that they come after its front. */
const LIFTED = { /** Metres a second that the ring runs, as the rules have it. */ speed: 8,  at: [3.3, 4.5, 5.6], many: [9, 11, 13], after: 0.05, height: [0.4, 0.65], girth: [0.5, 0.7], life: 0.42 } as const;
/** Nobody has one come up through their feet. */
const CLEAR = 1;
/** How much of the red that warns is in their clefts: they have struck already. */
const EMBERS = 0.42;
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
  const { clock, ctx, shards, sparks, uniforms } = kit;
  const { env } = ctx;
  /** Of the colour that warns, which a player may have changed. */
  const embers = new Color();
  const crags = new Growths(ctx, uniforms, 'peak', 72, ctx.assets.parts('props', 'stone_peak')[0].geometry.clone(), embers);
  let hopped = 0;

  const tintAt = (x: number, z: number) => (groundAt(x, z, env.biome, env.uniforms.uWaterLevel.value > 0) === 'ice' ? ICE : STONE);

  const lift = (x: number, z: number, angle: number, delay: number, life: number, lean: number, height: number, girth: number, sim: Readonly<SimState>) => {
    if (Math.hypot(x - sim.player.x, z - sim.player.z) < CLEAR) return;
    crags.grow(clock.now + delay, life, x, z, angle, lean, height, girth, tintAt(x, z), 0);
  };

  const slam = (e: Event<'groundImpact'>, { facing }: EnemyState, sim: Readonly<SimState>) => {
    const { x, z, radius } = e;
    for (let i = 0; i < CRAGS.many; i++) {
      const u = ((i + rand(0.2, 0.8)) / CRAGS.many) * 2 - 1;
      const angle = facing + u * CRAGS.wide;
      const far = radius * (CRAGS.at + rand(-0.1, 0.12));
      // The highest stand ahead of it, where the blow goes.
      const bulk = 1 - 0.45 * u * u;
      lift(x + Math.sin(angle) * far, z + Math.cos(angle) * far, angle, 0.02 * Math.abs(u), rand(...CRAGS.life), rand(...CRAGS.lean), bulk * rand(...CRAGS.height), (0.5 + 0.5 * bulk) * rand(...CRAGS.girth), sim);
    }
    fistsOf(e, facing, (fx, fz, side) => {
      const way = facing + side * 0.9;
      sparks.burst(DUST, 7, fx, 0.15, fz, Math.sin(way), 0.35, Math.cos(way), DUST_COLOR);
      shards.burst(BLOCKS, 5, fx, 0.1, fz, Math.sin(way), 0.7, Math.cos(way), tintAt(fx, fz));
    });
  };

  const ring = (wave: Readonly<ShockwaveState>, sim: Readonly<SimState>) => {
    LIFTED.at.forEach((far, row) => {
      if (far > wave.maxRadius) return;
      const many = scaledCount(LIFTED.many[row], ctx.quality.particles);
      const turn = hash(wave.id + row) * Math.PI * 2;
      const lower = 1 - 0.22 * row;
      for (let i = 0; i < many; i++) {
        const angle = turn + ((i + rand(-0.25, 0.25)) / many) * Math.PI * 2;
        lift(wave.x + Math.sin(angle) * far, wave.z + Math.cos(angle) * far, angle, far / LIFTED.speed + LIFTED.after, LIFTED.life, rand(0.5, 0.9), lower * rand(...LIFTED.height), lower * rand(...LIFTED.girth), sim);
      }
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
      slam(event, foe, sim);
      const wave = sim.shockwaves.find((its) => its.hostile && Math.hypot(its.x - event.x, its.z - event.z) < 0.1);
      if (wave) ring(wave, sim);
    },
    update(_, sim) {
      tremble(sim);
      embers.copy(COLORS.hostile).multiplyScalar(EMBERS);
      crags.flush(clock.now);
    },
    dispose: () => crags.dispose(),
  };
}
