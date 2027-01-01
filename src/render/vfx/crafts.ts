/**
 * How the works of the four workshops come down. Their warnings are in workshops/signs.ts, and the rules send no event for the blow
 * itself: it has fallen when a cast is gone whose time had come. Whatever was stopped before that leaves nothing.
 * In the paper mill everything is written with the brush, and what has been washed out of a line stays open in it.
 */
import { Color, Vector3 } from 'three';
import { channelWidth, paperX } from '../../game/workshops/route';
import type { Cast, Move, Site } from '../../game/workshops/types';
import type { SceneSystem } from '../contracts';
import type { Shown } from './inks';
import type { Kit } from './kit';
import { lerp, rand, smooth } from './math';
import { Pool, whose } from './pool';
import { RUNG } from './ribbons';
import { COLORS } from './shading';
import { STROKE } from './strokes';

/** Above the floor of every workshop, and above what is painted on it. */
const LIFTS = 0.075;
/** Seconds: the brush needs so long from one end to the other, and so long a line stays, and half of that it is whole. */
const RUNS = { line: 0.11, path: 0.07, fan: 0.13, circle: 0.16 };
const DRIES = { line: 1.7, path: 0.95, fan: 1.25 };
/** Rungs of a line at the most, and lines at once: one of a lord, its echo, and what two others have left. */
const RUNGS = 30;
const LINES = 8;
/** Per second: how fast the light goes out of a line. What is left is ink, and ink is no warning. */
const COOLS = 7;
const PAPER = new Color('#d9c294');
const TAU = Math.PI * 2;

/** One line on the ground, straight or round a middle. */
interface Line {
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
  runs: number;
  /** Bits of the channels that have washed it out. */
  gaps: number;
  strength: number;
  /** It begins as thin as others end: somebody has run, and the brush is where he is now. */
  back: boolean;
  seed: number;
}

