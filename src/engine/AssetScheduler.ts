import type { AssetName } from '../render/contracts';
import { lordOf } from '../game/signs';
import type { CallingId, SimState } from '../game/types';
import { isCalling, OWN_MODELS } from '../render/late';

export const groups = {
  ...OWN_MODELS,
  crowd: ['warden','kasa','brute','toad','spider','mada','gate'],
  lords: ['dragon','giant','fox'],
  field: ['crane','ferry','army'],
} as const satisfies Record<string, readonly AssetName[]>;
type Pack = keyof typeof groups;
/** What everybody meets sooner or later. The rest only comes when it is asked for. */
const ahead = ['crowd', 'lords', 'field'] as const satisfies readonly Pack[];
/** Which of them a system of the picture, or a foe, waits for. */
export function family(system: string): Pack | 'guardians' {
  if (system === 'guardians') return system;
  // What is drawn of a calling alone goes by its name: see render/callings.ts.
  const [calling] = system.split(' ');
  if (isCalling(calling)) return calling;
  if (/rival/i.test(system)) return 'sword';
  if (/dragon|giant|fox|ossuary/i.test(system)) return 'lords';
  if (/army|crane|ferry/i.test(system)) return 'field';
  return 'crowd';
}
export class AssetScheduler {
  readonly ready: Set<Pack>;
  /** `opened` is the calling whose models came with the title. */
  constructor(opened: CallingId = 'sword') {
    this.ready = new Set([opened]);
  }
  needed(s: SimState): Pack | undefined {
    if (!this.ready.has(s.calling)) return s.calling;
    // It is the soul of the rival, in his shape.
    if (s.guard.guardian?.kind === 'rival' && !this.ready.has('sword')) return 'sword';
    for (const foe of s.enemies) {
      if (foe.kind === 'husk' || foe.kind === 'wisp') continue;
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
    return ahead.find(p => !this.ready.has(p));
  }
}
