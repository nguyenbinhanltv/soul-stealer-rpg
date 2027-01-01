/**
 * With the flag `shine`: he is still for a moment before a blow, and again once it has landed. The clips stay as they are, he only goes
 * through them at another pace: sooner to where he has drawn back furthest, a breath there, quickly to the hit, a longer breath, and the rest
 * a little faster. The frame of the hit is the same one as without, and so is the last.
 */
import type { Calling } from '../world/callings';

/** Frames. `loads`: of the clip, where he has drawn back furthest. `before`, `after`: how long he keeps a pose. `takes`: from there to the hit.
 * `from`: until then nothing is held, because that is where a blow before this one lands. */
type Held = { hit: number; loads: number; before: number; takes: number; after: number; from: number };
const held = (hit: number, loads: number, before: number, takes: number, after: number, from = 0): Held => ({ hit, loads, before, takes, after, from });
export const HELD: Partial<Record<Calling, Record<string, Held>>> = {
  fist: {
    slash_1: held(7, 3, 2, 3, 5), slash_2: held(7, 3, 2, 3, 5), slash_3: held(10, 5, 3, 3, 8), thrust: held(10, 5, 2, 3, 6), quake: held(24, 17, 5, 4, 10),
    // Whoever goes round on one heel does not stop once he has struck.
    ward_out: held(8, 4, 3, 3, 7), chain_thrust: held(26, 21, 3, 4, 7, 18), chain_push: held(26, 23, 3, 3, 7, 18), chain_whirl: held(26, 21, 3, 4, 0, 18),
  },
  seal: {
    slash_1: held(8, 4, 2, 3, 4), slash_2: held(8, 4, 2, 3, 4), slash_3: held(11, 6, 3, 4, 8), thrust: held(11, 6, 2, 4, 4), whirl: held(11, 7, 2, 3, 6),
    inscribe: held(24, 19, 3, 4, 3), unseal: held(14, 10, 4, 3, 11),
    // Until the last stroke of the drum she goes with it. Then it is quiet, and so is she.
    grand: held(32, 23, 4, 4, 10, 21),
  },
};
/** Nobody stands as still as a stone: so many frames of the clip go by meanwhile. */
const DRIFTS = { before: 0.4, after: 1 };

/** Which frame of the clip is seen `at` this one of the move, of `total`. */
export function heldAt({ hit, loads, before, takes, after, from }: Held, at: number, total: number): number {
  const waits = hit - takes - before,
    strikes = hit - takes,
    goes = hit + after;
  if (at <= from || at >= total || (!after && at >= hit)) return at;
  if (at < waits) return from + ((loads - from) * (at - from)) / (waits - from);
  if (at < strikes) return loads + (DRIFTS.before * (at - waits)) / before;
  if (at < hit) {
    // It begins slowly and is fastest where it lands.
    const k = (at - strikes) / takes;
    return loads + DRIFTS.before + (hit - loads - DRIFTS.before) * k * (0.45 + 0.55 * k);
  }
  if (at < goes) return hit + (DRIFTS.after * (at - hit)) / after;
  const k = (at - goes) / (total - goes);
  return hit + DRIFTS.after + (total - hit - DRIFTS.after) * k * (0.5 + k * (1.5 - k));
}
