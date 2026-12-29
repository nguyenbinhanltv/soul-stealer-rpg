import { randomUUID } from 'node:crypto';
import { blocked, contact, social } from '../../src/world/community';
import { canTeach, orderOf, school, type Lesson } from '../../src/world/teaching';
import { requireRule } from '../../src/world/rules';
import { numbered, say } from '../../src/world/say';
import type { Hall } from './hall';

/** Ends what two people share. A teacher who only takes a lesson back keeps the answer that was given to it. */
export function retract(tx: Hall, id: string, who: string, kept = false) {
  const a = tx.get(id).journey?.school,
    b = tx.get(who).journey?.school;
  if (a?.sent?.peer.id === who) delete a.sent;
  if (a?.received?.peer.id === who) delete a.received;
  if (b?.sent?.peer.id === id) delete b.sent;
  if (b?.received?.peer.id === id) delete b.received;
  for (const v of Object.values(b?.own ?? {})) if (v?.answer?.peer.id === id) delete v.answer;
  if (!kept) for (const v of Object.values(a?.own ?? {})) if (v?.answer?.peer.id === who) delete v.answer;
}
export function teach(tx: Hall, cmd: string) {
  const [op, who, form, tip] = cmd.split(':'),
    id = tx.id;
  requireRule(who && who !== id, 'Không thể tự gửi bài');
  const h = tx.get(id),
    target = tx.get(who);
  if (op === 'remove') {
    const s = h.journey?.school;
    requireRule(s?.sent?.peer.id === who || s?.received?.peer.id === who, 'Không còn chia sẻ');
    retract(tx, id, who, true);
    return say('dealings.lessonStopped');
  }
  const a = school(h),
    b = school(target);
  // Closing invitations stops new letters. It does not strand somebody who already holds one.
  const open =
    op === 'invite'
      ? tx.canContact(who)
      : !blocked(h, id, target, who) && [h, target].every((p) => (social(p)?.restricted ?? 0) <= tx.now);
  requireRule(h.linked && target.linked && a && b && open, 'Không thể truyền bài');
  if (op === 'invite') {
    requireRule(
      tx.near(who) && tx.here(id) && tx.here(who) && !a.sent && !b.received && a.received?.peer.id !== who,
      'Cả hai cần có mặt tại bến và còn chỗ trống',
    );
    // One digit for a form of thầy Giang, three for the own order of all of them.
    const order = orderOf(form ?? ''),
      k = order ? 3 : +form;
    requireRule(
      (order || /^[0-3]$/.test(form)) && /^[01]$/.test(tip) && canTeach(h, k, order && form),
      'Cần tự giải bài trước khi truyền',
    );
    contact(h, tx.now);
    const lesson: Lesson = { v: 1, form: k, tip: +tip, loan: 'base', key: randomUUID() },
      beat = order ? a.own![form]!.beat : a.beats?.[k];
    if (order) lesson.order = order;
    if (beat) lesson.beat = beat;
    a.sent = { peer: tx.peer(who), lesson, accepted: false };
    b.received = { peer: tx.peer(id), lesson: structuredClone(lesson), accepted: false };
    return order ? say('dealings.lessonSentOwn') : say('dealings.lessonSent', { form: numbered('form', k) });
  }
  const letter = a.received,
    out = b.sent;
  requireRule(letter?.peer.id === who && out?.peer.id === id && letter.lesson.key === out.lesson.key, 'Bài đã thu hồi');
  if (op === 'accept') {
    requireRule(!letter.accepted, 'Đã nhận bài');
    letter.accepted = out.accepted = true;
    return say('dealings.lessonTaken');
  }
  requireRule(op === 'reply' && letter.solved && !letter.shared, 'Cần giải xong bài trước khi gửi lời đáp');
  letter.shared = out.shared = true;
  out.solved = letter.solved;
  if (letter.beat) out.beat = letter.beat;
  const own = b.own?.[out.lesson.order?.join('') ?? ''];
  if (own) own.answer = { peer: tx.peer(id), ticks: letter.solved, ...(letter.beat && { beat: letter.beat }) };
  if (!b.replies.includes(letter.lesson.form)) b.replies.push(letter.lesson.form);
  return say('dealings.answerSent', { who: { id: who, name: letter.peer.name } });
}
