import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import { requireRule } from '../../src/world/rules';
import { bare, brings, joined, numbered, say, textOf } from '../../src/world/say';
import { feeQuestions, refundReasons, type Adjustment, type Correction } from '../../src/world/market';
import type { Hall } from './hall';
import { claimParcel, reviewParcel, verifyCorrection } from './parcels';
const hour = 3600000;
export const index = (v: string, choices: string[]) => /^\d$/.test(v) && +v < choices.length;
type Proposal = { by: string; at: number; code: string };
/** One proposal waits for a day, unless whoever made it no longer works for support. */
export const waits = (p: Proposal | undefined, now: number, staff: Set<string>) =>
  !!p && p.at + 24 * hour >= now && staff.has(p.by);
/** The second of two people from support, neither of whom gets anything from it, and the very proposal they saw. */
export function second<P extends Proposal>(
  tx: Hall,
  p: P | undefined,
  owner: string,
  code: string,
  staff: Set<string>,
) {
  requireRule(
    p && p.by !== tx.id && owner !== p.by && owner !== tx.id && p.code === code && waits(p, tx.now, staff),
    'Cần người thứ hai duyệt đúng đề nghị trong 24 giờ',
  );
  requireRule(!(process.env.WORLD_MARKET_PAUSE ?? '').split(',').includes('refund'), 'Tạm ngừng hoàn phí và bù hàng');
  return p;
}
export function reviewFee(tx: Hall, cmd: string, staff: Set<string>) {
  const { id, data, now } = tx;
  const [op, ref, answer] = cmd.split(':');
  if (op === 'missing') return claimParcel(tx, cmd.split(':'));
  if (data.cases.some((c) => c.id === ref && c.parcel)) return reviewParcel(tx, cmd.split(':'), staff);
  if (op === 'claim') {
    const h = tx.get(id),
      w = h.journey?.wallet,
      s = tx.friends(id);
    const record = w?.history.find((r) => r.charge?.id === ref),
      charge = record?.charge;
    requireRule(
      h.linked && record && charge && charge.owner === id && !record.review && index(answer, feeQuestions),
      'Chọn một biên nhận phí chưa yêu cầu kiểm tra',
    );
    s.reported = s.reported.filter((t) => t > now - hour);
    requireRule(s.reported.length < 5 && !data.cases.some((c) => c.review?.charge.id === ref), 'Tối đa năm phiếu mỗi giờ');
    const ticket = randomUUID();
    record.review = 'open';
    s.reported.push(now);
    data.cases.push({
      id: ticket,
      from: id,
      target: tx.peer(id),
      at: now,
      reason: 2,
      ref: charge.ref,
      review: { charge, question: +answer },
    });
    return say('dealings.caseSent', { ref: ticket.slice(0, 8) });
  }
  const ticket = data.cases.find((c) => c.id === ref),
    review = ticket?.review;
  requireRule(
    tx.staff && ticket && review && ticket.from !== id && ticket.from === review.charge.owner,
    'Cần người hỗ trợ độc lập đăng nhập lại',
  );
  const charge = review.charge,
    owner = charge.owner,
    proposal = review.proposal;
  const w = tx.get(owner).journey?.wallet;
  requireRule(w, 'Không có ví nhận');
  const record = w.history.find((r) => r.charge?.id === charge.id);
  if (op === 'offer') {
    requireRule(index(answer, refundReasons) && !waits(proposal, now, staff), 'Đã có đề nghị đang chờ');
    review.proposal = { by: id, at: now, reason: +answer, code: randomUUID().slice(0, 8) };
    return say('dealings.refundOffered', { coins: charge.amount });
  }
  const x = data.exchange;
  let note = say('dealings.feeStands');
  if (op === 'accept') {
    const { by, reason } = second(tx, proposal, owner, answer, staff);
    requireRule(
      x && Number.isSafeInteger(charge.amount) && charge.amount > 0 && x.fees - (x.refunds ?? 0) >= charge.amount,
      'Phí không khớp sổ',
    );
    tx.adjustment = { ...charge, caseId: ticket.id, proposedBy: by, approvedBy: id, reason };
    x.refunds = (x.refunds ?? 0) + charge.amount;
    w.coins += charge.amount;
    if (record) record.review = 'refunded';
    note = brings(say('dealings.feeRefunded', { coins: charge.amount, why: numbered('refund', reason) }), {
      coins: charge.amount,
    });
  } else {
    requireRule(op === 'reject', 'Không rõ phản hồi');
    if (record) record.review = 'closed';
  }
  const said = joined(bare(note), say('dealings.caseNo', { ref: ticket.id.slice(0, 8) }));
  w.history.unshift({ id: charge.ref, at: now, note: textOf(said), said });
  w.history.length = Math.min(24, w.history.length);
  data.cases = data.cases.filter((c) => c !== ticket);
  return note;
}
// Require an immutable original fee entry plus the owner's matching receipt, even if the short wallet view has rolled over.
export async function verifyAdjustment(db: Client, entry: Adjustment | Correction) {
  if ('good' in entry) return verifyCorrection(db, entry);
  const { id, owner, amount, ref } = entry;
  const { rowCount } = await db.query(
    `SELECT 1 FROM world_hall_log l WHERE l.changes->'charges' @> $1::jsonb AND EXISTS
 (SELECT 1 FROM world_receipt r WHERE r.character_id=$2 AND r.source='hall/'||coalesce(l.actor::text,'')||'/'||l.request)
 AND NOT EXISTS(SELECT 1 FROM world_hall_log x WHERE x.changes#>>'{adjustment,id}'=$3) LIMIT 1`,
    [JSON.stringify([{ id, owner, amount, ref }]), owner, id],
  );
  requireRule(rowCount === 1, 'Phí gốc không khớp hoặc đã được hoàn');
}
