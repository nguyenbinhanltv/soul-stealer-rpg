import type { Peer } from './community';
import type { Family, Hero } from './build';
import type { Rune } from './runs';
import type { Point } from './shore';
import { needsRealm, roads, tier, walked } from './arts';
import { requireRule } from './rules';
import { numbered, say, thing, type Said, type Saying } from './say';

export const forms = ['Đón kiếm', 'Qua bóng', 'Ba nhịp', 'Tam thức'];
export const tasks = ['Đỡ chuẩn khi vòng đỏ khép', 'Lướt đúng nhịp rồi phóng kiếm', 'Đỡ chuẩn rồi tự chém đủ ba nhát'];
export const cues = [
  ['Chờ tới khi vành sáng vừa chạm viền ngoài mới chạm Chém.', 'Đừng giữ Chém, chỉ bấm một lần sát nhịp cuối.'],
  [
    'Lướt về phía hình nhân ngay trước khi đòn rơi, rồi chạm Phi kiếm trong 4 giây.',
    'Hãy lướt dọc mép đòn sắp nện. Phóng kiếm khi thấy Tĩnh Thủy.',
  ],
  [
    'Đỡ chuẩn rồi tự chém đều tay ba lần. Nhát cuối phải chạm hình nhân.',
    'Sau khi đỡ, đứng sát hình nhân. Bấm nhát tiếp ngay trước khi nhát trước dứt.',
  ],
];
export const loan = 'Nguyệt Đao · Phá Sơn +0';
/** How somebody solved a form, counted by the server in ticks. Never a recording of keys.
 * Guard and dash: before the blow lands. Far: tenths of a metre from the dummy when the dash starts.
 * Side: eighths of a turn from the dummy. Cast: after the dodge. Cuts: the pause before each of the three. */
export type Beat = { guard?: number; dash?: number; far?: number; side?: number; cast?: number; cuts?: number[] };
const widest = { guard: 9, dash: 11, far: 30, side: 7, cast: 200, cuts: 120 };
/** Only a whole beat of small whole numbers counts. Anything else is left out and thầy Giang shows the form. */
export function validBeat(form: number, b: Beat | undefined): b is Beat {
  const fits = (n: unknown, most: number) => Number.isInteger(n) && (n as number) >= 0 && (n as number) <= most;
  const dodge = form === 1 || form === 3;
  return !!(
    b &&
    (form === 1 || fits(b.guard, widest.guard)) &&
    (!dodge || (['dash', 'far', 'side', 'cast'] as const).every((k) => fits(b[k], widest[k]))) &&
    (form < 2 || (Array.isArray(b.cuts) && b.cuts.length === 3 && b.cuts.every((n) => fits(n, widest.cuts))))
  );
}
export type Lesson = {
  v: 1;
  form: number;
  tip: number;
  loan: 'base';
  key: string;
  beat?: Beat;
  /** The three forms in an own order. Missing for the one thầy Giang teaches. */
  order?: number[];
};
export type Letter = { peer: Peer; lesson: Lesson; accepted: boolean; solved?: number; shared?: boolean; beat?: Beat };
/** The own way through the three forms in one order, and how the last pupil answered it. */
export type Version = { ticks: number; beat?: Beat; answer?: { peer: Peer; ticks: number; beat?: Beat } };
export type School = {
  best: (number | null)[];
  /** The own timing beside each best time. Missing for records older than this. */
  beats?: (Beat | null)[];
  sent?: Letter;
  received?: Letter;
  replies: number[];
  inscriptions: number[];
  /** By the order, written as '201'. */
  own?: Partial<Record<string, Version>>;
};
/** '201' for the last form first. Undefined unless each of the three is there once. */
export const orderOf = (key: string) =>
  /^[0-2]{3}$/.test(key) && new Set(key).size === 3 ? [...key].map(Number) : undefined;
export const named = (l: Pick<Lesson, 'form' | 'order'>) =>
  l.order ? 'Bài tự ghép · ' + l.order.map((i) => forms[i]).join(', ') : forms[l.form];
export const formSaid = (l: Pick<Lesson, 'form' | 'order'>): Saying => {
  if (!l.order) return numbered('form', l.form);
  const [first, second, third] = l.order.map((i) => numbered('form', i));
  return say('things.ownForms', { first, second, third });
};
export const newSchool = (): School => ({ best: [null, null, null, null], replies: [], inscriptions: [] });
export const school = (h: Hero) =>
  h.journey?.active && h.journey.features.includes('teaching') ? h.journey.school : undefined;
export const canTeach = (h: Hero, k: number, order?: string) =>
  tier(h) >= (k === 3 ? 10 : 9) && !!(order ? school(h)?.own?.[order] : school(h)?.best[k]);
