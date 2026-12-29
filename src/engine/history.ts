import { readLarge, writeLarge } from '../storage/database';
import type { Say } from '../i18n';
import type { Outcome } from '../game/replay';
import type { BladeArchetype, GameEvent } from '../game/types';
import type { Downfall } from './ledger';

export interface Entry extends Outcome {
  at: number;
  seed: number;
  rules: string;
  ticks: number;
  taken: number;
  downfall: Downfall | null;
  tape?: string;
}
const KEY = 'hon-kiem.history.v1';
const FAMILIES = ['slash', 'pierce', 'crush'] as const;
export const blankMastery = () => ({ slash: 0, pierce: 0, crush: 0 });
export type Mastery = ReturnType<typeof blankMastery>;
export const titleFor = (t: Say, hits: number) => t(hits >= 1000 ? 'journal.title3' : hits >= 250 ? 'journal.title2' : hits >= 50 ? 'journal.title1' : 'journal.title0');

export function train(mastery: Mastery, event: GameEvent) {
  if (event.type === 'hit' && event.damage > 0 && Object.hasOwn(mastery, event.source)) mastery[event.source as BladeArchetype]++;
}

export function journal(): { entries: Entry[]; mastery: Mastery } {
  const mastery = blankMastery();
  try {
    const data = JSON.parse(readLarge(KEY) ?? '{}');
    for (const family of FAMILIES) {
      const hits = data.mastery?.[family];
      if (Number.isSafeInteger(hits) && hits > 0) mastery[family] = hits;
    }
    const entries = data.entries?.filter((r: Entry) => r && Number.isFinite(r.at) && Number.isFinite(r.points) &&
      Number.isSafeInteger(r.ticks) && Array.isArray(r.details?.blades) && r.details.blades.every(Array.isArray)) ?? [];
    // Those from before there were callings are the swordsman's.
    return { entries: entries.slice(0, 10).map((run: Entry) => ({ ...run, details: { ...run.details, calling: run.details.calling ?? 'sword' } })), mastery };
  } catch { return { entries: [], mastery }; }
}

export function encode(bytes: Uint8Array): string {
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += 8192) parts.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
  return btoa(parts.join(''));
}

export function archive(entry: Entry, bytes: Uint8Array, hits: Mastery): void {
  const { entries, mastery } = journal();
  for (const family of FAMILIES) mastery[family] += hits[family];
  entries.unshift(entry);
  entries.splice(10);
  // Leave room for the board's pending submission. Drop old tapes before summaries.
  if (bytes.length < 300000) entry.tape = encode(bytes);
  let budget = 800000;
  for (const run of entries) {
    if ((budget -= run.tape?.length ?? 0) < 0) delete run.tape;
  }
  try {
    writeLarge(KEY, JSON.stringify({ entries, mastery }));
  } catch {
    for (const run of entries) delete run.tape;
    try { writeLarge(KEY, JSON.stringify({ entries, mastery })); } catch { /* private browsing */ }
  }
}
