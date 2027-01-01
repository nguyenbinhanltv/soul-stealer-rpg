/**
 * What the cuts of autumn leave. Each is one stroke of the brush from rim to rim, ink on stone and foam on the pond, and throws the
 * leaves of maple that lay there up in a curtain, most of them where all the cuts cross.
 */
import type { GameEvent, TelegraphState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { createHand, type Line } from './crafts/lines';
import { groundAt } from './ground';
import type { Kit } from './kit';
import { rand } from './math';
import { whose } from './pool';
import { COLORS } from './shading';
import { STROKE } from './strokes';

/** Seconds between two cuts, as the light of them has it, and from rim to rim. */
const FLURRY = 0.035;
const RUNS = 0.09;
/** Gone before the next figure strikes, and dark long before that. */
const DRIES = 0.95;
const STEP = 0.5;
const HALF = 0.34;
/** Metres between two gusts of leaves along a cut, and the leaves of each. */
const GUST = { apart: 1.5, leaves: 3, speed: 6.5, large: 2.5 };
/** Ink and foam reach this far into each other where the stone ends. */
const OVERLAP = 0.7;
/** What flies up where all of them cross: leaves, metres, metres a second. */
const CROSSING = { leaves: 11, wide: 1.3, speed: 9 };

export function createMaples(kit: Kit): SceneSystem {
  const { clock, ctx, debris } = kit;
  const { env } = ctx;
  const hand = createHand(kit, 40);

  const isWet = (x: number, z: number) => groundAt(x, z, env.biome, env.uniforms.uWaterLevel.value > 0) === 'water';
  const wet = (rest: Partial<Line>, water: boolean): Partial<Line> => (water ? { ...rest, tint: COLORS.slash, strength: 0.6, cools: 2 } : { ...rest, strength: 0.25, cools: 13 });

  const cut = ({ x, z, facing, radius: length }: TelegraphState, delay: number) => {
    const [dx, dz] = [Math.sin(facing), Math.cos(facing)];
    let begun = 0, water = isWet(x, z);
    for (let at = STEP; ; at += STEP) {
      const ends = at >= length, now = isWet(x + dx * at, z + dz * at);
      if (!ends && now === water) continue;
      const from = Math.max(0, begun - OVERLAP), to = Math.min(at + OVERLAP, length);
      hand.write(STROKE.line, x + dx * from, z + dz * from, HALF * (water ? 0.75 : 1), (RUNS * (to - from)) / length, DRIES, wet({ tx: x + dx * to, tz: z + dz * to, born: clock.now + delay + (RUNS * from) / length }, water));
      if (ends) break;
      begun = at;
      water = now;
    }
    for (let at = rand(0.4, 1); at < length; at += GUST.apart) debris.burst(GUST.leaves, x + dx * at, z + dz * at, 0.5, GUST.speed, delay + (RUNS * at) / length, GUST.large);
  };

  /** Where two of them cross, which is where he stood. */
  const crossing = ([a, b]: readonly TelegraphState[]) => {
    const [ax, az, bx, bz] = [Math.sin(a.facing), Math.cos(a.facing), Math.sin(b.facing), Math.cos(b.facing)];
    const t = ((b.x - a.x) * bz - (b.z - a.z) * bx) / (ax * bz - az * bx);
    return [a.x + ax * t, a.z + az * t] as const;
  };

  const strike = ({ figures }: Extract<GameEvent, { type: 'artStrike' }>) => {
    figures.forEach((figure, order) => cut(figure, order * FLURRY));
    if (figures.length < 2) return;
    const [x, z] = crossing(figures);
    debris.burst(CROSSING.leaves, x, z, CROSSING.wide, CROSSING.speed, figures.length * FLURRY, GUST.large);
  };

  return {
    name: 'vfx.maples',
    onEvent(event) {
      if (event.type !== 'artStrike' || event.season !== 'autumn') return;
      whose.own = false;
      strike(event);
      whose.own = true;
    },
    update() {
      hand.draw();
    },
    dispose() {},
  };
}
