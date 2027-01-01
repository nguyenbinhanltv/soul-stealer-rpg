/**
 * The blows that send a ring across the pond as they land. What is painted for such a blow shows only where it strikes, and whoever has
 * left that in time still stands in the way of the ring. So the picture draws how far it will run, and it asks here.
 */
import { TOAD } from '../game/config';
import type { EnemyKind, EnemyState, TelegraphState } from '../game/types';

type Owner = Pick<EnemyState, 'id' | 'kind' | 'attack'>;
type Sign = Pick<TelegraphState, 'ownerId' | 'shape' | 'x' | 'z' | 'facing' | 'radius'>;

/** Where it starts, how far it runs, and the radius of what is painted around that place already. */
export interface Swell {
  x: number;
  z: number;
  reach: number;
  within: number;
}

/** From this wave on the slam of a brute sends one. */
const BRUTES_FROM = 6;
/** Before it leaps in earnest a warden may hop, and that sends none. What is painted for the hop is smaller. */
const HOP = 3;
/** The blow of each that sends one, and how far that runs. These numbers are those of the rules, which keep them to themselves: see tests/swells.test.ts. */
const SENT: Partial<Record<EnemyKind, { attack: EnemyState['attack']; reach: number }>> = {
  brute: { attack: 'slam', reach: 6.5 },
  toad: { attack: 'croak', reach: TOAD.ring.radius },
  warden: { attack: 'leap', reach: 9.5 },
  giant: { attack: 'palm', reach: 5.2 },
  dragon: { attack: 'breach', reach: 7 },
};

/** The ring that follows the blow this sign is for, if one does. */
export function swellOf(sign: Sign, owner: Owner | undefined, wave: number): Swell | null {
  const sent = owner && SENT[owner.kind];
  if (!sent || owner.attack !== sent.attack) return null;
  if ((owner.kind === 'brute' && wave < BRUTES_FROM) || (owner.kind === 'warden' && sign.radius < HOP)) return null;
  const { x, z, facing, radius } = sign;
  // The dragon goes along a strip and comes down at the end of it.
  if (sign.shape === 'line') return { x: x + Math.sin(facing) * radius, z: z + Math.cos(facing) * radius, reach: sent.reach, within: 0 };
  return { x, z, reach: sent.reach, within: radius };
}
