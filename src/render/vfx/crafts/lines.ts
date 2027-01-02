/** Strokes of the brush that lie on the floor of a workshop, straight or round a middle. They go into the batch of all strokes. */
import { Vector3, type Color } from 'three';
import { channelWidth, paperX } from '../../../game/workshops/route';
import type { Shown } from '../inks';
import type { Kit } from '../kit';
import { lerp, rand, smooth } from '../math';
import { Pool } from '../pool';
import { RUNG } from '../ribbons';
import { COLORS } from '../shading';
import { STROKE, type Strokes } from '../strokes';

export const TAU = Math.PI * 2;
/** Above the floor of every workshop, and above what is painted on it. */
export const LIFTS = 0.075;
/** Rungs of a line, and lines at once if nobody asks for more: a beat of the drum and its answer, or two cones of fire and what two others have left. */
const RUNGS = 30;
const LINES = 28;
/** Per second: how fast the light goes out of a line. What is left is ink, and ink is no warning. */
const COOLS = 7;

/** One line on the ground. */
export interface Line {
  born: number;
  life: number;
  style: number;
  /** Where it begins and ends, or its middle, its radius and its two angles. */
  x: number;
  z: number;
  tx: number;
  tz: number;
  radius: number;
  from: number;
  to: number;
  half: number;
  /** What it has of its width where it begins. A tongue of fire opens. */
  opens: number;
  /** Metres that it swings to either side on its way, as fire does. */
  sways: number;
  /** Round a middle: thin at both ends and full between them, with its back on the outer rim, as a crescent is. 1 is a slim one, less is fuller, and 0 is none. */
  swells: number;
  runs: number;
  /** Share of its way that is written, if that follows something else than the time it runs for. */
  gone: number | null;
  /** Bits of the channels that have washed it out. */
  gaps: number;
  strength: number;
  cools: number;
  tint: Color;
  /** It begins as thin as others end: somebody has run, and the brush is where he is now. */
  back: boolean;
  seed: number;
}

/** Whether water runs through the line at this place. */
export const washed = (gaps: number, x: number) => gaps > 0 && ((gaps & 1 && Math.abs(x - paperX[0]) < channelWidth) || (gaps & 2 && Math.abs(x - paperX[1]) < channelWidth));

export type Hand = ReturnType<typeof createHand>;

