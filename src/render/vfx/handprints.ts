/**
 * Vạn Cốt puts his hand to the floor as others put their seal to a paper. Every bone of it is printed in ink where it really lies,
 * drops shoot out between the fingers, and when he lifts the hand the print is still there. Where both of his palms meet, the ink
 * between them has only two ways out. All of it has cooled, so that nobody takes it for a warning; the cracks are in scars.ts.
 */
import { Color, type Vector3 } from 'three';
import type { GiantState, SimState } from '../../game/types';
import type { FrameInfo, SceneSystem } from '../contracts';
import { createHand } from './crafts/lines';
import { groundAt } from './ground';
import type { Kit } from './kit';
import { lerp, rand } from './math';
import { whose } from './pool';
import { COLORS, INK } from './shading';
import { BLOCKS, DUST, DUST_COLOR } from './slabs';
import type { SparkRecipe } from './sparks';
import { STROKE } from './strokes';

/** In the list of a hand: its wrist, and then for each finger three joints and the tip. */
const FINGERS = 5;
const JOINTS = 4;
/** Strokes at once: two prints, and what two palms press out. */
const LINES = 80;
/** Half the width of a bone in ink, what it leaves free at either joint, and seconds until the print has worn away. */
const PRINT = { half: 0.21, free: 0, runs: 0.07, dries: 6.5 };
/** Ink that runs on beyond a fingertip. */
const SPURT = { long: [1.2, 2.1], half: 0.2, runs: 0.1, dries: 2.2 } as const;
/** The seam between both palms: how far it goes to either side, and the two beside it. */
const SEAM = { long: 5.2, half: 0.72, runs: 0.13, dries: 2.8, beside: 0.36 };
const STONE = new Color('#6b7076');

const DROPS: SparkRecipe = { kind: 'blot', life: [0.35, 0.7], size: [0.05, 0.16], speed: [5, 12], spread: 0.22, lift: [1.2, 4.5], scatter: 0.25, drag: 1, gravity: 13, glow: 1, cover: 0.95 };

type Spot = Readonly<{ x: number; z: number }>;

/** Which of his blows has just come down here, if it was one that he lays down with his hands. */
export const layerAt = ({ x, z }: Spot, { enemies, giant }: Readonly<SimState>): 'palm' | 'clap' | undefined => {
  if (!giant || Math.hypot(giant.x - x, giant.z - z) > 0.1) return undefined;
  const attack = enemies.find(({ id }) => id === giant.enemyId)?.attack;
  return attack === 'palm' || attack === 'clap' ? attack : undefined;
};

/** From his wrist, where the fingers of a hand go that lies flat on the floor. */
export const fingersOf = (bones: readonly Vector3[], each: (tip: Vector3, heading: number, finger: number) => void): void => {
  const wrist = bones[0];
  for (let i = 0; i < FINGERS; i++) {
    const tip = bones[1 + i * JOINTS + JOINTS - 1];
    each(tip, Math.atan2(tip.x - wrist.x, tip.z - wrist.z), i);
  }
};

