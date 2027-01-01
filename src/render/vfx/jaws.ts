/**
 * Vạn Cốt lets his skull fall on somebody and closes his jaws. They are those of a man: two bows of broad teeth, one inside the other,
 * open towards himself. They stay on the floor as long as his head lies there, as foam on the pond and as ink on stone.
 */
import { Color } from 'three';
import { GIANT } from '../../game/config';
import type { SimState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { createHand } from './crafts/lines';
import { groundAt } from './ground';
import type { Kit } from './kit';
import { rand } from './math';
import { whose } from './pool';
import { COLORS } from './shading';
import type { ShardRecipe } from './shards';
import { BLOCKS, DUST, DUST_COLOR } from './slabs';
import type { SparkRecipe } from './sparks';
import { STROKE } from './strokes';

/** Half the bow that a jaw is, in radians: a little more than a half circle. */
const BOW = 1.75;
/** The upper jaw, and the lower one inside it: teeth, metres from the middle, how long and how wide they are, and when they meet. */
const JAWS = [
  { teeth: 9, radius: 2.45, long: 1, half: 0.36, delay: 0 },
  { teeth: 6, radius: 1.25, long: 0.62, half: 0.3, delay: 0.05 },
];
const PRINT = { runs: 0.06, dries: 1.9 };
/** Water or ink that stands up round his jaws, metres high. */
const SHEETS = { many: 15, size: [1.7, 2.9], fast: 2.6 } as const;
const INKED = { many: 11, size: [1.1, 2], fast: 3.4 } as const;
const BONE = new Color('#cfc4a4');
const MIST = new Color('#9fc0c8');

const DROPS: SparkRecipe = { kind: 'drop', life: [0.5, 1], size: [0.04, 0.1], speed: [3, 8], spread: 0.5, lift: [3, 8], scatter: 0.5, drag: 0.6, gravity: 13, glow: 0.9, cover: 0.45 };
const HAZE: SparkRecipe = { kind: 'puff', life: [0.5, 1], size: [0.5, 1], speed: [1, 3], spread: 0.7, lift: [0.5, 1.6], scatter: 0.6, drag: 2.6, gravity: -0.1, glow: 0.8, cover: 0.3 };
const CHIPS: ShardRecipe = { life: [0.6, 1.2], size: [0.05, 0.13], stretch: [0.9, 1.5], speed: [2, 6], spread: 0.7, lift: [3, 7], scatter: 0.5, gravity: 16, tumble: true, glow: 0 };

export function createJaws(kit: Kit): SceneSystem {
  const { clock, ctx, debris, marks, shards, sparks, stamps, walls } = kit;
  const { env } = ctx;
  const hand = createHand(kit, 44);

  const isWet = (x: number, z: number) => groundAt(x, z, env.biome, env.uniforms.uWaterLevel.value > 0) === 'water';

  const print = (x: number, z: number, heading: number) => {
    for (const { teeth, radius, long, half, delay } of JAWS)
      for (let i = 0; i < teeth; i++) {
        const angle = heading + ((i + 0.5) / teeth - 0.5) * 2 * BOW, [dx, dz] = [Math.sin(angle), Math.cos(angle)];
        const out = radius * rand(0.97, 1.03), from = [x + dx * out, z + dz * out] as const, water = isWet(...from);
        hand.write(STROKE.line, ...from, half, PRINT.runs, PRINT.dries * rand(0.85, 1.1), {
          tx: x + dx * (out - long),
          tz: z + dz * (out - long),
          born: clock.now + delay,
          ...(water ? { tint: COLORS.slash, strength: 0.8, cools: 1.3 } : { strength: 0.25, cools: 13 }),
        });
      }
  };

  /** What his teeth press out from between them, most of it ahead of him. */
  const press = (x: number, z: number, heading: number, { many, size, fast }: typeof SHEETS | typeof INKED, tint: Color) => {
    for (let i = 0; i < many; i++) {
      const angle = heading + ((i + rand(0.2, 0.8)) / many - 0.5) * 2 * (BOW + 0.3), [dx, dz] = [Math.sin(angle), Math.cos(angle)];
      const stamp = stamps.add('spray', clock.now + rand(0, 0.04), rand(0.4, 0.62), x + dx * 1.9, 0.05, z + dz * 1.9, rand(...size));
      stamp.faces = false;
      stamp.print.root = 0.03;
      stamp.print.hand = i % 2 ? 1 : -1;
      stamp.print.way.set(dx * 0.7, rand(0.8, 1.3), dz * 0.7).normalize();
      stamp.print.tint.copy(tint);
      stamp.drift.set(dx * fast, 1, dz * fast);
      stamp.drag = 2.4;
      stamp.starts = 0.35;
      stamp.grows = 0.12;
      stamp.wears = 0.4;
      stamp.cools = tint === COLORS.slash ? 1.5 : 5;
    }
  };

  /** Everything that lay under it goes up. */
  const plunge = (x: number, z: number, heading: number) => {
    const wall = walls.add('crown', clock.now, 0.75, x, 0, z);
    wall.from = 1.4;
    wall.to = 3.1;
    wall.height = 2.5;
    wall.lean = 0.5;
    wall.tint.copy(COLORS.slash);
    wall.power = 0.95;
    wall.cover = 0.45;
    press(x, z, heading, SHEETS, COLORS.slash);
    sparks.burst(DROPS, 34, x, 0.2, z, Math.sin(heading) * 0.4, 0.8, Math.cos(heading) * 0.4, COLORS.slash);
    sparks.burst(HAZE, 7, x, 0.4, z, 0, 0.4, 0, MIST);
  };

  /** Stone cracks between them instead. */
  const crunch = (x: number, z: number, heading: number) => {
    press(x, z, heading, INKED, COLORS.hostile);
    const crack = marks.add('crack', clock.now, 2.6, x, z, 2.6);
    crack.line = 0.055;
    crack.tint.copy(COLORS.hostile);
    crack.power = 0.9;
    crack.cover = 0.85;
    shards.burst(BLOCKS, 16, x, 0.15, z, 0, 0.8, 0, DUST_COLOR);
    sparks.burst(DUST, 16, x, 0.2, z, 0, 0.3, 0, DUST_COLOR, 1.2);
  };

  const close = ({ giant }: Readonly<SimState>) => {
    if (!giant) return;
    const { x, z } = giant, { home } = GIANT, heading = Math.atan2(x - home.x, z - home.z);
    print(x, z, heading);
    (isWet(x, z) ? plunge : crunch)(x, z, heading);
    shards.burst(CHIPS, 14, x, 0.5, z, 0, 0.7, 0, BONE);
    debris.burst(12, x, z, 1.8, 6);
    env.flash(x, 1, z, COLORS.hostile, 2, 0.35, 7);
  };

  return {
    name: 'vfx.jaws',
    onEvent(event, sim) {
      if (event.type !== 'enemyAttack' || event.attack !== 'gnaw' || event.enemyId !== sim.giant?.enemyId) return;
      whose.own = false;
      close(sim);
      whose.own = true;
    },
    update() {
      hand.draw();
    },
    dispose() {},
  };
}