export function createCrafts(kit: Kit): SceneSystem {
  const { clock, marks, scraps, stamps, strokes, walls } = kit;
  // Who is on the way, and when each of them is due: the rules wipe that as soon as it has fallen.
  let known: Cast[] = [];
  let fresh: Cast[] = [];
  const due = new Map<number, number>();
  let hour = 0;
  const lines = new Pool<Line>(LINES, () => ({ born: 0, life: 1, style: 0, x: 0, z: 0, tx: 0, tz: 0, radius: 0, from: 0, to: 0, half: 1, runs: 0.1, gaps: 0, strength: 1, back: false, seed: 0 }));
  const rung = new Float64Array(RUNG.floats);
  const look = { style: 0, tint: COLORS.hostile, strength: 1, seed: 0 };
  const way = new Vector3();

  const write = (style: number, x: number, z: number, half: number, runs: number, life: number): Line => {
    const line = lines.take(clock.now, life);
    return Object.assign(line, { style, x, z, half, runs, radius: 0, gaps: 0, strength: 0.9, back: false, seed: Math.random() });
  };

  /** One picture that lies on the ground and points away from the middle. */
  const lay = (mark: Shown, x: number, z: number, angle: number, size: number, life: number, delay = 0) => {
    const stamp = stamps.add(mark, clock.now + delay, life, x, LIFTS, z, size);
    stamp.faces = false;
    stamp.print.flat = true;
    stamp.print.root = mark === 'blot' ? 0.5 : 0.03;
    stamp.print.hand = Math.random() < 0.5 ? 1 : -1;
    stamp.print.way.set(Math.sin(angle), 0, Math.cos(angle));
    stamp.print.tint.copy(COLORS.hostile);
    stamp.starts = 0.3;
    stamp.grows = 0.09;
    stamp.wears = 0.45;
    stamp.seams = 1;
    stamp.cools = 4;
    stamp.near = 0.8;
    return stamp;
  };

  /** Drops that fly off a wet brush, along the way it went. */
  const fling = (x: number, z: number, angle: number, many: number, wide: number, delay = 0) => {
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
  };

  /** A line right across the mill: all of it in a tenth of a second, and it dries where it lies. */
  const ink = (c: Cast) => {
    const long = Math.hypot(c.tx - c.x, c.tz - c.z), angle = Math.atan2(c.tx - c.x, c.tz - c.z);
    Object.assign(write(STROKE.line, c.x, c.z, c.width * 1.12, RUNS.line, DRIES.line), { tx: c.tx, tz: c.tz, gaps: c.gaps, strength: c.imprint ? 0.35 : 0.5 });
    Object.assign(write(STROKE.hairs, c.x, c.z, c.width * 0.8, RUNS.line, DRIES.line * 0.7), { tx: c.tx, tz: c.tz, gaps: c.gaps, strength: 0.25 });
    for (let i = 0; i < 7; i++) {
      const share = (i + rand(0.15, 0.85)) / 7, x = lerp(c.x, c.tx, share), side = Math.random() < 0.5 ? 1 : -1;
      if (washed(c.gaps, x)) continue;
      const z = lerp(c.z, c.tz, share);
      lay('spray', x + Math.cos(angle) * side * c.width * 0.7, z - Math.sin(angle) * side * c.width * 0.7, angle + side * rand(0.5, 1.1), rand(0.7, 1.25), 1.1, share * RUNS.line);
      if (i % 2) fling(x, z, angle, 2, 0.5, share * RUNS.line);
    }
    if (!c.imprint) scraps.burst(Math.round(long * 0.5), (c.x + c.tx) / 2, 0.15, (c.z + c.tz) / 2, Math.sin(angle), 1.1, Math.cos(angle), 3.4, 0.13, PAPER);
    lay('blot', c.tx, c.tz, angle, c.width * 2.3, 1.5, RUNS.line);
  };

  /** The marten was here, and now it is there. */
  const skitter = (c: Cast) => {
    const long = Math.hypot(c.tx - c.x, c.tz - c.z), angle = Math.atan2(c.tx - c.x, c.tz - c.z);
    if (long < 0.3) return;
    Object.assign(write(STROKE.sweep, c.x, c.z, c.width * 0.95, RUNS.path, DRIES.path), { tx: c.tx, tz: c.tz, strength: 0.5, back: true });
    // Its paws are as wet as its tail, two and two.
    const steps = Math.min(7, Math.round(long / 0.8));
    for (let i = 1; i <= steps; i++) {
      const share = i / (steps + 1), side = (i % 2 ? 1 : -1) * 0.34;
      lay('blot', lerp(c.x, c.tx, share) + Math.cos(angle) * side, lerp(c.z, c.tz, share) - Math.sin(angle) * side, angle, 0.34, 1.3, share * RUNS.path);
    }
    for (const turn of [-0.7, 0, 0.7]) lay('spray', c.tx, c.tz, angle + turn, turn ? 0.9 : 1.3, 0.8, RUNS.path);
    fling(c.tx, c.tz, angle, 4, 0.7, RUNS.path);
  };

  /** One turn of the great brush, from side to side. */
  const fan = (c: Cast) => {
    const hand = c.id % 2 ? 1 : -1;
    for (const [share, half, strength] of [[0.66, 0.3, 0.5], [0.33, 0.14, 0.3]] as const)
      Object.assign(write(STROKE.sweep, c.x, c.z, c.reach * half, RUNS.fan, DRIES.fan), { radius: c.reach * share, from: c.angle - hand * c.width, to: c.angle + hand * c.width, strength });
    for (let i = 0; i < 6; i++) {
      const share = (i + 0.5) / 6, a = c.angle + hand * lerp(-c.width, c.width, share), x = c.x + Math.sin(a) * c.reach * 0.86, z = c.z + Math.cos(a) * c.reach * 0.86;
      lay('spray', x, z, a + hand * 0.75, rand(0.9, 1.4), 0.95, share * RUNS.fan);
      fling(x, z, a + hand * 0.9, 2, 0.4, share * RUNS.fan);
    }
  };

  /** A circle in one breath, as wide as the blow was, and the master's seal in it. */
  const seal = (c: Cast) => {
    const { reach, x, z } = c, turn = rand(-0.25, 0.25), from = rand(0, TAU);
    Object.assign(write(STROKE.sweep, x, z, reach * 0.17, RUNS.circle, DRIES.fan), { radius: reach * 0.83, from, to: from + TAU * 0.94, strength: 0.5 });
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
  };

  const WORKS: Partial<Record<Site, Partial<Record<Move, (c: Cast) => void>>>> = { paper: { ink, skitter, sweep: fan, slam: seal } };

  /** Whether water runs through the line at this place. */
  const washed = (gaps: number, x: number) => gaps > 0 && paperX.some((at, i) => gaps & (1 << i) && Math.abs(x - at) < channelWidth);

  const draw = (line: Line) => {
    const age = clock.now - line.born;
    const { back, gaps, half, radius, runs, style } = line;
    if (age < 0 || age >= line.life || !strokes.fits(RUNGS * 2)) return;
    const reached = Math.min(1, age / runs);
    look.style = style;
    look.seed = line.seed;
    look.strength = line.strength * Math.exp(-COOLS * age);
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
      const wide = half * Math.sqrt(1 - (1 - Math.min(1, (inner + 0.02) / (half * 0.9))) ** 2);
      const x = straight ? lerp(line.x, line.tx, share) : line.x + Math.sin(a) * radius;
      const z = straight ? lerp(line.z, line.tz, share) : line.z + Math.cos(a) * radius;
      const sx = (straight ? way.z : Math.sin(a)) * wide;
      const sz = (straight ? -way.x : Math.cos(a)) * wide;
      rung[1] = x - sx;
      rung[3] = z - sz;
      rung[4] = x + sx;
      rung[6] = z + sz;
      rung[2] = rung[5] = LIFTS;
      rung[RUNG.along] = style === STROKE.hairs ? share * long : Math.min(0.96, back ? reached - share : share);
      const shut = washed(gaps, x);
      if (shut) {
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
    name: 'vfx.crafts',
    update(_frame, sim) {
      const shop = sim.workshop;
      if (!shop?.site) {
        if (known.length) known.length = 0;
        due.clear();
        return;
      }
      // Somebody has gone back, or up: nothing of before has anything to do with now.
      if (shop.clock < hour) {
        known.length = 0;
        due.clear();
      }
      hour = shop.clock;
      const works = WORKS[shop.site];
      for (const cast of known) {
        if (shop.casts.includes(cast)) continue;
        if (works && hour >= (due.get(cast.id) ?? Infinity)) {
          whose.own = false;
          works[cast.move]?.(cast);
          whose.own = true;
        }
        due.delete(cast.id);
      }
      fresh.length = 0;
      for (const cast of shop.casts) {
        fresh.push(cast);
        due.set(cast.id, cast.due);
      }
      [known, fresh] = [fresh, known];
      for (const line of lines.items) draw(line);
    },
    dispose() {
      known = [];
      fresh = [];
      due.clear();
    },
  };
}
