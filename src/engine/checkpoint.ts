import { playsOn, TODAY } from '../storage/compat';
import { slots,previousSave,readLarge, writeLarge } from '../storage/database';
import { encode } from './history';
import { CALLING_ORDER } from '../game/config';
import type { CallingId, OathId, SimState } from '../game/types';


export interface Checkpoint {
  rules: string;
  /** If those are older: the ones with which it has gone on since. */
  since?: string;
  wave: number;
  seed: number;
  ticks: number;
  /** What he fights as. The tape says it too, but only once it is played. */
  calling: CallingId;
  /** The same for what he had sworn before he set out. Left out if that was nothing. */
  vows?: readonly OathId[];
  tape: string;
}

/** A save from before there were callings is the swordsman's. */
const callingIn = (data: { calling?: unknown }) => (data.calling === undefined ? 'sword' : CALLING_ORDER.find((id) => id === data.calling));

export function checkpoint(rules: string, previous=false,slot=0): Checkpoint | null {
  const KEY=slots[slot];
  try {
    const data = JSON.parse((previous?previousSave(KEY):readLarge(KEY)) ?? 'null');
    const calling = data && callingIn(data);
    if (calling && playsOn(data,rules,calling,data.vows) && Number.isSafeInteger(data.seed) && data.seed >= 0 && data.seed < 2 ** 31 &&
        Number.isSafeInteger(data.ticks) && data.ticks > 0 && data.ticks <= 216000 &&
        Number.isSafeInteger(data.wave) && data.wave > 0 && typeof data.tape === 'string' && data.tape.length <= 1000000) return { ...data, calling };
  } catch { /* missing or corrupt checkpoint */ }
  return null;
}

/** Something is kept there, but these rules cannot go on with it. */
export function isOutgrown(rules: string, slot = 0): boolean {
  if (checkpoint(rules, false, slot) || checkpoint(rules, true, slot)) return false;
  try {
    return typeof JSON.parse(readLarge(slots[slot]) ?? 'null')?.tape === 'string';
  } catch {
    return false;
  }
}

export function saveCheckpoint(rules: string, state: SimState, bytes: Uint8Array | null,slot=0): boolean {
  const KEY=slots[slot];
  if (!bytes || bytes.length > 750000 || state.tick > 216000 || !state.tick || state.phase !== 'playing') return false;
  const data: Checkpoint = { rules, ...(rules !== TODAY && { since: TODAY }), seed: state.seed, wave: state.wave.number, ticks: state.tick, calling: state.calling, ...(state.vows.length && { vows: state.vows }), tape: encode(bytes) };
  try { writeLarge(KEY, JSON.stringify(data)); return true; } catch { return false; }
}

export function clearCheckpoint(slot=0): void {
  const KEY=slots[slot];
  try { writeLarge(KEY,null); } catch { /* storage unavailable */ }
}
