/** The paper mill. Everything here is written with the brush, and what has been washed out of a line stays open in it. */
import { Color } from 'three';
import type { Cast } from '../../../game/workshops/types';
import type { Kit } from '../kit';
import { lerp, rand } from '../math';
import { COLORS } from '../shading';
import { STROKE } from '../strokes';
import { TAU, washed, type Hand } from './lines';

/** Seconds: the brush needs so long from one end to the other, and so long it takes to dry. */
const RUNS = { line: 0.11, path: 0.07, fan: 0.13, circle: 0.16 };
const DRIES = { line: 1.7, path: 0.95, fan: 1.25 };
const PAPER = new Color('#d9c294');

export function createPaper({ clock, marks, scraps, walls }: Kit, { fling, lay, write }: Hand) {
  return {
    /** A line right across the mill: all of it in a tenth of a second, and it dries where it lies. */
    ink(c: Cast) {
      const long = Math.hypot(c.tx - c.x, c.tz - c.z), angle = Math.atan2(c.tx - c.x, c.tz - c.z), { gaps, tx, tz } = c;
      write(STROKE.line, c.x, c.z, c.width * 1.12, RUNS.line, DRIES.line, { tx, tz, gaps, strength: c.imprint ? 0.35 : 0.5 });
      write(STROKE.hairs, c.x, c.z, c.width * 0.8, RUNS.line, DRIES.line * 0.7, { tx, tz, gaps, strength: 0.25 });
      for (let i = 0; i < 7; i++) {
        const share = (i + rand(0.15, 0.85)) / 7, x = lerp(c.x, tx, share), side = Math.random() < 0.5 ? 1 : -1;
        if (washed(gaps, x)) continue;
        const z = lerp(c.z, tz, share);
        lay('spray', x + Math.cos(angle) * side * c.width * 0.7, z - Math.sin(angle) * side * c.width * 0.7, angle + side * rand(0.5, 1.1), rand(0.7, 1.25), 1.1, share * RUNS.line);
        if (i % 2) fling(x, z, angle, 2, 0.5, share * RUNS.line);
      }
      if (!c.imprint) scraps.burst(Math.round(long * 0.5), (c.x + tx) / 2, 0.15, (c.z + tz) / 2, Math.sin(angle), 1.1, Math.cos(angle), 3.4, 0.13, PAPER);
      lay('blot', tx, tz, angle, c.width * 2.3, 1.5, RUNS.line);
    },

    /** The marten was here, and now it is there. */
    skitter(c: Cast) {
      const long = Math.hypot(c.tx - c.x, c.tz - c.z), angle = Math.atan2(c.tx - c.x, c.tz - c.z);
      if (long < 0.3) return;
      write(STROKE.sweep, c.x, c.z, c.width * 0.95, RUNS.path, DRIES.path, { tx: c.tx, tz: c.tz, back: true });
      // Its paws are as wet as its tail, two and two.
      const steps = Math.min(7, Math.round(long / 0.8));
      for (let i = 1; i <= steps; i++) {
        const share = i / (steps + 1), side = (i % 2 ? 1 : -1) * 0.34;
        lay('blot', lerp(c.x, c.tx, share) + Math.cos(angle) * side, lerp(c.z, c.tz, share) - Math.sin(angle) * side, angle, 0.34, 1.3, share * RUNS.path);
      }
      for (const turn of [-0.7, 0, 0.7]) lay('spray', c.tx, c.tz, angle + turn, turn ? 0.9 : 1.3, 0.8, RUNS.path);
      fling(c.tx, c.tz, angle, 4, 0.7, RUNS.path);
    },

    /** One turn of the great brush, from side to side. */
    sweep(c: Cast) {
      const hand = c.id % 2 ? 1 : -1, from = c.angle - hand * c.width, to = c.angle + hand * c.width;
      write(STROKE.sweep, c.x, c.z, c.reach * 0.3, RUNS.fan, DRIES.fan, { radius: c.reach * 0.66, from, to });
      write(STROKE.sweep, c.x, c.z, c.reach * 0.14, RUNS.fan, DRIES.fan, { radius: c.reach * 0.33, from, to, strength: 0.3 });
      for (let i = 0; i < 6; i++) {
        const share = (i + 0.5) / 6, a = lerp(from, to, share), x = c.x + Math.sin(a) * c.reach * 0.86, z = c.z + Math.cos(a) * c.reach * 0.86;
        lay('spray', x, z, a + hand * 0.75, rand(0.9, 1.4), 0.95, share * RUNS.fan);
        fling(x, z, a + hand * 0.9, 2, 0.4, share * RUNS.fan);
      }
    },

    /** A circle in one breath, as wide as the blow was, and the master's seal in it. */
    slam({ reach, x, z }: Cast) {
      const turn = rand(-0.25, 0.25), from = rand(0, TAU);
      write(STROKE.sweep, x, z, reach * 0.17, RUNS.circle, DRIES.fan, { radius: reach * 0.83, from, to: from + TAU * 0.94 });
      const blot = lay('blot', x, z, turn, reach * 2.9, 1.5);
      blot.starts = 0.55;
      blot.wears = 0.35;
      for (let i = 0; i < 5; i++) lay('spray', x + Math.sin(from + (i / 5) * TAU) * reach * 0.9, z + Math.cos(from + (i / 5) * TAU) * reach * 0.9, from + (i / 5) * TAU + 0.9, reach * rand(0.3, 0.45), 1, (i / 5) * RUNS.circle);
      // Cinnabar does not glow: most of the light that such a mark begins with is over already.
      const print = marks.add('sealed', clock.now - 0.55, 2.4, x, z, reach * 0.5);
      print.yaw = turn;
      print.cover = 0.9;
      print.power = 0.85;
      print.tint.copy(COLORS.hostile);
      const crown = walls.add('crown', clock.now, 0.42, x, 0, z);
      crown.from = reach * 0.5;
      crown.to = reach * 1.05;
      crown.height = 0.8;
      crown.lean = 0.7;
      crown.tint.copy(COLORS.hostile);
      crown.power = 0.35;
      crown.cover = 0.6;
      scraps.burst(14, x, 0.2, z, 0, 1, 0, 4.2, 0.15, PAPER);
    },
  };
}