/** Why the three forms cannot be joined in an own order yet. Without the arts there is no road to walk first. */
export function unjoined(h: Hero): Saying | undefined {
  const b = h.journey?.features.includes('arts') ? h.journey.arts : undefined;
  if (tier(h) < 10) return needsRealm(10);
  if (b && !roads.every((_, i) => walked(b, i))) return say('refusals.roadsFirst');
}
/** A scene of the arts, played in the place of a form. */
export type Staging = {
  /** What is asked for, and what to change after a try that failed. */
  title: string;
  hint: string;
  /** The borrowed pair as it is worn now. */
  pair: [Family, Family];
  /** Places on the ground: where to stand, what to guard, where to go. */
  marks: Rune[];
  /** What can be done here beside fighting, as commands and their names. */
  acts: [string, string][];
  /** The same words for a page that knows the codes. */
  said?: { title: Saying[]; hint: Saying[]; marks: Saying[]; acts: Saying[] };
  /** The actor who carries the lantern, or the ferryman. */
  bearer?: string;
  /** A narrow way to stay on, `half` metres to both sides. */
  lane?: { from: Point; to: Point; half: number };
};
export type Training = {
  id: string;
  step: number;
  form: number;
  /** The teacher is showing the lesson. The pupil watches. */
  demo?: true;
  /** Whose timing is shown. Missing for thầy Giang. */
  by?: string;
  left: number;
  response: boolean;
  progress: number;
  /** Missing for the forms of thầy Giang, which use `step`, `form`, `response` and `progress`. */
  scene?: Staging;
};
export type Mastery = { id: string; lesson: Lesson; attempt: string; ticks: number; beat?: Beat };
export function lessonFor(h: Hero, choice: string): Lesson {
  const s = school(h);
  requireRule(s, 'refusals.teachingClosed');
  if (choice === 'letter') {
    const l = s.received;
    requireRule(l && validLesson(h, l.lesson), 'refusals.noLetter');
    return l.lesson;
  }
  if (choice === 'reply') {
    const l = s.sent;
    requireRule(l?.shared && l.beat, 'refusals.noAnswer');
    return { ...l.lesson, beat: l.beat };
  }
  const [kind, key] = choice.split(':'),
    order = kind === 'own' || kind === 'answer' ? orderOf(key ?? '') : undefined;
  if (order && choice === kind + ':' + key) {
    const why = unjoined(h),
      own = s.own?.[key],
      beat = kind === 'own' ? own?.beat : own?.answer?.beat;
    requireRule(!why, why);
    requireRule(beat || kind === 'own', 'refusals.noAnswer');
    return { v: 1, form: 3, tip: 0, loan: 'base', key: 'own', order, ...(beat && { beat }) };
  }
  requireRule(/^[0-3]$/.test(choice), 'refusals.chooseLesson');
  return { v: 1, form: +choice, tip: 0, loan: 'base', key: 'npc' };
}
/** Whose timing the lesson of `lessonFor` carries. */
export function author(h: Hero, choice: string) {
  const s = school(h),
    [kind, key] = choice.split(':');
  if (kind === 'letter') return s?.received?.peer.name;
  if (kind === 'reply') return s?.sent?.peer.name;
  if (kind === 'answer') return s?.own?.[key]?.answer?.peer.name;
  if (kind === 'own') return h.name;
}
export function validLesson(h: Hero, l: Lesson) {
  const s = school(h),
    b = s?.received,
    out = s?.sent;
  return !!(
    s &&
    l.v === 1 &&
    l.loan === 'base' &&
    Number.isInteger(l.form) &&
    l.form >= 0 &&
    l.form < 4 &&
    (!l.order || (l.form === 3 && Array.isArray(l.order) && orderOf(l.order.join('')))) &&
    (l.key === 'npc' ||
      (l.key === 'own' && l.order && !unjoined(h)) ||
      (b?.accepted && b.lesson.key === l.key && b.lesson.form === l.form) ||
      (out?.shared && out.lesson.key === l.key && out.lesson.form === l.form))
  );
}
export function solveLesson(h: Hero, m: Mastery): Said {
  const s = school(h),
    l = m.lesson,
    i = l.form;
  requireRule(s && validLesson(h, l) && m.ticks > 0, 'refusals.lessonRecalled');
  const beat = validBeat(i, m.beat) ? m.beat : undefined,
    seconds = (m.ticks / 60).toFixed(1);
  if (l.key === 'own') {
    // The forms of thầy Giang keep their own record. A timing from another order would not fit them.
    const own = (s.own ??= {}),
      key = l.order!.join(''),
      known = own[key];
    if (!known) own[key] = { ticks: m.ticks, ...(beat && { beat }) };
    else {
      if (beat && (!known.beat || m.ticks < known.ticks)) known.beat = beat;
      known.ticks = Math.min(known.ticks, m.ticks);
    }
    return say(known ? 'receipts.formSolved' : 'receipts.formCarved', { form: thing('ownForm'), seconds });
  }
  const old = s.best[i];
  if (!l.order) {
    if (!old || m.ticks < old) s.best[i] = m.ticks;
    // A record from before the timing was kept gets one from the next attempt, without having to be beaten.
    if (beat && (!s.beats?.[i] || !old || m.ticks < old)) (s.beats ??= [null, null, null, null])[i] = beat;
    if (!s.inscriptions.includes(i)) s.inscriptions.push(i);
  }
  const letter = s.received;
  if (letter?.lesson.key === l.key) {
    if (beat && (!letter.beat || m.ticks < letter.solved!)) letter.beat = beat;
    letter.solved = Math.min(letter.solved ?? Infinity, m.ticks);
  }
  const form = l.order ? thing('ownForm') : numbered('form', i);
  return say(l.order || old ? 'receipts.formSolved' : 'receipts.formCarved', { form, seconds });
}
