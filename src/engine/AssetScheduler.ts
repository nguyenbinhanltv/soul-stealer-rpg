import type { AssetName } from '../render/contracts';
import { lordOf } from '../game/signs';
import type { SimState } from '../game/types';

export const groups = {
  crowd: ['warden','kasa','brute','toad','spider','mada','gate'],
  lords: ['dragon','giant','fox'],
  field: ['crane','ferry','army'],
} as const satisfies Record<string, readonly AssetName[]>;
type Pack = keyof typeof groups;
const names = Object.keys(groups) as Pack[];
export function family(system: string): Pack | 'guardians' {
  if (system === 'guardians') return system;
  if (/dragon|giant|fox|ossuary/i.test(system)) return 'lords';
  if (/army|crane|ferry/i.test(system)) return 'field';
  return 'crowd';
}
export class AssetScheduler {
  readonly ready = new Set<Pack>();
  needed(s: SimState): Pack | undefined {
    for (const foe of s.enemies) {
      if (foe.kind === 'husk' || foe.kind === 'wisp' || foe.kind === 'rival') continue;
      const pack = family(foe.kind);
      if (pack !== 'guardians' && !this.ready.has(pack)) return pack;
    }
    if (!this.ready.has('field') && (s.crane.phase !== 'away' || s.ferry || (s.army && s.army.waits <= 0))) return 'field';
  }
  next(s: SimState) {
    const urgent = this.needed(s);
    if (urgent) return urgent;
    const next = family(lordOf(s.seed, Math.max(1,s.wave.number)));
    if (next !== 'guardians' && !this.ready.has(next)) return next;
    return names.find(p => !this.ready.has(p));
  }
}
