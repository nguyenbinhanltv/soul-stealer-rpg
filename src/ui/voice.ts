/**
 * The words of whoever fights in the Tower. They were written for a swordsman. A calling that says one of the lines in words of its
 * own has it under a key of its own, `kneels_fist` beside `kneels`, as in the open world (words.ts), so nothing on the screen asks who he is.
 */
import type { CallingId } from '../game/types';
import { HANDS } from '../engine/commands';
import type { Say } from '../i18n';
import { useT } from '../i18n/useT';
import { useHud } from './store';

const made = new WeakMap<Say, Partial<Record<CallingId, Say>>>();

export function voiced(t: Say, calling: CallingId): Say {
  if (calling === 'sword') return t;
  const voices = made.get(t) ?? {};
  made.set(t, voices);
  // A line that is not there says nothing.
  const find = t as (key: string, ...filling: unknown[]) => string;
  return (voices[calling] ??= ((key: string, ...filling: unknown[]) => find(`${key}_${calling}`, ...filling) || find(key, ...filling)) as Say);
}

/** Whoever has a hand of his own in the Tower fights as what that says, and the others as the swordsman. */
export const fighting = (calling: string | undefined): CallingId => (calling !== undefined && calling in HANDS ? (calling as CallingId) : 'sword');

/** The words for the fight that goes on now, or for whom he sets out as next. */
export const useVoice = (): Say => voiced(useT('tower'), useHud((s) => fighting(s.hand.calling)));