export function createHand(kit: Kit, most = LINES) {
  const { clock, stamps, strokes } = kit;
  const lines = new Pool<Line>(most, () => ({ born: 0, life: 1, style: 0, x: 0, z: 0, tx: 0, tz: 0, radius: 0, from: 0, to: 0, half: 1, opens: 1, sways: 0, swells: 0, runs: 0.1, gone: null, gaps: 0, strength: 1, cools: COOLS, tint: COLORS.hostile, back: false, seed: 0 }));
  const rung = new Float64Array(RUNG.floats);
  const look = { style: 0, tint: COLORS.hostile, strength: 1, seed: 0 };
  const way = new Vector3();

  const draw = (line: Line, strokes: Strokes) => {
    const age = clock.now - line.born;
    const { back, gaps, gone, half, opens, radius, runs, seed, style, sways, swells } = line;
    if (age < 0 || age >= line.life || !strokes.fits(RUNGS + 6)) return;
    const reached = gone ?? Math.min(1, age / runs);
    look.style = style;
    look.seed = seed;
    look.tint = line.tint;
    look.strength = line.strength * Math.exp(-line.cools * age);
    const straight = radius === 0, long = straight ? Math.hypot(line.tx - line.x, line.tz - line.z) : Math.abs(line.to - line.from) * radius;
    if (straight) way.set(line.tx - line.x, 0, line.tz - line.z).divideScalar(Math.max(long, 1e-3));
    rung[RUNG.age] = smooth(0, 1, age / line.life);
    rung[RUNG.ink] = 1;
    let open = false;
    for (let i = 0; i < RUNGS; i++) {
      // The first few lie close together, where it is round.
      const step = i / (RUNGS - 1), share = step * (0.35 + 0.65 * step) * reached;
      const a = lerp(line.from, line.to, share);
      // It is set down round, not cut off.
      const inner = back ? (reached - share) * long : share * long;
      const wide = half * lerp(opens, 1, share) * Math.sqrt(1 - (1 - Math.min(1, (inner + 0.02) / (half * opens * 0.9))) ** 2);
      // Fullest a little after the middle, where the blow is heaviest.
      const full = swells ? Math.sin(Math.PI * share ** 1.2) ** swells : 1, aback = swells ? (1 - full) * half : 0;
      const aside = sways * share * Math.sin(share * 9 + seed * 40 - age * 5);
      const x = straight ? lerp(line.x, line.tx, share) + way.z * aside : line.x + Math.sin(a) * (radius + aback);
      const z = straight ? lerp(line.z, line.tz, share) - way.x * aside : line.z + Math.cos(a) * (radius + aback);
      const sx = (straight ? way.z : Math.sin(a)) * wide * full;
      const sz = (straight ? -way.x : Math.cos(a)) * wide * full;
      rung[1] = x - sx;
      rung[3] = z - sz;
      rung[4] = x + sx;
      rung[6] = z + sz;
      rung[2] = rung[5] = LIFTS;
      rung[RUNG.along] = style === STROKE.hairs ? share * long : Math.min(0.96, back ? reached - share : share);
      if (washed(gaps, x)) {
        if (open) strokes.pinch(rung);
        open = false;
        continue;
      }
      if (!open) strokes.pinch(rung);
      open = true;
      strokes.rung(rung, look);
    }
    if (open) strokes.pinch(rung);
  };

  return {
    /** A stroke from here on. Without an end or a radius it is a dot, so whoever writes says where it goes. */
    write(style: number, x: number, z: number, half: number, runs: number, life: number, rest: Partial<Line>): Line {
      const line = lines.take(clock.now, life);
      return Object.assign(line, { style, x, z, half, runs, radius: 0, opens: 1, sways: 0, swells: 0, gone: null, gaps: 0, strength: 0.5, cools: COOLS, tint: COLORS.hostile, back: false, seed: Math.random() }, rest);
    },

    /** One picture that lies on the ground and points away from the middle. */
    lay(mark: Shown, x: number, z: number, angle: number, size: number, life: number, delay = 0, tint: Color = COLORS.hostile) {
      const stamp = stamps.add(mark, clock.now + delay, life, x, LIFTS, z, size);
      stamp.faces = false;
      stamp.print.flat = true;
      stamp.print.root = mark === 'blot' ? 0.5 : 0.03;
      stamp.print.hand = Math.random() < 0.5 ? 1 : -1;
      stamp.print.way.set(Math.sin(angle), 0, Math.cos(angle));
      stamp.print.tint.copy(tint);
      stamp.starts = 0.3;
      stamp.grows = 0.09;
      stamp.wears = 0.45;
      stamp.seams = 1;
      stamp.cools = 4;
      stamp.near = 0.8;
      return stamp;
    },

    /** Drops that fly off a wet brush, along the way it went. */
    fling(x: number, z: number, angle: number, many: number, wide: number, delay = 0) {
      for (let i = 0; i < many; i++) {
        const a = angle + rand(-wide, wide), fast = rand(1.6, 4.2);
        const drop = stamps.add('blot', clock.now + delay, rand(0.34, 0.5), x, rand(0.2, 0.5), z, rand(0.14, 0.3));
        drop.turn = rand(0, TAU);
        drop.drift.set(Math.sin(a) * fast, rand(1.6, 3.2), Math.cos(a) * fast);
        drop.drag = 1.2;
        drop.sinks = 7;
        drop.print.tint.copy(COLORS.hostile);
        drop.seams = 0.5;
      }
    },

    draw(onto: Strokes = strokes) {
      for (const line of lines.items) draw(line, onto);
    },
  };
}
