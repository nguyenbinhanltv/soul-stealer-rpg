/** The bronze drums. What strikes here is sound: it comes off the skin in rings, and the star and the birds of the drum come with it. */
import { Color } from 'three';
import type { Cast } from '../../../game/workshops/types';
import type { Kit } from '../kit';
import { lerp, rand } from '../math';
import { COLORS } from '../shading';
import type { SparkRecipe } from '../sparks';
import { STROKE } from '../strokes';
import { TAU, type Hand } from './lines';

const VERDIGRIS = new Color('#8fae9b');
/** Of the birds: bronze that the light falls on, and no warning. */
const BRONZE = new Color('#e3a95a');

const DUST: SparkRecipe = { kind: 'puff', life: [0.45, 0.95], size: [0.4, 0.85], speed: [1.5, 4], spread: 0.35, lift: [0.2, 0.9], scatter: 0.5, drag: 2.8, gravity: -0.1, glow: 1, cover: 0.42 };
const RINGING: SparkRecipe = { kind: 'mote', life: [0.35, 0.9], size: [0.03, 0.07], speed: [2, 7], spread: 0.3, lift: [0.6, 2.4], scatter: 0.4, drag: 2, gravity: 2, glow: 2, cover: 0.35 };

/** Waves that one blow sends out, and the seconds from the first to the last. */
const WAVES = 6;
const SPREADS = 0.2;
/** Light in a wave: vermilion is darker than the blue of souls. */
const STRIKES = { ours: 0.9, theirs: 1.35 };
/** As many rays as the star in the middle of the drum has. */
const RAYS = 14;

export function createDrums({ clock, ctx, marks, sparks, walls }: Kit, { lay, write }: Hand) {
  /** One wave after the other out of the middle, each wider and heavier than the last. Both halves start on the line it was struck along. */
  const waves = (c: Cast, tint: Color, strength: number) => {
    for (let i = 0; i < WAVES; i++) {
      const share = (i + 1) / WAVES, radius = c.reach * share * 0.97, when = share * SPREADS;
      for (const side of [-1, 1]) {
        const half = write(STROKE.sweep, c.x, c.z, 0.3 + 0.45 * share, 0.07, 0.8 + 0.4 * share, { radius, from: c.angle - side * 0.1, to: c.angle + side * c.width, tint, strength, cools: 5 });
        half.born += when;
      }
      const edge = radius * Math.sin(c.width) * 0.6;
      const [dx, dz] = [Math.sin(c.angle), Math.cos(c.angle)];
      for (const aside of [-edge, 0, edge]) {
        const [x, z] = [c.x + dx * radius + dz * aside, c.z + dz * radius - dx * aside];
        sparks.burst(DUST, 1, x, 0.15, z, dx, 0.1, dz, VERDIGRIS, 0.7 + 0.5 * share, when);
        sparks.burst(RINGING, 2, x, 0.15, z, dx, 0.2, dz, tint, 1, when);
      }
    }
  };

  return {
    beat: (c: Cast) => waves(c, COLORS.hostile, STRIKES.theirs),

    /** Whoever stood on the mark in time has struck it themself, and it goes out in their colour. */
    answer(c: Cast, kept: boolean) {
      waves(c, kept ? COLORS.soul : COLORS.hostile, kept ? STRIKES.ours : STRIKES.theirs);
      if (kept) ctx.env.flash(c.x + Math.sin(c.angle) * 5, 1, c.z + Math.cos(c.angle) * 5, COLORS.soul, 1.6, 0.35, 8);
    },

    /** The mallet drives the birds of the drum before it. */
    sweep(c: Cast) {
      const hand = c.id % 2 ? 1 : -1, from = c.angle - hand * c.width, to = c.angle + hand * c.width;
      write(STROKE.sweep, c.x, c.z, c.reach * 0.26, 0.13, 1.1, { radius: c.reach * 0.6, from, to });
      write(STROKE.line, c.x, c.z, 0.1, 0.13, 1, { radius: c.reach * 0.93, from, to, strength: 0.9 });
      for (let i = 0; i < 4; i++) {
        const share = (i + 0.7) / 4, a = lerp(from, to, share), flies = a + hand * 1.25, out = c.reach * 0.8;
        const bird = lay('bird', c.x + Math.sin(a) * out, c.z + Math.cos(a) * out, flies, 2.1, 0.95, share * 0.13, BRONZE);
        bird.fill = 1.1;
        bird.cools = 1.6;
        bird.drift.set(Math.sin(flies) * 4.5, 0, Math.cos(flies) * 4.5);
        bird.drag = 2.2;
        bird.print.hand = hand;
        bird.print.root = 0.4;
        sparks.burst(DUST, 1, c.x + Math.sin(a) * out, 0.15, c.z + Math.cos(a) * out, Math.sin(flies), 0.1, Math.cos(flies), VERDIGRIS, 0.9, share * 0.13);
      }
    },

    /** The floor is the drum: its star springs up under the blow, and the skin swings. */
    slam({ reach, x, z }: Cast) {
      const turn = rand(0, TAU);
      for (let i = 0; i < RAYS; i++) {
        const a = turn + (i / RAYS) * TAU, [dx, dz] = [Math.sin(a), Math.cos(a)];
        write(STROKE.sweep, x + dx * reach * 0.16, z + dz * reach * 0.16, reach * 0.11, 0.09, 1.2, { tx: x + dx * reach * 0.74, tz: z + dz * reach * 0.74, strength: 0.6 });
        if (i % 2) sparks.burst(DUST, 1, x + dx * reach * 0.7, 0.15, z + dz * reach * 0.7, dx, 0.15, dz, VERDIGRIS, 0.9);
      }
      for (const [at, when] of [[0.8, 0.05], [0.96, 0.1]] as const) write(STROKE.line, x, z, 0.13, 0.1, 1.2, { radius: reach * at, from: turn, to: turn + TAU, strength: 0.8 }).born += when;
      for (let i = 0; i < 3; i++) {
        const ring = marks.add('ring', clock.now + i * 0.07, 0.4, x, z, reach);
        ring.from = 0.2;
        ring.line = 0.1;
        ring.tint.copy(COLORS.hostile);
        ring.power = 0.7 - i * 0.15;
      }
      const front = walls.add('ripple', clock.now, 0.36, x, 0, z);
      front.from = reach * 0.3;
      front.to = reach;
      front.width = 0.7;
      front.height = 0.45;
      front.power = 0.5;
      front.cover = 0.4;
      front.tint.copy(COLORS.hostile);
      sparks.burst(RINGING, 12, x, 0.2, z, 0, 1, 0, COLORS.hostile);
    },
  };
}
