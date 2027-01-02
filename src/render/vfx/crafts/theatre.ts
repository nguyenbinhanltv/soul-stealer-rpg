/** The puppet theatre. Everything hangs from strings here: they cut, they tighten, and what is pulled along them is made of wood. */
import { Color } from 'three';
import { railPivot } from '../../../game/workshops/minds';
import type { Cast, Point, Workshop } from '../../../game/workshops/types';
import type { Kit } from '../kit';
import { lerp, rand } from '../math';
import { splashed, waysOut } from '../reaps';
import { COLORS } from '../shading';
import type { ShardRecipe } from '../shards';
import type { SparkRecipe } from '../sparks';
import { STROKE } from '../strokes';
import { TAU, type Hand } from './lines';

const WOOD = new Color('#c08a4e');
const LACQUER = new Color('#8f2a1e');
const DUSTY = new Color('#b59a78');

const DUST: SparkRecipe = { kind: 'puff', life: [0.5, 1.15], size: [0.45, 1.05], speed: [1, 3.6], spread: 0.7, lift: [0.3, 1.5], scatter: 0.4, drag: 2.6, gravity: -0.1, glow: 1, cover: 0.5 };
const GRINDS: SparkRecipe = { kind: 'spark', life: [0.18, 0.42], size: [0.05, 0.1], speed: [4, 11], spread: 0.35, lift: [0.6, 3], drag: 1.5, gravity: 9, glow: 1.7, cover: 0.5 };
const SPLINTERS: ShardRecipe = { life: [0.7, 1.3], size: [0.025, 0.06], stretch: [2.5, 6], speed: [2, 6], spread: 0.55, lift: [1.8, 4.6], scatter: 0.3, gravity: 15, tumble: true, glow: 0 };

/** Metres from string to string in the hand of the master, and half the width of one. */
const STRING = 0.085;
/** Seconds for the whole way over the rails, for a pull at the strings, and for the turn of a hand. */
const RUNS = { rail: 0.13, peg: 0.08, sweep: 0.13 };

