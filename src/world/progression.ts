import type { Hero } from './build';
import { requireRule } from './rules';
import { joined, numbered, say, thing, type Saying } from './say';

export const realms = [
  ['Nhập Môn', 0, 40, 180],
  ['Luyện Cốt', 480, 1200, 2880],
  ['Thông Mạch', 6000, 8000, 10000],
  ['Nội Kình', 12000, 14000, 16000],
  ['Hóa Kình', 18000, 20000, 22000],
  ['Ngự Khí', 24000, 27000, 30000],
  ['Minh Tâm', 33000, 38000, 43000],
  ['Thông Huyền', 48000, 56000, 64000],
  ['Tông Sư', 72000, 84000, 96000],
  ['Quy Chân', 108000],
] as const;
export const periods = ['Sơ kỳ', 'Trung kỳ', 'Hậu kỳ'];
export const doors = [
  { id: 'bamboo', name: 'Mượn lực', xp: realms[3][1], hints: ['Dẫn cú nện hoặc chặt tre trúng quái ở Bãi trúc 6.'] },
  {
    id: 'rhythm',
    name: 'Giữ nhịp',
    xp: realms[6][1],
    hints: ['Đỡ chuẩn hoặc né đúng rồi phóng kiếm trúng trong 4 giây.', 'Lặp lại sau một đòn khác. Có thể để chuyến sau.'],
  },
  {
    id: 'return',
    name: 'Trả kiếm',
    xp: realms[9][1],
    hints: [
      'Dẫn Thạch quỷ nện tre trúng quái rồi thoát đường tre đổ.',
      'Đỡ chuẩn hoặc né đúng rồi phóng kiếm trúng trong 4 giây.',
      'Đưa đèn qua lối băng hoặc cầu đá rồi đến Miếu cổ.',
    ],
  },
] as const;
export type Door = (typeof doors)[number]['id'];
export type Method = 'field' | 'lesson';
export type Trial = {
  steps: Method[];
  stage: number;
  wrong?: boolean;
  at?: number;
  set?: number;
  /** The landmark nearest to where the last form was done, as `area/id`. Missing in books from before it was kept. */
  place?: string;
};
export type RealmBook = {
  revision: 1;
  inherited: number;
  passed: number;
  trials: Record<Door, Trial>;
  /** Forms done in the open after the dummy had already passed them. They only mark, and never open a door. */
  field?: Partial<Record<Door, number[]>>;
};
export const xpText = (xp: number) => xp.toLocaleString('vi-VN');
export function newBook(inherited = 0): RealmBook {
  const trial = (): Trial => ({ steps: [], stage: 0 });
  return {
    revision: 1,
    inherited,
    passed: doors.filter((d) => inherited >= d.xp).length,
    trials: { bamboo: trial(), rhythm: trial(), return: trial() },
  };
}
const steps = realms.flatMap(([name, ...values], rank) => values.map((xp, phase) => ({ name, rank, xp, phase })));
export const summit = realms[9][1];
export const meritSpan = 3000;

/** The proof index caps the displayed rank. XP never becomes a spendable balance. */
export function progression(xp: number, passed: number) {
  const door = doors[passed];
  const waiting = !!door && xp >= door.xp;
  const shown = waiting ? door.xp - 1 : xp;
  const index = steps.findLastIndex((s) => s.xp <= shown);
  const s = steps[Math.max(0, index)];
  const final = s.xp === summit;
  const marks = final ? Math.floor((xp - summit) / meritSpan) : 0;
  const span = final ? meritSpan : steps[index + 1].xp - s.xp;
  const earned = waiting ? span : xp - s.xp - marks * meritSpan;
  const held = waiting ? xp - door.xp : 0;
  const period = waiting ? 'Viên mãn' : final ? marks + ' dấu' : periods[s.phase];
  return {
    ...s,
    index,
    title: s.name + ' · ' + period,
    period,
    waiting,
    door,
    held,
    final,
    marks,
    span,
    earned,
    ratio: earned / span,
    remaining: span - earned,
    meter: waiting ? 'Đủ tu vi' : xpText(earned) + ' / ' + xpText(span),
    next: final ? 'dấu ghi công' : steps[index + 1].name === s.name ? periods[s.phase + 1] : steps[index + 1].name,
  };
}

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
const percent = (n: number) => '+' + n.toLocaleString('vi-VN') + '%';
/** What the way from one realm to another gives, in one short line. */
export const gift = (to: Weight, from = weights[0]) =>
  percent(to.power - from.power) + ' lực, ' + percent(to.health - from.health) + ' HP tối đa';
/** The same for a hero who has just moved up, or nothing while the realm stays or weighs nothing. */
function given(from: Weight, h: Hero): Saying | undefined {
  const to = weight(h);
  if (to.power > from.power) return say('receipts.realmGift', { power: to.power - from.power, health: to.health - from.health });
}
const periodSaid = (at: ReturnType<typeof progression>) =>
  at.waiting ? thing('brimming') : at.final ? say('things.marks', { n: at.marks }) : numbered('period', at.phase);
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
