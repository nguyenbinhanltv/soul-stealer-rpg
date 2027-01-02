/**
 * What has gone down a whole strip leaves one broad stroke of ink with an edge of bone in it, where there was red while it was still to come:
 * the rival's blades on their way home, and the tails of the fox.
 */
import { Color } from 'three';
import { FANG } from '../../game/enemies/fangs';
import type { GameEvent, SimState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { createHand, type Hand } from './crafts/lines';
import type { Kit } from './kit';
import { whose } from './pool';
import { rand } from './math';
import { COLORS } from './shading';
import { STROKE } from './strokes';

const BONE = new Color(0.86, 0.79, 0.62);
/** Metres: how far before his hand it ends, and the shortest way that is worth a stroke. */
const INK = { half: 0.62, short: 0.7, least: 1.6 };
/** A tail comes down all at once, hardest with its tip: there the ink is widest, and it ends this far before her. Three of them would be one blot at her feet. */
const TAIL = { short: 2.1, half: 0.62, runs: 0.07 };
/** How wide the edge is beside the ink, and seconds until both have dried away; the edge goes first. */
const EDGE = 0.21;
const DRIES = { ink: 0.95, edge: 0.55 };
/** The blade is quicker at the end than at the beginning, and the ink must not run ahead of the blow. */
const RUNS = FANG.home * 0.6;

/** One such stroke, `half` metres to either side, written within `runs` seconds. */
export function passed(hand: Hand, x: number, z: number, tx: number, tz: number, half: number, runs: number): void {
  const mine = whose.own;
  whose.own = false;
  hand.write(STROKE.sweep, x, z, half, runs, DRIES.ink, { tx, tz, tint: COLORS.hostile, strength: 0.16, cools: 12 });
  hand.write(STROKE.line, x, z, half * EDGE, runs, DRIES.edge, { tx, tz, tint: BONE, strength: 1.5, cools: 0.6 });
  whose.own = mine;
}

/** A splash: where its arms begin and end, as shares of the circle, how wide they are at their ends, how much wider at their roots, and how long it lies there. Whoever stands in the middle of his own hides most of it, so it goes `beyond`. */
const SPLASH = { from: 0.1, to: [0.78, 1.22], half: [0.045, 0.08], opens: 2.8, runs: 0.06, dries: 1.1, beyond: 1.3 } as const;

/** Somebody has come down here, or burst: one flat splash of ink as wide as the circle that said so, with few long arms. `ways` are where they go, in radians. Under a body only a `stout` one is seen. */
export function splashed(hand: Hand, x: number, z: number, radius: number, ways: readonly number[], stout = 1): void {
  const mine = whose.own;
  whose.own = false;
  for (const way of ways) {
    const [dx, dz] = [Math.sin(way), Math.cos(way)], from = radius * SPLASH.from, to = radius * rand(...SPLASH.to) * (stout > 1 ? SPLASH.beyond : 1);
    hand.write(STROKE.line, x + dx * from, z + dz * from, radius * rand(...SPLASH.half) * stout, SPLASH.runs, SPLASH.dries * rand(0.85, 1.1), {
      tx: x + dx * to, tz: z + dz * to, opens: SPLASH.opens, tint: COLORS.hostile, strength: 0.12, cools: 14,
    });
  }
  const blot = hand.lay('blot', x, z, ways[0], radius * 1.5, SPLASH.dries);
  blot.starts = 0.5;
  blot.cools = 14;
  whose.own = mine;
}

/** So many ways out of the middle, none of them where one expects it. */
export const waysOut = (many: number, first = rand(0, Math.PI * 2)): number[] => Array.from({ length: many }, (_, i) => first + ((i + rand(-0.28, 0.28)) / many) * Math.PI * 2);

export function createReaps(kit: Kit): SceneSystem {
  const hand = createHand(kit, 20);

  const home = (event: Extract<GameEvent, { type: 'fangRecall' }>, { rival }: Readonly<SimState>) => {
    // They have only just set off, so where they are is where they stood.
    for (const { phase, x, z } of rival?.blades ?? []) {
      const long = Math.hypot(event.x - x, event.z - z);
      if (phase !== 'recall' || long < INK.least) continue;
      const share = 1 - INK.short / long;
      passed(hand, x, z, x + (event.x - x) * share, z + (event.z - z) * share, INK.half, RUNS);
    }
  };

  const tail = ({ x, z, facing, length, width }: Extract<GameEvent, { type: 'lash' }>) => {
    const [dx, dz] = [Math.sin(facing), Math.cos(facing)];
    passed(hand, x + dx * length, z + dz * length, x + dx * TAIL.short, z + dz * TAIL.short, width * TAIL.half, TAIL.runs);
  };

  return {
    name: 'vfx.reaps',
    onEvent(event, sim) {
      if (event.type === 'fangRecall') home(event, sim);
      else if (event.type === 'lash') tail(event);
    },
    update() {
      hand.draw();
    },
    dispose() {},
  };
}