export function createTheatre({ clock, marks, shards, sparks, walls }: Kit, hand: Hand) {
  const { lay, write } = hand;
  const chips = (x: number, z: number, dx: number, dz: number, many: number, scale: number, delay = 0) => {
    shards.burst(SPLINTERS, many, x, 0.25, z, dx, 0.5, dz, WOOD, scale, delay);
    shards.burst(SPLINTERS, many * 0.4, x, 0.25, z, dx, 0.5, dz, LACQUER, scale, delay);
  };

  /**
   * What has run over one piece of the rails: both of its wheels have ground along, and dust stands where it was. Its calf may come
   * after it on a narrower way: that one is red, so nothing black lies on it.
   */
  const run = (c: Cast, from: Point, to: Point, delay: number, seconds: number, calf?: Cast) => {
    const long = Math.hypot(to.x - from.x, to.z - from.z);
    if (long < 0.5) return;
    const angle = Math.atan2(to.x - from.x, to.z - from.z), [dx, dz] = [Math.sin(angle), Math.cos(angle)];
    if (!calf) {
      const body = write(STROKE.sweep, from.x, from.z, c.width * 0.95, seconds, 1.1, { tx: to.x, tz: to.z, back: true, strength: 0.35 });
      body.born += delay;
    }
    for (const side of [-1, 1]) {
      const out = side * (calf ? (c.width + calf.width) / 2 + 0.08 : c.width * 0.5), [ox, oz] = [dz * out, -dx * out];
      const rut = calf
        ? write(STROKE.sweep, from.x + ox, from.z + oz, (c.width - calf.width) / 2, seconds, 1.3, { tx: to.x + ox, tz: to.z + oz, strength: 0.25 })
        : write(STROKE.line, from.x + ox, from.z + oz, c.width * 0.16, seconds, 1.5, { tx: to.x + ox, tz: to.z + oz, strength: 0.9, cools: 5 });
      rut.born += delay;
    }
    const steps = Math.ceil(long / 1.7);
    for (let i = 0; i < steps; i++) {
      const share = (i + rand(0.2, 0.8)) / steps, [x, z] = [lerp(from.x, to.x, share), lerp(from.z, to.z, share)], side = i % 2 ? 1 : -1;
      const when = delay + share * seconds;
      sparks.burst(DUST, 2, x, 0.25, z, dz * side, 0.2, -dx * side, DUSTY, c.calf ? 0.6 : 1, when);
      sparks.burst(GRINDS, 3, x + dz * side * c.width * 0.5, 0.1, z - dx * side * c.width * 0.5, dx, 0.25, dz, COLORS.hostile, 1, when);
      if (i % 2) chips(x, z, dz * side, -dx * side, 1, 1, when);
    }
  };

  return {
    /** Down the rails, over the turntable and out on the side that was set. */
    rail(c: Cast, _kept: boolean, { casts }: Readonly<Workshop>) {
      const calf = casts.find((o) => o.calf && o.owner === c.owner);
      const first = Math.hypot(c.x - railPivot.x, c.z - railPivot.z), second = Math.hypot(c.tx - railPivot.x, c.tz - railPivot.z);
      const half = (RUNS.rail * first) / Math.max(first + second, 1);
      run(c, c, railPivot, 0, half, calf);
      run(c, railPivot, { x: c.tx, z: c.tz }, half, RUNS.rail - half, calf);
      const end = Math.atan2(c.tx - railPivot.x, c.tz - railPivot.z);
      for (const turn of [-0.8, 0, 0.8]) lay('spray', c.tx, c.tz, end + turn, c.width * (turn ? 1.5 : 2.1), 1, RUNS.rail);
      // It takes the corner on two wheels.
      lay('spray', railPivot.x, railPivot.z, Math.atan2(railPivot.x - c.x, railPivot.z - c.z), c.width * 2, 1, half);
      chips(c.tx, c.tz, Math.sin(end), Math.cos(end), c.calf ? 3 : 7, 1.2, RUNS.rail);
    },

    /** A peg as long as an arm goes through the boards: he pulls it down with one stroke, and ink splashes from under the plate. */
    peg(c: Cast) {
      const { reach, tx: x, tz: z } = c;
      // From his hands to the plate, one pull of a broad brush.
      const long = Math.hypot(c.x - x, c.z - z);
      if (long > reach) write(STROKE.sweep, c.x, c.z, reach * 0.3, RUNS.peg, 1.2, { tx: x, tz: z, back: true, strength: 0.3 });
      const crack = marks.add('crack', clock.now, 1.9, x, z, reach);
      crack.line = 0.09;
      crack.cover = 0.9;
      crack.power = 0.8;
      crack.tint.copy(COLORS.hostile);
      const turn = rand(0, TAU);
      splashed(hand, x, z, reach * 1.45, waysOut(8, turn), 2);
      for (let i = 0; i < 6; i++) {
        const a = turn + (i / 6) * TAU, [dx, dz] = [Math.sin(a), Math.cos(a)];
        chips(x + dx * reach * 0.4, z + dz * reach * 0.4, dx, dz, 2, 1.1);
        sparks.burst(DUST, 1, x + dx * reach * 0.5, 0.15, z + dz * reach * 0.5, dx, 0.2, dz, DUSTY, 0.8);
      }
    },

    /** Five strings off five fingers, one pull from side to side. */
    sweep(c: Cast) {
      const hand = c.id % 2 ? 1 : -1, from = c.angle - hand * c.width, to = c.angle + hand * c.width;
      for (let i = 0; i < 5; i++) {
        const radius = c.reach * (0.42 + i * 0.135), late = 0.12 * (4 - i) * hand;
        const string = write(STROKE.line, c.x, c.z, STRING * (1 + i * 0.35), RUNS.sweep, 1.1, { radius, from: from - late * 0.3, to: to - late, strength: 1, cools: 5 });
        string.born += i * 0.008;
      }
      write(STROKE.sweep, c.x, c.z, c.reach * 0.2, RUNS.sweep, 0.9, { radius: c.reach * 0.72, from, to, strength: 0.25 });
      for (let i = 0; i < 6; i++) {
        const share = (i + 0.5) / 6, a = lerp(from, to, share), [x, z] = [c.x + Math.sin(a) * c.reach * 0.9, c.z + Math.cos(a) * c.reach * 0.9];
        lay('spray', x, z, a + hand * 1.1, rand(0.8, 1.2), 0.85, share * RUNS.sweep);
        chips(x, z, Math.sin(a + hand), Math.cos(a + hand), 1, 1, share * RUNS.sweep);
      }
    },

    /** Strings from all sides tighten round whoever stands in the middle, and the boards break. */
    slam({ reach, x, z }: Cast) {
      const turn = rand(0, TAU);
      for (let i = 0; i < 10; i++) {
        const a = turn + ((i + rand(-0.2, 0.2)) / 10) * TAU, [dx, dz] = [Math.sin(a), Math.cos(a)], past = a + Math.PI + rand(-0.5, 0.5);
        write(STROKE.line, x + dx * reach * 1.02, z + dz * reach * 1.02, STRING, 0.09, 1.3, { tx: x + Math.sin(past) * reach * 0.35, tz: z + Math.cos(past) * reach * 0.35, strength: 0.9, cools: 5 });
        chips(x + dx * reach * 0.6, z + dz * reach * 0.6, dx, dz, 1, 1.3, 0.06);
        sparks.burst(DUST, 1, x + dx * reach * 0.6, 0.2, z + dz * reach * 0.6, dx, 0.2, dz, DUSTY, 1, 0.05);
      }
      write(STROKE.sweep, x, z, reach * 0.1, 0.12, 1.2, { radius: reach * 0.88, from: turn, to: turn + TAU * 0.95, strength: 0.4 });
      const crack = marks.add('crack', clock.now + 0.05, 2, x, z, reach * 0.85);
      crack.line = 0.1;
      crack.cover = 0.9;
      crack.power = 0.8;
      crack.tint.copy(COLORS.hostile);
      const front = walls.add('ripple', clock.now + 0.05, 0.36, x, 0, z);
      front.from = reach * 0.4;
      front.to = reach;
      front.width = 0.6;
      front.height = 0.4;
      front.power = 0.5;
      front.cover = 0.4;
      front.tint.copy(COLORS.hostile);
    },
  };
}
