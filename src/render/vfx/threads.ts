/**
 * With depth: what the great skills of a blade are drawn with, in a run and in the open world. They are threads that run together or fly
 * apart, and none of them closes to a ring: those belong to an array master, see hands.ts.
 */
import type { Color } from 'three';
import { MYRIAD, WHEEL } from '../../game/config';
import type { Point } from '../../world/shore';
import type { Arcs } from './arcs';
import type { Glints } from './glints';
import { HAND } from './hands';
import type { Marks } from './marks';
import { clamp01, lerp, rand, smooth } from './math';
import { STAR, type Seals } from './seals';
import { COLORS, INK } from './shading';
import { STARTS } from './swordRain';

const TAU = Math.PI * 2;
/** As in shore.ts, which belongs to the open world alone. */
const offset = ({ x, z }: Point, way: number, far: number): Point => ({ x: x + Math.sin(way) * far, z: z + Math.cos(way) * far });
type Lights = Pick<Glints, 'add'>;

/** How much light a sword of the rain has while it waits for its turn, and how much the disc of a wheel keeps. */
export const RESTS = 0.28;
export const RIM = 0.34;
/** The strokes that run together where it all comes down, from and to which share of the radius. */
const FOCUS = { rays: 12, from: 1.35, to: 0.1 } as const;
/** How large the drum would be of which only the star is seen. */
const STARS = 2.9;
/** The threads that a wheel pulls after it: how high they are, and seconds from one bundle to the next. */
const SPINS = { high: 1.05, every: 0.1, seldom: 0.17 } as const;

/** Many threads instead of one stroke. `runs`: how far they run together at the end, or, below zero, come out of one point. */
export function bundle(lights: Lights, from: Point, y: number, to: Point, end: number, half: number, life: number, tint: Color, power: number, runs: number, now: number): void {
  const threads = lights.add('sheaf', now, life, from.x, y, from.z, half);
  threads.to.set(to.x, end, to.z);
  threads.tint.copy(tint);
  threads.turn = runs;
  threads.power = power;
}

/** What the blades of a wheel pull after them: long threads, one bundle after the other, each at a height of its own. */
export class Spin {
  private due = 0;
  private nth = 0;

  draw(arcs: Pick<Arcs, 'add'>, now: number, { x, z }: Point, angle: number, arms: number, tint: Color, power: number, plain: boolean): void {
    if (now < this.due) return;
    const nth = ++this.nth;
    const arc = arcs.add(now, 0.16, 0.34);
    this.due = now + (plain ? SPINS.seldom : SPINS.every);
    arc.at.set(x, SPINS.high + [0, 0.28, -0.32][nth % 3], z);
    // It sets off from behind one of the swords.
    arc.facing = angle + ((nth * 5) % arms) * (TAU / arms) - 0.4;
    Object.assign(arc, { hand: HAND.threads, from: 0, to: 2.7, reach: WHEEL.reach * (0.98 - 0.06 * (nth % 3)), width: 0.85, thick: 0.2, gather: 0.12, roll: [-0.04, 0.09, -0.12][nth % 3], power });
    arc.tint.copy(tint);
  }
}

/** The ten thousand rise: one pillar, no wider than he is, and he stands very small in it. */
export function pillar(lights: Lights, now: number, at: Point, tint: Color, power: number, plain: boolean): void {
  bundle(lights, at, 0, at, 9, 0.5, 1.1, tint, 1.2 * power, 0.55, now);
  for (let i = 0; i < (plain ? 3 : 6); i++) bundle(lights, offset(at, (i / 6) * TAU + 0.3, 2.3), 0.1, at, 2.6, 0.24, 0.7, tint, 0.8 * power, 0.95, now + 0.02 * i);
}

/** Where they are going to come down is the one place to look at: a single drum, of which first only the star is there, and once the swords
 * leave the ground everything runs together in it, faster and faster, until it falls. `still`: for eyes that bear no motion nothing runs. */
export function focus(faces: Pick<Seals, 'show'>, marks: Pick<Marks, 'streak'>, { x, z }: Point, since: number, share: number, power: number, still: boolean): void {
  const { falls, gathers, great } = MYRIAD;
  if (since < STARTS - 0.4 || since >= falls) return;
  const open = 0.36 * smooth(STARTS - 0.4, STARTS + 0.3, since) + 0.64 * smooth(gathers, falls - 0.2, since);
  const runs = clamp01((since - gathers) / (falls - gathers));
  faces.show(x, 0.05, z, great.radius * STARS * (0.55 + 0.45 * open), 0, Math.PI / 2, still ? 0 : since * 0.35 + runs * runs * 1.6, 0.5, COLORS.soul, (0.6 + 0.9 * open) * power, 0.85 * share, STAR);
  // Four of them at once would be a tangle, so a friend's has the drum alone.
  if (runs <= 0 || still || share < 1) return;
  for (let i = 0; i < FOCUS.rays; i++) {
    const a = (i / FOCUS.rays) * TAU + 0.26;
    // Every other one is a little behind.
    const run = clamp01(runs * 1.25 - (i % 2) * 0.25);
    const half = lerp(0.9, 1.25, run);
    const p = offset({ x, z }, a, lerp(FOCUS.from, FOCUS.to, run * run) * great.radius + half);
    marks.streak(p.x, p.z, a + Math.PI, 0.3, half * 1.1, 0.4, INK, 0, 0.9 * share * smooth(0, 0.2, run));
    marks.streak(p.x, p.z, a + Math.PI, 0.13, half, 0.4, COLORS.soul, (0.7 + 1.1 * run) * power, 0.3 * share);
  }
}

/** The star of the drum where they have come down, whose points run out as far as the blow does. */
export function starred(faces: Pick<Seals, 'stamp'>, now: number, { x, z }: Point, radius: number, share: number, power: number): void {
  const face = faces.stamp(now, 1.9, x, z, radius * STARS);
  face.tint.copy(COLORS.soul);
  Object.assign(face, { power: 0.34 * power, cover: 0.85 * share, from: STAR, turn: 0 });
}
/** One of the threads that run out from there along the ground, instead of the broad beams that burn white. */
export function runsOut(lights: Lights, now: number, at: Point, facing: number, radius: number, power: number): void {
  bundle(lights, offset(at, facing, 0.6), 0.15, offset(at, facing, radius * rand(1, 1.35)), 0.6, 0.4, 0.5, COLORS.soul, 0.8 * power, -0.92, now);
}
