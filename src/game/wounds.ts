/** Who is undone by what, and what the wounds of an enemy mean for it. See `counters.ts` for how they are dealt. */
import { COUNTER, UNDOING } from './config';
import type { BladeArchetype, EnemyKind, EnemyState, SimState } from './types';

type Wounded = Pick<EnemyState, 'kind' | 'wounds'>;

export const undoes = (family: BladeArchetype, { kind }: { kind: EnemyKind }) => UNDOING[kind].by === family;

/** Share of the wounds it can bear that it has. */
export const depthOf = ({ kind, wounds }: Wounded) => (wounds > 0 ? wounds / UNDOING[kind].most : 0);

/** How much deeper any blow goes into cracked stone. */
export const brittle = (enemy: Wounded) => (undoes('crush', enemy) ? 1 + COUNTER.crack * depthOf(enemy) : 1);

/** Souls that a sabre has loosened, which leave with its own. */
export const loosened = (enemy: Wounded) => (undoes('slash', enemy) && enemy.wounds > 0 ? COUNTER.souls : 0);

/** The family that undoes the enemy he has locked on to, if there is one. */
export function answerTo({ enemies, lockId }: Pick<SimState, 'enemies' | 'lockId'>): BladeArchetype | null {
  const prey = lockId ? enemies.find(({ id }) => id === lockId) : undefined;
  return prey ? UNDOING[prey.kind].by : null;
}
