import type { Peer } from './community';
import type { Hero } from './build';
import { tier } from './arts';
import { requireRule } from './rules';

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
export type Lesson = { v: 1; form: number; tip: number; loan: 'base'; key: string; beat?: Beat };
export type Letter = { peer: Peer; lesson: Lesson; accepted: boolean; solved?: number; shared?: boolean; beat?: Beat };
export type School = {
  best: (number | null)[];
  /** The own timing beside each best time. Missing for records older than this. */
  beats?: (Beat | null)[];
  sent?: Letter;
  received?: Letter;
  replies: number[];
  inscriptions: number[];
};
export const newSchool = (): School => ({ best: [null, null, null, null], replies: [], inscriptions: [] });
export const school = (h: Hero) =>
  h.journey?.active && h.journey.features.includes('teaching') ? h.journey.school : undefined;
export const canTeach = (h: Hero, k: number) => tier(h) >= (k === 3 ? 10 : 9) && !!school(h)?.best[k];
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
};
export type Mastery = { id: string; lesson: Lesson; attempt: string; ticks: number; beat?: Beat };
export function lessonFor(h: Hero, choice: string): Lesson {
  const s = school(h);
  requireRule(s, 'Tạm dừng truyền dạy');
  if (choice === 'letter') {
    const l = s.received;
    requireRule(l && validLesson(h, l.lesson), 'Chưa nhận bài hoặc đã thu hồi');
    return l.lesson;
  }
  if (choice === 'reply') {
    const l = s.sent;
    requireRule(l?.shared && l.beat, 'Chưa có lời đáp để xem');
    return { ...l.lesson, beat: l.beat };
  }
  requireRule(/^[0-3]$/.test(choice), 'Chọn bài luyện');
  return { v: 1, form: +choice, tip: 0, loan: 'base', key: 'npc' };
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
    (l.key === 'npc' ||
      (b?.accepted && b.lesson.key === l.key && b.lesson.form === l.form) ||
      (out?.shared && out.lesson.key === l.key && out.lesson.form === l.form))
  );
}
export function solveLesson(h: Hero, m: Mastery) {
  const s = school(h),
    l = m.lesson,
    i = l.form;
  requireRule(s && validLesson(h, l) && m.ticks > 0, 'Bài đã thu hồi');
  const old = s.best[i],
    beat = validBeat(i, m.beat) ? m.beat : undefined;
  if (!old || m.ticks < old) s.best[i] = m.ticks;
  // A record from before the timing was kept gets one from the next attempt, without having to be beaten.
  if (beat && (!s.beats?.[i] || !old || m.ticks < old)) (s.beats ??= [null, null, null, null])[i] = beat;
  if (!s.inscriptions.includes(i)) s.inscriptions.push(i);
  const letter = s.received;
  if (letter?.lesson.key === l.key) {
    if (beat && (!letter.beat || m.ticks < letter.solved!)) letter.beat = beat;
    letter.solved = Math.min(letter.solved ?? Infinity, m.ticks);
  }
  return forms[i] + ' · ' + (m.ticks / 60).toFixed(1) + ' giây' + (!old ? ' · Đã khắc vào sổ' : '');
}
