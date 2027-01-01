/** The kiln. Fire runs out of the fan in tongues and leaves soot, and what the potter breaks flies about in shards. */
import { Color } from 'three';
import type { Cast } from '../../../game/workshops/types';
import type { Kit } from '../kit';
import { lerp, rand } from '../math';
import type { ShardRecipe } from '../shards';
import type { SparkRecipe } from '../sparks';
import { mirror } from '../stamps';
import { STROKE } from '../strokes';
import { TAU, type Hand } from './lines';

/** More yellow than any warning. */
const FIRE = new Color('#ff8b2b');
const SOOT = new Color('#2b211c');
const CLAY = new Color('#a8643f');
const GLAZE = new Color('#d8cdb4');

const FLAME: SparkRecipe = { kind: 'puff', life: [0.2, 0.42], size: [0.2, 0.5], speed: [5, 11], spread: 0.2, lift: [0.5, 2.4], scatter: 0.4, drag: 2.6, gravity: -3, glow: 4, cover: 0.35 };
const EMBERS: SparkRecipe = { kind: 'mote', life: [0.6, 1.5], size: [0.03, 0.075], speed: [1.5, 6], spread: 0.35, lift: [0.8, 3.2], scatter: 0.5, drag: 1.6, gravity: -0.8, glow: 2.6, cover: 0.35 };
const SMOKE: SparkRecipe = { kind: 'puff', life: [0.7, 1.5], size: [0.5, 1.1], speed: [0.4, 1.8], spread: 0.6, lift: [0.7, 1.9], scatter: 0.6, drag: 1.6, gravity: -0.5, glow: 0.8, cover: 0.42 };
const DUST: SparkRecipe = { kind: 'puff', life: [0.5, 1.1], size: [0.45, 1], speed: [1.5, 4.2], spread: 0.5, lift: [0.2, 1], scatter: 0.3, drag: 2.8, gravity: -0.1, glow: 1, cover: 0.45 };
const SHERDS: ShardRecipe = { life: [0.9, 1.7], size: [0.04, 0.11], stretch: [1, 2.2], speed: [2, 6], spread: 0.45, lift: [2.2, 5.5], scatter: 0.4, gravity: 16, tumble: true, glow: 0 };

/** Height of a splash for its width. */
const CROWN = 0.62;
/** Seconds that the fire needs to the end of its way, and that its soot stays. */
const RUNS = 0.2;
const STAYS = 1.5;

