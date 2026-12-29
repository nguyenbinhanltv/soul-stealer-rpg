import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import { requireRule } from '../../src/world/rules';
import { parcelQuestions, parcelReasons, type Correction, type Line } from '../../src/world/market';
import { boundReason } from '../../src/world/relics';
import { bare, brings, joined, numbered, say, textOf, thing } from '../../src/world/say';
import { add } from '../../src/world/workshop';
import { delivered } from './books';
import type { Hall } from './hall';
import { index, second, waits } from './reviews';

/** The deliveries whose question by this fighter still waits. */
export const asked = ({ id, data }: Hall) => data.cases.flatMap((c) => (c.parcel?.owner === id ? [c.parcel.ref] : []));
/** Goods that the market brought and the chest does not have. The rules are those of a fee: a question of the owner, a
 * proposal, and a second person from support. */
export function claimParcel(tx: Hall, [, ref, question]: string[]) {
  const { id, data, now } = tx,
    h = tx.get(id),
    s = tx.friends(id),
    record = h.journey?.wallet?.history.find((r) => r.id === ref && r.parcel);
  // The release before takes the case for a report and closes it without a word to the receipt.
  const { review } = record?.parcel ?? {},
    fresh = !review || review === 'open';
  requireRule(
    h.linked && record?.parcel && fresh && !asked(tx).includes(ref) && index(question, parcelQuestions),
    'Chọn một lần nhận hàng chưa yêu cầu kiểm tra',
  );
  s.reported = s.reported.filter((t) => t > now - 3600000);
  requireRule(s.reported.length < 5, 'Tối đa năm phiếu mỗi giờ');
  const ticket = randomUUID();
  record.parcel.review = 'open';
  s.reported.push(now);
  data.cases.push({
    ...{ id: ticket, from: id, target: tx.peer(id), at: now, reason: 2, ref },
    parcel: { owner: id, ref, at: record.at, lines: record.parcel.lines, question: +question },
  });
  return say('dealings.caseSent', { ref: ticket.slice(0, 8) });
}
export function reviewParcel(tx: Hall, [op, ref, answer, good, n]: string[], staff: Set<string>) {
  const { id, data, now } = tx,
    ticket = data.cases.find((c) => c.id === ref),
    parcel = ticket?.parcel;
  requireRule(
    tx.staff && ticket && parcel && ticket.from !== id && ticket.from === parcel.owner,
    'Cần người hỗ trợ độc lập đăng nhập lại',
  );
  const { owner, repaid = [] } = parcel,
    { bench, wallet: w } = tx.get(owner).journey ?? {};
  requireRule(bench && w, 'Không có rương nhận');
  if (op === 'offer') {
    const bound = boundReason(tx.get(owner), good ?? '');
    requireRule(!bound, bound);
    const most = parcel.lines.reduce((sum, l) => sum + (l.good === good && !repaid.includes(l.good) ? l.n : 0), 0);
    requireRule(!waits(parcel.proposal, now, staff), 'Đã có đề nghị đang chờ');
    requireRule(
      index(answer, parcelReasons) && /^[1-9]\d?$/.test(n ?? '') && +n <= most,
      'Bù nhiều nhất bằng số đã giao trong phiếu',
    );
    const line = { good, n: +n } as Line;
    parcel.proposal = { ...line, by: id, at: now, reason: +answer, code: randomUUID().slice(0, 8) };
    return say('dealings.goodsOffered', { n: line.n, good: thing(line.good) });
  }
  const record = w.history.find((r) => r.id === parcel.ref && r.parcel)?.parcel;
  let note = say(repaid.length ? 'dealings.restStands' : 'dealings.goodsStand'),
    open = false;
  if (op === 'accept') {
    const { by, reason, good, n } = second(tx, parcel.proposal, owner, answer, staff);
    tx.adjustment = {
      ...{ id: [owner, parcel.ref, good].join('/'), owner, ref: parcel.ref, at: parcel.at, good, n },
      ...{ caseId: ticket.id, proposedBy: by, approvedBy: id, reason },
    };
    add(bench, good, n, false);
    // They come from nowhere, and the sum of all chests may grow by exactly this.
    tx.consumed[good] = (tx.consumed[good] ?? 0) - n;
    // The case stays for the other kinds of the same delivery, each with a proposal of its own.
    parcel.repaid = [...repaid, good];
    delete parcel.proposal;
    open = parcel.lines.some((l) => !parcel.repaid!.includes(l.good));
    if (record && !open) record.review = 'repaid';
    note = brings(say('dealings.goodsReplaced', { n, good: thing(good), why: numbered('parcel', reason) }), { [good]: n });
  } else {
    requireRule(op === 'reject', 'Không rõ phản hồi');
    if (record) record.review = repaid.length ? 'repaid' : 'closed';
  }
  const said = joined(bare(note), say('dealings.caseNo', { ref: ticket.id.slice(0, 8) }));
  w.history.unshift({ id: parcel.ref, at: now, note: textOf(said), said });
  w.history.length = Math.min(24, w.history.length);
  if (!open) data.cases = data.cases.filter((c) => c !== ticket);
  return note;
}
/** The case only repeats what the wallet of the owner showed. The ledger has to know the same delivery, and nobody may
 * have made this kind of it good before: the index world_one_refund holds that as well. */
export async function verifyCorrection(db: Client, entry: Correction) {
  const {
    rows: [row],
  } = await db.query(
    `SELECT ${delivered('$1::jsonb')} AS n,
      EXISTS(SELECT 1 FROM world_hall_log WHERE changes?'adjustment'
       AND changes#>>'{adjustment,id}'=$1::jsonb->>'id') AS done`,
    [JSON.stringify(entry)],
  );
  requireRule(row.n >= entry.n && !row.done, 'Lần giao gốc không khớp hoặc đã được bù');
}