export function createHandprints(kit: Kit): SceneSystem {
  const { clock, ctx, shards, sparks, stamps } = kit;
  const { env } = ctx;
  const hand = createHand(kit, LINES);
  /** The hand that came down with the last tick. Its bones lie where they belong once he has been drawn. */
  let lands = -1;

  const isWet = (x: number, z: number) => groundAt(x, z, env.biome, env.uniforms.uWaterLevel.value > 0) === 'water';

  /** Ink that is pressed out and stands up as it goes. */
  const spray = (x: number, z: number, heading: number, size: number, rises: number, fast: number, delay = 0) => {
    const stamp = stamps.add('spray', clock.now + delay, rand(0.36, 0.52), x, 0.12, z, size);
    const [dx, dz] = [Math.sin(heading), Math.cos(heading)];
    stamp.faces = false;
    stamp.print.root = 0.03;
    stamp.print.hand = Math.random() < 0.5 ? 1 : -1;
    stamp.print.way.set(dx, rises, dz).normalize();
    stamp.print.tint.copy(COLORS.hostile);
    stamp.drift.set(dx * fast, 0.4, dz * fast);
    stamp.drag = 3.4;
    stamp.starts = 0.35;
    stamp.grows = 0.1;
    stamp.wears = 0.4;
    stamp.seams = 1;
    stamp.cools = 5;
    stamp.near = 0.35;
  };

  const bone = (a: Readonly<Vector3>, b: Readonly<Vector3>, half: number) => {
    const from = PRINT.free, to = 1 - PRINT.free;
    hand.write(STROKE.line, lerp(a.x, b.x, from), lerp(a.z, b.z, from), half, PRINT.runs, PRINT.dries, { tx: lerp(a.x, b.x, to), tz: lerp(a.z, b.z, to), strength: 0.2, cools: 12 });
  };

  const press = (bones: readonly Vector3[]) => {
    const wrist = bones[0];
    const wet = isWet(wrist.x, wrist.z);
    fingersOf(bones, (tip, heading, i) => {
      const first = 1 + i * JOINTS;
      const [dx, dz] = [Math.sin(heading), Math.cos(heading)];
      if (!wet) {
        // The thumb is stouter, and the little finger the thinnest of them.
        const half = PRINT.half * (i === 0 ? 1.15 : i === FINGERS - 1 ? 0.85 : 1);
        bone(wrist, bones[first], half * 0.9);
        for (let j = 0; j < JOINTS - 1; j++) bone(bones[first + j], bones[first + j + 1], half);
        const long = rand(...SPURT.long);
        hand.write(STROKE.line, tip.x + dx * 0.1, tip.z + dz * 0.1, SPURT.half, SPURT.runs, SPURT.dries, { tx: tip.x + dx * long, tz: tip.z + dz * long, opens: 0.6, strength: 0.25, cools: 12 });
        sparks.burst(DUST, 2, tip.x, 0.15, tip.z, dx, 0.2, dz, DUST_COLOR, 1.2);
        shards.burst(BLOCKS, 2, tip.x, 0.1, tip.z, dx, 0.7, dz, STONE);
      }
      spray(tip.x, tip.z, heading + rand(-0.12, 0.12), rand(1.5, 2.3), 0.4, 4);
      sparks.burst(DROPS, 6, tip.x, 0.2, tip.z, dx, 0.2, dz, INK);
    });
  };

  const meet = ({ x, z, along }: Readonly<GiantState>) => {
    const wet = isWet(x, z);
    for (const way of [1, -1]) {
      const heading = along + (way * Math.PI) / 2;
      for (const aside of [0, 1, -1]) {
        const a = heading + aside * SEAM.beside, share = aside ? 0.62 : 1;
        const [dx, dz] = [Math.sin(a), Math.cos(a)];
        if (!wet) hand.write(STROKE.line, x + dx * 0.3, z + dz * 0.3, SEAM.half * (aside ? 0.55 : 1), SEAM.runs, SEAM.dries * (aside ? 0.75 : 1), { tx: x + dx * SEAM.long * share, tz: z + dz * SEAM.long * share, opens: 0.5, strength: 0.25, cools: 14 });
        spray(x + dx * 0.5, z + dz * 0.5, a, aside ? 2.3 : 3.3, aside ? 0.95 : 0.5, 6, aside ? 0.03 : 0);
      }
      sparks.burst(DROPS, 22, x, 0.9, z, Math.sin(heading), 0.15, Math.cos(heading), INK, 1.15);
    }
  };

  return {
    name: 'vfx.handprints',
    onEvent(event, sim) {
      if (event.type === 'runStart') lands = -1;
      if (event.type !== 'groundImpact' || !event.hostile || !sim.giant) return;
      const blow = layerAt(event, sim);
      if (blow === 'palm') lands = sim.giant.side === 1 ? 0 : 1;
      else if (blow === 'clap') {
        whose.own = false;
        meet(sim.giant);
        whose.own = true;
      }
    },
    update(_frame: FrameInfo, { giant }) {
      if (lands >= 0 && giant) {
        whose.own = false;
        press(ctx.giant.hands[lands]);
        whose.own = true;
      }
      lands = -1;
      hand.draw();
    },
    dispose() {},
  };
}
