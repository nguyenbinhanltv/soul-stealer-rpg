/**
 * What stands behind a blade on its page of the book: the stroke it writes in a fight, set down once and left there to be
 * looked at. Straight swords from the third tier on write a dragon, and all of the last tier have a creature of their own:
 * both are in spirits.ts.
 */
import { Vector3 } from 'three';
import { MAX_TIER } from '../../game/config';
import type { BladeArchetype } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { FAMILY_COLORS } from '../palette';
import { hasDragon } from './blades';
import type { Kit } from './kit';
import { clamp01, smooth } from './math';
import { Pen } from './pens';
import { STROKE } from './strokes';

/** Metres behind the blade, so that it lies behind the ronin too, seconds after the page has opened between which it is written, how old it looks, and how strong its light is. */
const LIES = { behind: 1.5, from: 0.35, to: 1.15, life: 3, age: 0.24, strength: 0.8 };
const POINTS = 22;
/** Seconds that seem to lie between two points: a slow brush would draw a thin stroke. */
const APART = 0.011;

interface Way {
  style: number;
  /** Half the width of the stroke, and its length in metres. */
  width: number;
  long: number;
  /** Where the brush is, to the right of the middle of the blade and above it, for a share of the way. */
  at(share: number): readonly [number, number];
}

const WAYS: Readonly<Record<BladeArchetype, Way>> = {
  // Round the blade from below, like the moon.
  slash: { style: STROKE.sweep, width: 0.34, long: 6, at: (share) => [1.28 * Math.cos(4.4 - share * 4.7), 1.22 * Math.sin(4.4 - share * 4.7)] },
  pierce: { style: STROKE.line, width: 0.3, long: 4.4, at: (share) => [-1.75 + 3.5 * share, -0.95 + 1.9 * share + 0.16 * Math.sin(share * Math.PI)] },
  crush: { style: STROKE.fall, width: 0.62, long: 3.5, at: (share) => [0.12 * Math.sin(share * 2.6), 1.75 - 3.3 * share] },
};

export function createPages(kit: Kit): SceneSystem {
  const { blades, clear, clock, ctx, strokes } = kit;
  const { camera } = ctx;
  const families = Object.keys(WAYS) as BladeArchetype[];
  const pens = Object.fromEntries(families.map((family, i) => [family, new Pen(clear, { style: WAYS[family].style, tint: FAMILY_COLORS[family], strength: LIES.strength, life: LIES.life, facing: WAYS[family].width, front: 0.4, seed: 0.37 * (i + 1) }, 1)])) as Record<BladeArchetype, Pen>;
  const right = new Vector3();
  const up = new Vector3();
  const middle = new Vector3();
  const spot = new Vector3();

  return {
    name: 'vfx.pages',
    update(_frame, sim) {
      if (sim.phase !== 'gallery') return;
      const pose = blades.list.find(({ phase, present }) => present && phase === 'hold');
      if (!pose || pose.tier === MAX_TIER || hasDragon(pose)) return;
      const { now } = clock;
      const way = WAYS[pose.archetype];
      const pen = pens[pose.archetype];
      // For eyes that bear no motion it is there from the beginning.
      const written = ctx.env.glareScale === 0 ? 1 : smooth(LIES.from, LIES.to, pose.time);
      if (written < 0.05) return;
      right.setFromMatrixColumn(camera.matrixWorld, 0);
      up.setFromMatrixColumn(camera.matrixWorld, 1);
      middle.copy(pose.middle);
      spot.copy(middle).sub(camera.position).setY(0).normalize();
      middle.addScaledVector(spot, LIES.behind);
      pen.begin(way.long);
      for (let i = 0; i <= POINTS; i++) {
        const [x, y] = way.at(clamp01((i / POINTS) * written));
        spot.copy(middle).addScaledVector(right, x).addScaledVector(up, y);
        pen.trail.record(now - LIES.age * LIES.life - (POINTS - i) * APART, spot, spot);
      }
      pen.draw(strokes, now, camera.position);
    },
    dispose() {},
  };
}
