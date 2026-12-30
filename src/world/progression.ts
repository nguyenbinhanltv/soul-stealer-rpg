import { level, type Hero } from './build';
import { doors, progression, realms, type Door, type Method, type RealmBook } from './realms';
import { requireRule } from './rules';
import { joined, numbered, say, thing, type Saying } from './say';

export * from './realms';

export function profile(h: Hero) {
  return h.journey?.active ? progression(h.xp, h.journey.book.passed) : undefined;
}

/** What each realm is worth for good, in percent of power and of health: nothing at the first, then the same step every
 * time and for every calling. This is the only table. The blows, the page and the comparison all read it. */
export const weights = realms.map((_, rank) => ({ power: rank, health: rank * 1.5 }));
export type Weight = (typeof weights)[number];
export const hasStature = (h: Hero) => !!h.journey?.active && h.journey.features.includes('stature');
/** Of the realm that was entered. A closed door holds it back, however much tu vi waits behind it. */
export const weight = (h: Hero): Weight => weights[hasStature(h) ? profile(h)!.rank : 0];
/** How much of that power the guardians of a dungeon answer with health of their own, so that a run pays per hour what it
 * paid before. Not all of it, because the second button is no stronger for a realm. Set with
 * scripts/verify/world-dungeons.mjs. */
export const answered = 0.8;
/** The realm that comes next. Behind a closed door it is the one that the tu vi already there leads to, which may be further
 * than one step. Nothing after the last. */
export function ahead(h: Hero): Weight | undefined {
  const { rank, waiting } = profile(h)!;
  return weights[waiting ? progression(h.xp, h.journey!.book.passed + 1).rank : rank + 1];
}
/** What the way from one realm to another gives, in one short line. */
export const gift = (to: Weight, from = weights[0]) => say('receipts.realmGift', { power: to.power - from.power, health: to.health - from.health });
/** The same for a hero who has just moved up, or nothing while the realm stays or weighs nothing. */
function given(from: Weight, h: Hero): Saying | undefined {
  const to = weight(h);
  if (to.power > from.power) return gift(to, from);
}
type Place = ReturnType<typeof progression>;
export const periodSaid = (at: Place) =>
  at.waiting ? thing('brimming') : at.final ? say('things.marks', { n: at.marks }) : numbered('period', at.phase);
/** A place on the way: the realm, and how far into it. */
export const stageSaid = (at: Place): Saying[] => [numbered('realm', at.rank + 1), periodSaid(at)];
/** Where somebody stands. Whoever does not cultivate has a level. */
export function rankSaid(h: Hero): Saying[] {
  const at = profile(h);
  return at ? stageSaid(at) : [say('plan.level', { n: level(h.xp) })];
}
/** The next mark on the way. Within a realm it is only the next part of it. */
export const nextStage = (at: Place): Saying =>
  at.final ? say('plan.nextMark') : at.phase < 2 ? numbered('period', at.phase + 1) : numbered('realm', at.rank + 2);
/** How far it is to there, for a bar that has to say so. */
export const meterSaid = (at: Place): Saying =>
  at.waiting ? say('plan.meterFull') : say('plan.meter', { earned: at.earned, span: at.span });
/** What to say when tu vi alone has carried somebody over a mark. A door says so by itself. */
export function reached(before: Hero | undefined, after: Hero): Saying[] | undefined {
  const from = before && profile(before),
    to = profile(after);
  if (!from || !to || from.title === to.title || before.journey!.book.passed !== after.journey!.book.passed) return;
  return joined(
    say('receipts.realmReached', { realm: numbered('realm', to.rank + 1), period: periodSaid(to) }),
    given(weight(before), after),
  );
}

export function proof(book: RealmBook, id: Door, step: number, method: Method, place?: string) {
  const t = book.trials[id];
  const index = doors.findIndex((d) => d.id === id);
  if (!t || index < 0 || book.passed < index || t.steps.length !== step || step >= doors[index].hints.length) return false;
  t.steps.push(method);
  t.stage = 0;
  if (place) t.place = place;
  else delete t.place;
  delete t.wrong;
  return true;
}
/** Where each form of a door can be done against something that hits back. */
export const grounds: Record<Door, ('lure' | 'reply' | 'light')[]> = {
  bamboo: ['lure'],
  rhythm: ['reply', 'reply'],
  return: ['lure', 'reply', 'light'],
};
/** Whether this form was ever done against a real enemy, on the way through the door or after it. */
export const fought = (book: RealmBook, id: Door, form: number) =>
  book.trials[id].steps[form] === 'field' || !!book.field?.[id]?.includes(form);
/** Combat marks of one door, for the realm page and the receipts. */
export function combatMarks(book: RealmBook, id: Door) {
  const { hints } = doors.find((d) => d.id === id)!;
  return { done: hints.filter((_, form) => fought(book, id, form)).length, need: hints.length };
}
export function confirmDoor(h: Hero, id: string, now: number) {
  const b = h.journey?.book;
  requireRule(h.journey?.active && b, 'refusals.realmsClosed');
  const d = doors[b.passed];
  requireRule(d && d.id === id, 'refusals.otherDoor');
  requireRule(h.xp >= d.xp, 'refusals.notEnoughXp');
  const t = b.trials[d.id],
    old = weight(h);
  requireRule(t.steps.length === d.hints.length, say('refusals.finishTrial', { door: thing(d.id) }));
  t.at = now;
  t.set = h.active;
  b.passed++;
  const current = progression(h.xp, b.passed);
  return joined(say('receipts.realmEntered', { realm: numbered('realm', current.rank + 1), xp: h.xp }), given(old, h));
}
