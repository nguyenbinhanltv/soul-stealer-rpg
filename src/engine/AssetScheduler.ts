import type { AssetName } from '../render/contracts';
import { lordOf } from '../game/signs';
import { pondLord } from '../game/workshops/route';
import { CALLING_ORDER } from '../game/config';
import type { SimState } from '../game/types';
import { callingIn, figureOf, FIGURES, isFigure, reflectionOf, STAND_IN, type Figure } from '../render/figures';
import { modelsOf } from '../render/late';
import type { BodyId } from '../world/bodies';

type Pack = Figure | 'crowd' | 'lords' | 'field';
export const groups: Readonly<Record<Pack, readonly AssetName[]>> = {
  ...(Object.fromEntries(FIGURES.map((figure) => [figure, modelsOf(figure)])) as Record<Figure, readonly AssetName[]>),
  crowd: ['warden','kasa','brute','toad','spider','mada','gate'],
  lords: ['dragon','giant','fox'],
  field: ['crane','ferry','army'],
};
/** What everybody meets sooner or later. The rest only comes when it is asked for. */
const ahead = ['crowd', 'lords', 'field'] as const satisfies readonly Pack[];
/** Which of them a system of the picture, or a foe, waits for. `reflection`: whom Tâm Ma looks like just now. */
export function family(system: string, reflection: Figure = STAND_IN): Pack | 'guardians' {
  if (system === 'guardians') return system;
  // What is drawn of one figure alone goes by its name: see render/callings.ts.
  const figure = system.split(' ').find(isFigure);
  if (figure) return figure;
  if (/rival/i.test(system)) return reflection;
  if (/dragon|giant|fox|ossuary/i.test(system)) return 'lords';
  if (/army|crane|ferry/i.test(system)) return 'field';
  return 'crowd';
}
const callings: ReadonlySet<string> = new Set(CALLING_ORDER);
/** Whether a system can be drawn once this pack is there. What belongs to a calling comes with either of its two figures. */
export function comesWith(system: string, pack: Pack | undefined): boolean {
  const [first] = system.split(' ');
  if (callings.has(first)) return !!pack && isFigure(pack) && callingIn(pack) === first;
  return family(system) === pack;
}
export class AssetScheduler {
  readonly ready: Set<Pack>;
  /** `opened` is the figure whose models came with the title, and `self` says what he looks like now. */
  constructor(opened: Figure = STAND_IN, private readonly self: Readonly<{ body?: BodyId }> = {}) {
    this.ready = new Set([opened]);
  }
  needed(s: SimState): Pack | undefined {
    const own = figureOf(s.calling, this.self.body);
    if (!this.ready.has(own)) return own;
    const reflection = reflectionOf(s.calling, this.self.body);
    // It is the soul of the rival, in his shape.
    if (s.guard.guardian?.kind === 'rival' && !this.ready.has(reflection)) return reflection;
    for (const foe of s.enemies) {
      if (foe.kind === 'husk' || foe.kind === 'wisp') continue;
      const pack = family(foe.kind, reflection);
      if (pack !== 'guardians' && !this.ready.has(pack)) return pack;
    }
    if (!this.ready.has('field') && (s.crane.phase !== 'away' || s.ferry || (s.army && s.army.waits <= 0))) return 'field';
  }
  next(s: SimState) {
    const urgent = this.needed(s);
    if (urgent) return urgent;
    const lord = s.workshop?.site ? 'warden' : (s.workshop ? pondLord : lordOf)(s.seed, Math.max(1,s.wave.number));
    const next = family(lord, reflectionOf(s.calling, this.self.body));
    if (next !== 'guardians' && !this.ready.has(next)) return next;
    return ahead.find(p => !this.ready.has(p));
  }
}
