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
export type Lesson = { v: 1; form: number; tip: number; loan: 'base'; key: string };
export type Letter = { peer: Peer; lesson: Lesson; accepted: boolean; solved?: number; shared?: boolean };
export type School = {
  best: (number | null)[];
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
  left: number;
  response: boolean;
  progress: number;
};
export type Mastery = { id: string; lesson: Lesson; attempt: string; ticks: number };
export function lessonFor(h: Hero, choice: string): Lesson {
  const s = school(h);
  requireRule(s, 'Tạm dừng truyền dạy');
  if (choice === 'letter') {
    const l = s.received;
    requireRule(l?.accepted && l.lesson.v === 1 && l.lesson.loan === 'base', 'Chưa nhận bài hoặc đã thu hồi');
    return l.lesson;
  }
  requireRule(/^[0-3]$/.test(choice), 'Chọn bài luyện');
  return { v: 1, form: +choice, tip: 0, loan: 'base', key: 'npc' };
}
export function validLesson(h: Hero, l: Lesson) {
  const s = school(h),
    b = s?.received;
  return !!(
    s &&
    l.v === 1 &&
    l.loan === 'base' &&
    Number.isInteger(l.form) &&
    l.form >= 0 &&
    l.form < 4 &&
    (l.key === 'npc' || (b?.accepted && b.lesson.key === l.key && b.lesson.form === l.form))
  );
}
export function solveLesson(h: Hero, m: Mastery) {
  const s = school(h),
    l = m.lesson,
    i = l.form;
  requireRule(s && validLesson(h, l) && m.ticks > 0, 'Bài đã thu hồi');
  const old = s.best[i];
  if (!old || m.ticks < old) s.best[i] = m.ticks;
  if (!s.inscriptions.includes(i)) s.inscriptions.push(i);
  if (l.key !== 'npc') s.received!.solved = Math.min(s.received!.solved ?? Infinity, m.ticks);
  return forms[i] + ' · ' + (m.ticks / 60).toFixed(1) + ' giây' + (!old ? ' · Đã khắc vào sổ' : '');
}
