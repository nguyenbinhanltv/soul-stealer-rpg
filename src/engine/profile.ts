/** A portable view of the installed saves. Keep the individual keys for older clients.
 * Board tickets, identity and submitted tapes never cross this boundary. */
import { ARMS_ORDER } from '../game/config';

const keys = ['settings', 'record', 'records', 'souls', 'duels', 'arms'] as const;
type Section = typeof keys[number];
type Sections = Partial<Record<Section, string>>;
const key = (id: Section) => 'hon-kiem.' + id;
export const readSection = (id: Section) => localStorage.getItem(key(id));
export const saveSection = (id: Section, data: string) => localStorage.setItem(key(id), data);

function snapshot(): Sections {
  const data: Sections = {};
  for (const id of keys) {
    const value = readSection(id);
    if (value !== null) data[id] = value;
  }
  const old = localStorage.getItem('hon-kiem.sound');
  if (!data.settings && old) data.settings = JSON.stringify({ version: 1, chosen: { sound: old } });
  return data;
}

export function backup(): string {
  return JSON.stringify({ game: 'hon-kiem', version: 1, data: snapshot() }, null, 2);
}

const object = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const positive = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
const counts = (x: unknown) => object(x) && Object.values(x).every(n => positive(n) && Number.isSafeInteger(n));

const isRun = (x: unknown) => object(x) && positive(x.wave) && Number.isInteger(x.wave) && positive(x.points) && positive(x.time);

function valid(id: Section, raw: string): boolean {
  if (id === 'arms') return ARMS_ORDER.some(arms => raw === arms);
  const v: unknown = JSON.parse(raw);
  if (!object(v)) return false;
  switch (id) {
    case 'settings': return v.version === 1 && object(v.chosen);
    case 'record': return isRun(v);
    case 'records': return Object.values(v).every(isRun);
    case 'souls': return counts(v.foes) && counts(v.blades);
    case 'duels': return Object.values(v).every(d => object(d) && positive(d.time) && typeof d.unscathed === 'boolean');
  }
}

/** Restore only present sections. Roll back completed writes if storage fills up. */
export function restore(raw: string): void {
  if (raw.length > 256000) throw Error('File too large');
  const value = JSON.parse(raw);
  if (value?.game !== 'hon-kiem' || value.version !== 1 || !object(value.data)) throw Error('Unsupported backup');
  const pending = keys.filter(id => Object.hasOwn(value.data, id));
  if (!pending.length || pending.some(id => typeof value.data[id] !== 'string' || !valid(id, value.data[id]))) throw Error('Invalid backup');
  const previous = pending.map(readSection);
  let i = 0;
  try {
    for (; i < pending.length; i++) saveSection(pending[i], value.data[pending[i]]);
  } catch (error) {
    while (i--) {
      const old = previous[i];
      if (old === null) localStorage.removeItem(key(pending[i]));
      else saveSection(pending[i], old);
    }
    throw error;
  }
}
