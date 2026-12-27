import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import { requireRule } from '../../src/world/rules';
import { feeQuestions, refundReasons, type Adjustment } from '../../src/world/market';
import type { Hall } from './hall';
const hour = 3600000;
const index = (v: string, choices: string[]) => /^\d$/.test(v) && +v < choices.length;
export function reviewFee(tx: Hall, cmd: string, staff: Set<string>) {
  const { id, data, now } = tx;
  const [op, ref, answer] = cmd.split(':');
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
    return 'Đã gửi phiếu ' + ticket.slice(0, 8);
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
    requireRule(
      index(answer, refundReasons) && (!proposal || proposal.at + 24 * hour < now || !staff.has(proposal.by)),
      'Đã có đề nghị đang chờ',
    );
    review.proposal = { by: id, at: now, reason: +answer, code: randomUUID().slice(0, 8) };
    return 'Đề nghị hoàn ' + charge.amount + ' đồng · Chờ người thứ hai';
  }
  const x = data.exchange;
  let note = 'Đã đối chiếu · Giữ nguyên phí';
  if (op === 'accept') {
    requireRule(
      x &&
        proposal &&
        proposal.by !== id &&
        owner !== proposal.by &&
        proposal.code === answer &&
        proposal.at + 24 * hour >= now &&
        staff.has(proposal.by),
      'Cần người thứ hai duyệt đúng đề nghị trong 24 giờ',
    );
    requireRule(!(process.env.WORLD_MARKET_PAUSE ?? '').split(',').includes('refund'), 'Tạm ngừng hoàn phí');
    requireRule(
      Number.isSafeInteger(charge.amount) && charge.amount > 0 && x.fees - (x.refunds ?? 0) >= charge.amount,
      'Phí không khớp sổ',
    );
    tx.adjustment = { ...charge, caseId: ticket.id, proposedBy: proposal.by, approvedBy: id, reason: proposal.reason };
    x.refunds = (x.refunds ?? 0) + charge.amount;
    w.coins += charge.amount;
    if (record) record.review = 'refunded';
    note = 'Hoàn phí · +' + charge.amount + ' đồng · ' + refundReasons[proposal.reason];
  } else {
    requireRule(op === 'reject', 'Không rõ phản hồi');
    if (record) record.review = 'closed';
  }
  w.history.unshift({ id: charge.ref, at: now, note: note + ' · Phiếu ' + ticket.id.slice(0, 8) });
  w.history.length = Math.min(24, w.history.length);
  data.cases = data.cases.filter((c) => c !== ticket);
  return note;
}
// Require an immutable original fee entry plus the owner's matching receipt, even if the short wallet view has rolled over.
export async function verifyAdjustment(db: Client, entry: Adjustment) {
  const { id, owner, amount, ref } = entry;
  const { rowCount } = await db.query(
    `SELECT 1 FROM world_hall_log l WHERE l.changes->'charges' @> $1::jsonb AND EXISTS
 (SELECT 1 FROM world_receipt r WHERE r.character_id=$2 AND r.source='hall/'||coalesce(l.actor::text,'')||'/'||l.request)
 AND NOT EXISTS(SELECT 1 FROM world_hall_log x WHERE x.changes#>>'{adjustment,id}'=$3) LIMIT 1`,
    [JSON.stringify([{ id, owner, amount, ref }]), owner, id],
  );
  requireRule(rowCount === 1, 'Phí gốc không khớp hoặc đã được hoàn');
}