export function createKiln({ clock, ctx, marks, shards, sparks, stamps, walls }: Kit, { lay, write }: Hand) {
  /** Fire that leaps up where it has just come along, black at its root, and is gone. */
  const lick = (x: number, z: number, angle: number, size: number, delay: number) => {
    const flame = stamps.add('crown', clock.now + delay, rand(0.3, 0.5), x, 0.04, z, size);
    flame.print.hand = -1;
    flame.print.tint.copy(FIRE);
    flame.stands = CROWN;
    flame.turn = rand(-0.12, 0.12);
    if (Math.random() < 0.5) mirror(flame);
    flame.drift.set(Math.sin(angle) * 2.4, 0, Math.cos(angle) * 2.4);
    flame.drag = 3;
    flame.starts = 0.35;
    flame.grows = 0.14;
    flame.wears = 0.2;
    flame.fill = 1.15;
    flame.seams = 2.2;
    flame.cools = 4;
    flame.cover = 0.75;
    flame.near = 0.4;
  };

  return {
    /** As many tongues as the cone has room for, and each licks as far as it likes: the edge itself was the warning's. */
    flame(c: Cast) {
      const many = c.width > 0.6 ? 7 : 5;
      for (let i = 0; i < many; i++) {
        const a = c.angle + lerp(-c.width, c.width, (i + 0.5) / many), long = c.reach * rand(0.84, 1), [dx, dz] = [Math.sin(a), Math.cos(a)];
        write(STROKE.sweep, c.x + dx * 0.7, c.z + dz * 0.7, (c.reach * c.width * 1.25) / many, RUNS, STAYS * rand(0.8, 1.1), { tx: c.x + dx * long, tz: c.z + dz * long, opens: 0.22, sways: c.reach * 0.035, tint: FIRE, strength: 0.6, cools: 5 });
        for (const share of [0.3, 0.55, 0.8]) lick(c.x + dx * long * share, c.z + dz * long * share, a, rand(1.5, 2.1) * (0.7 + share), share * RUNS);
        for (const share of [0.08, 0.3, 0.55, 0.8]) {
          const [x, z] = [c.x + dx * long * share, c.z + dz * long * share];
          sparks.burst(FLAME, 4, x, 0.35, z, dx, 0.1, dz, FIRE, 0.75 + 0.5 * share, share * RUNS, 0.08);
          sparks.burst(EMBERS, 2, x, 0.3, z, dx, 0.2, dz, FIRE, 1, share * RUNS, 0.2);
        }
        sparks.burst(SMOKE, 2, c.x + dx * long * 0.7, 0.3, c.z + dz * long * 0.7, dx, 0.3, dz, SOOT, 1, RUNS, 0.25);
      }
      ctx.env.flash(c.x + Math.sin(c.angle) * c.reach * 0.35, 1, c.z + Math.cos(c.angle) * c.reach * 0.35, FIRE, 2, 0.35, c.reach * 0.6);
    },

    /** Six plates at once out of the fire. */
    salvo(c: Cast) {
      for (const turn of [-0.66, -0.44, -0.22, 0.22, 0.44, 0.66]) {
        const a = c.angle + turn;
        lay('spray', c.x + Math.sin(a) * 0.9, c.z + Math.cos(a) * 0.9, a, 1.9, 0.7, 0, FIRE);
      }
      const [dx, dz] = [Math.sin(c.angle), Math.cos(c.angle)];
      sparks.burst(EMBERS, 12, c.x + dx, 0.6, c.z + dz, dx, 0.3, dz, FIRE);
      sparks.burst(SMOKE, 5, c.x + dx, 0.5, c.z + dz, dx, 0.3, dz, SOOT, 0.8);
      shards.burst(SHERDS, 6, c.x + dx, 0.6, c.z + dz, dx, 0.4, dz, CLAY, 0.7);
      ctx.env.flash(c.x + dx, 1, c.z + dz, FIRE, 1.2, 0.2, 4);
    },

    /** A poker drawn through the embers, from side to side. */
    sweep(c: Cast) {
      const hand = c.id % 2 ? 1 : -1, from = c.angle - hand * c.width, to = c.angle + hand * c.width;
      write(STROKE.sweep, c.x, c.z, c.reach * 0.3, 0.13, 1.2, { radius: c.reach * 0.66, from, to, tint: FIRE, strength: 0.7, cools: 5 });
      for (let i = 0; i < 9; i++) {
        const share = (i + 0.5) / 9, a = lerp(from, to, share), [x, z] = [c.x + Math.sin(a) * c.reach * 0.75, c.z + Math.cos(a) * c.reach * 0.75];
        const [dx, dz] = [Math.sin(a + hand * 1.1), Math.cos(a + hand * 1.1)];
        if (i % 2) lick(x, z, a + hand * 1.1, rand(1.5, 2.2), share * 0.13);
        sparks.burst(FLAME, 2, x, 0.3, z, dx, 0.15, dz, FIRE, 0.7, share * 0.13);
        sparks.burst(EMBERS, 3, x, 0.25, z, dx, 0.3, dz, FIRE, 1, share * 0.13);
      }
      ctx.env.flash(c.x + Math.sin(c.angle) * 3, 1, c.z + Math.cos(c.angle) * 3, FIRE, 1.4, 0.25, 6);
    },

    /** A jar as large as a house is thrown down: its sherds, its glaze and the fire that was in it. */
    slam({ reach, x, z }: Cast) {
      const crack = marks.add('crack', clock.now, 2, x, z, reach);
      crack.line = 0.11;
      crack.cover = 0.9;
      crack.power = 1;
      crack.tint.copy(FIRE);
      const turn = rand(0, TAU);
      for (let i = 0; i < 9; i++) {
        const a = turn + ((i + rand(-0.25, 0.25)) / 9) * TAU, [dx, dz] = [Math.sin(a), Math.cos(a)];
        write(STROKE.sweep, x + dx * 0.4, z + dz * 0.4, reach * 0.3, 0.1, 1.1, { tx: x + dx * reach * rand(0.85, 1), tz: z + dz * reach * rand(0.85, 1), opens: 0.4, sways: 0.12, tint: FIRE, strength: 0.6, cools: 6 });
        if (i % 3 === 0) lick(x + dx * reach * 0.6, z + dz * reach * 0.6, a, rand(1.2, 1.8), 0.05);
        // From halfway out: whatever flies in front of the ronin makes them shine through.
        const [ox, oz] = [x + dx * reach * 0.5, z + dz * reach * 0.5];
        sparks.burst(DUST, 1, ox, 0.2, oz, dx, 0.15, dz, CLAY);
        shards.burst(SHERDS, 1, ox, 0.2, oz, dx, 0.5, dz, CLAY, 1.6);
        shards.burst(SHERDS, 2, ox, 0.2, oz, dx, 0.5, dz, i % 3 ? CLAY : GLAZE);
      }
      sparks.burst(EMBERS, 14, x, 0.4, z, 0, 0.8, 0, FIRE);
      const front = walls.add('ripple', clock.now, 0.4, x, 0, z);
      front.from = reach * 0.35;
      front.to = reach;
      front.width = 0.7;
      front.height = 0.45;
      front.power = 0.6;
      front.cover = 0.4;
      front.tint.copy(FIRE);
      ctx.env.flash(x, 0.9, z, FIRE, 1.7, 0.35, 6);
    },
  };
}
