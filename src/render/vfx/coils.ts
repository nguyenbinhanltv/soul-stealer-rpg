/**
 * The breath of a sword at rest: thin strokes that wind half a turn round it, are painted, stay for a while and are wiped
 * away, one for each of its tiers. When it takes aim they all run up into its point, and out of that comes the dragon.
 */
import { Vector3 } from 'three';
import type { SceneSystem } from '../contracts';
import { FAMILY_COLORS } from '../palette';
import { THIN } from '../stage';
import { writesInInk, type BladePose } from './blades';
import type { Kit } from './kit';
import { hash, lerp, smooth } from './math';
import { RUNG, type RungLook } from './ribbons';
import { STROKE, VIOLET } from './strokes';

/** Seconds from one breath to the next, and in which each is painted, stays and is wiped away: all but one are there, so that one can count them. */
const BREATH = { every: 6, painted: 0.8, stays: 3.8, wiped: 1 };
/** Where the middle of each lies between the grip and the point, from 0 to 1, for a sword of the third tier and one of the fourth. */
const MIDDLES: Partial<Record<number, readonly number[]>> = { 3: [0.41, 0.64, 0.85], 4: [0.3, 0.5, 0.68, 0.86] };
/**
 * In lengths of the sword: how much of it a stroke climbs, how far from it the lowest and the highest one belly out, clear of
 * the two small swords that stand beside it, how far they go before and behind it, and half their width.
 */
const COIL = { climbs: 0.3, low: 0.185, high: 0.1, deep: 0.08, width: 0.028 };
/** How far round it goes, from behind the steel almost to its front edge, and in how many steps. */
const TURN = [0.02, 0.88] as const;
const STEPS = 14;
const STRENGTH = 0.9;
/** Seconds in which the strokes run up into the point. */
const GATHERS = 0.22;

export function createCoils({ blades, clear, clock, ctx, strokes }: Kit): SceneSystem {
  const { camera, env } = ctx;
  const rung = new Float64Array(RUNG.floats);
  const right = new Vector3();
  const front = new Vector3();
  const spot = new Vector3();
  const across = new Vector3();
  const look: RungLook = { style: STROKE.breath, tint: FAMILY_COLORS.pierce, fades: VIOLET, strength: STRENGTH, seed: 0 };

  /**
   * One stroke: seen from the camera a crescent beside the sword. It is there from `wiped` to `painted`, 0 to 1 along it, and
   * `gathered` is how far it has run up into the point.
   */
  const draw = ({ direction, grip, tip }: BladePose, middle: number, hand: number, painted: number, wiped: number, gathered: number, ink: number): void => {
    if (!strokes.fits(STEPS + 3)) return;
    const long = grip.distanceTo(tip);
    const climbs = COIL.climbs * (1 - 0.6 * gathered);
    const out = hand * lerp(COIL.low, COIL.high, smooth(0.45, 0.95, middle)) * (1 - 0.85 * gathered);
    const at = lerp(middle, 0.99, gathered * gathered);
    for (let step = 0; step <= STEPS; step++) {
      const q = step / STEPS;
      const turn = lerp(TURN[0], TURN[1], q) * Math.PI;
      spot.copy(grip).addScaledVector(direction, (at + (q - 0.5) * climbs) * long).addScaledVector(right, out * Math.sin(turn) * long).addScaledVector(front, -COIL.deep * Math.cos(turn) * long);
      // Square to the stroke as the camera sees it.
      const aside = out * Math.cos(turn) * (TURN[1] - TURN[0]) * Math.PI;
      const half = (COIL.width * long) / Math.hypot(aside, climbs);
      across.copy(right).multiplyScalar(climbs * half).addScaledVector(direction, -aside * half);
      rung[1] = spot.x - across.x;
      rung[2] = spot.y - across.y;
      rung[3] = spot.z - across.z;
      rung[4] = spot.x + across.x;
      rung[5] = spot.y + across.y;
      rung[6] = spot.z + across.z;
      // Violet at both ends.
      rung[RUNG.age] = Math.min(1, Math.abs(q - 0.5) * 2.2);
      rung[RUNG.along] = q;
      rung[RUNG.ink] = ink * smooth(q, q + 0.12, painted * 1.12) * smooth(wiped * 1.12 - 0.12, wiped * 1.12, q);
      if (step === 0) strokes.pinch(rung);
      strokes.rung(rung, look);
    }
    strokes.pinch(rung);
  };

  return {
    name: 'vfx.coils',
    update(_frame, sim) {
      if (sim.myriad.active) return;
      const { now } = clock;
      // In the book of souls a sword hangs over the pond as if it stood in the ground.
      const home = sim.phase === 'gallery' ? 'hold' : 'orbit';
      for (const pose of blades.list) {
        const { id, phase, thin, tier, time } = pose;
        const middles = MIDDLES[tier];
        if (!pose.present || !middles || !writesInInk(pose)) continue;
        const rests = phase === home && time > 0.5;
        if (!rests && (phase !== 'aim' || time > GATHERS)) continue;
        front.copy(camera.position).sub(pose.middle);
        right.copy(pose.direction).cross(front).normalize();
        front.copy(right).cross(pose.direction);
        // Where its sword is let through as far as it goes, nothing is left of them.
        const ink = Math.max(0, 1 - thin / THIN) * clear.calm;
        for (let i = 0; i < tier; i++) {
          // The lowest of one with three is on the left, and that of one with four on the right.
          const hand = (i + tier) % 2 ? -1 : 1;
          look.seed = hash(id * 3.1 + i);
          if (!rests) {
            look.strength = Math.min(clear.light, STRENGTH * lerp(1, 2.2, time / GATHERS));
            draw(pose, middles[i], hand, 1, 0, smooth(0, GATHERS, time), ink * (1 - smooth(GATHERS * 0.75, GATHERS, time)));
            continue;
          }
          // Without motion they are all there, and stay.
          const at = env.glareScale === 0 ? BREATH.painted : ((now / BREATH.every + i / tier + hash(id)) % 1) * BREATH.every;
          look.strength = STRENGTH;
          draw(pose, middles[i], hand, at / BREATH.painted, (at - BREATH.painted - BREATH.stays) / BREATH.wiped, 0, ink * smooth(0.5, 1.2, time));
        }
      }
    },
    dispose() {},
  };
}
