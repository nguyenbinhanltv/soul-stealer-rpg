import { equippedArt, wardReach } from '../world/arts';
import { flags } from '../flags';
import { terms } from '../world/bouts';
import type { Hero } from '../world/build';
import { lackOf } from '../world/crafts/craft';
import { nextBlow, strokesIn } from '../world/lords';
import { HZ, type Frame, type Pose } from '../world/protocol';
import { freshBreath } from '../world/relics';
import type { PlainCode } from '../world/say';
import { distance, type Point } from '../world/shore';
import { homeOf, restOf, skillIn, slotsOf } from '../world/skills';
import { threatened } from '../world/telegraph';
import { looks } from './crafts';

export function hostile(a: Pose, f: Frame) {
  return a.kind === 'ronin' ? !!f.duel?.opponents.includes(a.id) : a.kind !== 'dummy';
}

/** This is an indication of danger, never a promise of a hit. Only wisp missiles have a target in the protocol. */
export function incoming(actors: Pose[], f: Frame, self: Pose) {
  return (
    !!nextBlow(strokesIn(f), self, f.tick, true) ||
    (!f.duel?.strokes && actors.some((a) => a.hp > 0 && a.warn > f.tick && hostile(a, f) && threatened(a, self, !!f.aimed?.includes(a.id))))
  );
}

/** What his next answer brings. There is little room beside his portrait, so the names go without their meaning. */
export function response(hero: Hero, f: Frame, p: Point): PlainCode | undefined {
  const art = equippedArt(hero)?.art;
  if (f.turn && art === 'body') return 'field.bodyArt';
  if (f.chase && art === 'breath') return 'field.answer';
  if (f.ward && art === 'ward' && distance(f.ward, p) <= wardReach) return 'field.wardArt';
  // A breath that is only being kept gives way to the guard that is ready.
  if (f.held) return 'field.practiseParry';
  if (f.still && (!f.guard || freshBreath(f))) return 'field.stillWater';
  if (f.guard) return 'glossary.parry';
}

/** What he has of all his skills. The keys of the old layout have no place for more than the first one. */
export const craftOf = (f: Frame) => (flags.keys ? f.craft : undefined);
/** The skills on screen in the order of their keys, with the ticks until each is ready, how far it is, and what it lacks besides.
 * Thumbs have no room for the last one before it can be used, and before a round the sets for it lie there. */
export function skillsShown(f: Frame, self: Pose, touch: boolean, actors: readonly Pose[] = []) {
  const { calling = 'sword' } = self,
    craft = craftOf(f),
    look = looks[calling],
    has = { craft, ...(craft && look.around?.(f, self, actors)) };
  return slotsOf(calling, craft).flatMap((slot) => {
    const { id, move } = skillIn(calling, slot, craft)!,
      // What another skill of this slot rests for is not for him to wait for: a ward that stands can always be let go.
      rest = !craft || move.cooldown ? restOf(f, self, slot) : 0,
      whole = f.duel && slot === homeOf(calling) ? terms.rest : move.cooldown,
      lacks = craft && lackOf(calling, id, has),
      usable = !rest && !lacks,
      lit = !!craft && !!look.lit?.(id, craft, usable);
    return touch && slot === 'f' && (!usable || f.duel?.count) ? [] : [{ slot, id, rest, lacks, lit, ready: lacks ? 0 : rest ? Math.max(0, 1 - rest / whole) : 1 }];
  });
}

/** A nearby foe is a reference, not a lock-on. Keep its identity through reordering and small distance changes.
 * Encounter mobs have stable m<number> ids in spawn order. Never reuse the shared shield as individual HP. */
export function targets(actors: Pose[], f: Frame, self: Pose, previous?: string) {
  const foes = actors.filter((a) => hostile(a, f) && a.hp > 0);
  if (f.run?.kind === 'hunt') {
    const lords = foes.filter((a) => a.style === 'lord' && distance(a, self) < 24);
    if (lords.length) return lords;
  } else if (f.run) {
    foes.sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)));
    // One lord has one health, however many of him there seem to be.
    return f.run.lord ? foes.slice(0, 1) : foes;
  }
  const boss = foes.find((a) => a.kind === 'warden' && distance(a, self) < 24);
  if (boss) return [boss];
  if (!f.combat && !f.duel) return [];
  const near = foes.filter((a) => a.kind !== 'gate' && (f.duel ? a.kind === 'ronin' : distance(a, self) < 18));
  const score = (a: Pose) => distance(a, self) - (a.id === previous ? 2 : 0);
  near.sort((a, b) => score(a) - score(b) || a.id.localeCompare(b.id));
  return near.slice(0, 1);
}

/** Server-confirmed hits survive a sheet transition. Spending HP on a loadout or reconnecting isn't a blow. */
export type Injury = { amount: number; until: number };
export function injury(f: Frame, previous?: Injury): Injury | undefined {
  const amount = f.events.reduce(
    (sum, e) => (e.type === 'hit' && e.hurt && !e.remote ? sum + (e.amount ?? 0) : sum),
    0,
  );
  if (amount > 0) return { amount, until: f.tick + Math.round(1.6 * HZ) };
  return previous && f.tick < previous.until ? previous : undefined;
}

/** Project to the edge of the little map when the destination is outside its field. */
export function bearing(from: Point, to: Point, radius = 29) {
  const k = Math.min(1, radius / (distance(from, to) || 1));
  return { x: (to.x - from.x) * k, z: (to.z - from.z) * k };
}
