import { compatible } from '../storage/compat';
import { slots,previousSave,readLarge, writeLarge } from '../storage/database';
import { encode } from './history';
import type { SimState } from '../game/types';


export interface Checkpoint {
  rules: string;
  wave: number;
  seed: number;
  ticks: number;
  tape: string;
}

export function checkpoint(rules: string, previous=false,slot=0): Checkpoint | null {
  const KEY=slots[slot];
  try {
    const data = JSON.parse((previous?previousSave(KEY):readLarge(KEY)) ?? 'null');
    if (data && compatible(data.rules,rules) && Number.isSafeInteger(data.seed) && data.seed >= 0 && data.seed < 2 ** 31 &&
        Number.isSafeInteger(data.ticks) && data.ticks > 0 && data.ticks <= 216000 &&
        Number.isSafeInteger(data.wave) && data.wave > 0 && typeof data.tape === 'string' && data.tape.length <= 1000000) return data;
  } catch { /* missing or corrupt checkpoint */ }
  return null;
}

export function saveCheckpoint(rules: string, state: SimState, bytes: Uint8Array | null,slot=0): boolean {
  const KEY=slots[slot];
  if (!bytes || bytes.length > 750000 || state.tick > 216000 || !state.tick || state.phase !== 'playing') return false;
  const data: Checkpoint = { rules, seed: state.seed, wave: state.wave.number, ticks: state.tick, tape: encode(bytes) };
  try { writeLarge(KEY, JSON.stringify(data)); return true; } catch { return false; }
}

export function clearCheckpoint(slot=0): void {
  const KEY=slots[slot];
  try { writeLarge(KEY,null); } catch { /* storage unavailable */ }
}
