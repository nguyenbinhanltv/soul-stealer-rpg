/** Who fights, for the rules: what he is, and the blow he is in. Everybody comes in by this file, and nobody by that of one calling:
 * its skills ask for him here as well, and would find nobody yet. */
import type { CallingId } from '../types';
import type { World } from '../world';
import type { Blow, Calling } from './calling';
import { fist } from './fist';
import { seal } from './seal';
import { sword } from './sword';

export const CALLINGS: Record<CallingId, Calling> = { sword, fist, seal };

export const callingOf = (w: World): Calling => CALLINGS[w.state.calling];

/** What the blow he is in, or the one he begins now, comes to. */
export function blowOf(w: World): Blow {
  const { blows, forms, drawn } = callingOf(w);
  const { combo, form, drawn: fromHome } = w.state.player;
  if (fromHome && drawn) return drawn;
  return combo === 2 && forms ? forms[form] : blows[combo];
}

/** Seconds into it at which it lands. */
export const landsAt = (w: World): number => w.state.player.actionDuration * blowOf(w).lands;
