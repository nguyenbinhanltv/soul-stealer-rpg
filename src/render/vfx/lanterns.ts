/**
 * Thạch Đăng Vệ is a lantern of stone that walks. Where he comes down, calls his men or lets his fire out, the roof of a lantern is
 * printed on the floor, eight beams that cross at the corners: everybody else's ring is round, and his has corners. Ink that has cooled, so that nobody takes it for a warning.
 */
import { Color } from 'three';
import type { EnemyState, SimState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { createHand, TAU } from './crafts/lines';
import { groundAt } from './ground';
import type { Kit } from './kit';
import { rand } from './math';
import { whose } from './pool';
import { COLORS } from './shading';
import { BLOCKS, DUST, DUST_COLOR } from './slabs';
import type { SparkRecipe } from './sparks';
import { STROKE } from './strokes';

const SIDES = 8;
/** How far a beam goes on beyond its corner, as a share of its length. */
const CROSSES = 0.14;
/** Strokes at once: a roof with its ribs, and a smaller one for each of five men and the way to them. */
const LINES = 72;
/** The fire in him that the blow shakes out through his windows. */
const SPILT: SparkRecipe = { kind: 'mote', life: [0.35, 0.85], size: [0.05, 0.13], speed: [2.5, 6], spread: 0.35, lift: [1, 3.4], scatter: 0.25, drag: 2.2, gravity: 5, glow: 2, cover: 0.5 };
/** Seconds in which a print is written, and until it has worn away. */
const PRINT = { runs: 0.12, dries: 2.1 };
/** From him to where his men rise. */
const VEIN = { runs: 0.2, dries: 1.1, half: 0.3, from: 0.9 };
/** The ring in which his salvos set out, in metres round him. */
const MUZZLE = 2.5;
const STONE = new Color('#6f7072');

/** The lantern that has just come down here out of a leap, if it was one. */
export const landerAt = ({ x, z }: Readonly<{ x: number; z: number }>, sim: Readonly<SimState>): EnemyState | undefined =>
  sim.enemies.find((foe) => foe.kind === 'warden' && foe.attack === 'leap' && Math.hypot(foe.x - x, foe.z - z) < 1);

export function createLanterns(kit: Kit): SceneSystem {
  const { clock, ctx, marks, shards, sparks } = kit;
  const { env } = ctx;
  const hand = createHand(kit, LINES);
  const isWet = (x: number, z: number) => groundAt(x, z, env.biome, env.uniforms.uWaterLevel.value > 0) === 'water';

  /** The beams of the roof, which cross at its corners, and its ribs if it is large enough to have any. */
  const print = (x: number, z: number, radius: number, turn: number, half: number, runs: number, life: number, ribs: boolean, delay = 0) => {
    const born = clock.now + delay;
    for (let i = 0; i < SIDES; i++) {
      const a = turn + ((i - 0.5) / SIDES) * TAU, b = a + TAU / SIDES;
      const [ax, az, bx, bz] = [x + Math.sin(a) * radius, z + Math.cos(a) * radius, x + Math.sin(b) * radius, z + Math.cos(b) * radius];
      const [ox, oz] = [(bx - ax) * CROSSES, (bz - az) * CROSSES];
      hand.write(STROKE.line, ax - ox, az - oz, half, runs, life, { tx: bx + ox, tz: bz + oz, strength: 0.5, born });
      if (ribs) hand.write(STROKE.line, x + (ax - x) * 0.38, z + (az - z) * 0.38, half * 0.7, runs, life * 0.85, { tx: x + (ax - x) * 1.2, tz: z + (az - z) * 1.2, strength: 0.4, born });
    }
  };

  const land = (x: number, z: number, radius: number, facing: number) => {
    const wet = isWet(x, z);
    print(x, z, radius * 0.97, facing, radius * 0.11, PRINT.runs, PRINT.dries, true);
    for (let i = 0; i < SIDES; i++) {
      const a = facing + (i / SIDES) * TAU;
      const [dx, dz] = [Math.sin(a), Math.cos(a)];
      const [px, pz] = [x + dx * radius * 0.45, z + dz * radius * 0.45];
      // Four windows and four walls.
      if (i % 2) {
        sparks.burst(SPILT, 7, px, 0.5, pz, dx, 0.25, dz, COLORS.hostile);
        const light = marks.add('wake', clock.now, 0.34, x + dx * radius * 0.75, z + dz * radius * 0.75, radius * 0.16);
        light.yaw = a;
        light.length = radius * 0.5;
        light.stroke = 0.25;
        light.tint.copy(COLORS.hostile);
        light.power = 0.9;
        light.cover = 0.25;
      } else if (!wet) {
        sparks.burst(DUST, 4, px, 0.2, pz, dx, 0.2, dz, DUST_COLOR, 1.15);
        shards.burst(BLOCKS, 4, px, 0.1, pz, dx, 0.7, dz, STONE, 1.1);
      }
    }
  };

  /** Ink runs from him to where somebody is about to get up. */
  const call = (foe: EnemyState, x: number, z: number) => {
    const way = Math.atan2(x - foe.x, z - foe.z);
    const [dx, dz] = [Math.sin(way), Math.cos(way)];
    hand.write(STROKE.sweep, foe.x + dx * VEIN.from, foe.z + dz * VEIN.from, VEIN.half, VEIN.runs, VEIN.dries, { tx: x - dx * 0.7, tz: z - dz * 0.7, sways: rand(0.25, 0.4) * (Math.random() < 0.5 ? 1 : -1), opens: 0.5, strength: 0.6 });
    print(x, z, 1.05, way, 0.13, 0.1, VEIN.dries + 0.3, false, VEIN.runs * 0.8);
  };

  return {
    name: 'vfx.lanterns',
    onEvent(event, sim) {
      if (event.type !== 'groundImpact' && event.type !== 'enemySpawn' && event.type !== 'enemyAttack') return;
      whose.own = false;
      if (event.type === 'groundImpact') {
        const foe = event.hostile && landerAt(event, sim);
        if (foe) land(event.x, event.z, event.radius, foe.facing);
      } else {
        const lord = sim.enemies.find(({ kind }) => kind === 'warden');
        if (lord && event.type === 'enemySpawn') {
          if (lord.attack === 'summon' && event.kind !== 'warden') call(lord, event.x, event.z);
        } else if (lord && event.type === 'enemyAttack' && event.enemyId === lord.id) {
          if (event.attack === 'barrage') print(lord.x, lord.z, MUZZLE, lord.facing, 0.26, 0.14, lord.animDuration + 0.6, false);
          else if (event.attack === 'summon') print(lord.x, lord.z, 1.9, lord.facing, 0.24, 0.1, VEIN.dries, false);
        }
      }
      whose.own = true;
    },
    update: () => hand.draw(),
    dispose() {},
  };
}
