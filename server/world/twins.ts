import { windup } from '../../src/world/telegraph';
import type { Mob } from '../../src/world/zone';

/** Ticks between the blows of the twins. A party shares them, and 40 is a little more than a guard needs to come back.
 * Alone it is nearer the pace of one guardian, or a few missed guards end a fight that the others forgive. */
const beats = { alone: 75, party: 40 };
/** One guard turns one blow. Two blows on the same beat could only be survived by leaving,
 * so whichever twin has not started yet waits until the other blow has landed and the guard is ready again. */
export function alternate(twins: readonly Mob[], t: number, alone: boolean) {
  const [a, b] = twins,
    beat = alone ? beats.alone : beats.party;
  if (!a.hp || !b.hp) return;
  // Only one of them may begin on any tick, taking turns so that neither waits for a twin that is still walking.
  const held = twins[t % 2];
  held.next = Math.max(held.next, t + 1);
  for (const [m, other] of [
    [a, b],
    [b, a],
  ]) {
    if (m.warn || !other.warn) continue;
    const lands = Math.max(t, m.next) + windup(m.kind);
    if (lands < other.warn + beat) m.next = other.warn + beat - windup(m.kind);
  }
}
