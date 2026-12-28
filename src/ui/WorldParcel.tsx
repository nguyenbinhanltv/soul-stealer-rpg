import { useState, type ReactNode } from 'react';
import type { Report } from '../world/community';
import { goods, parcelQuestions, parcelReasons } from '../world/market';
import type { BooksView, Good, Line, Wallet } from '../world/market';
import { xpText as number } from '../world/progression';
import { stock } from '../world/workshop';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';

const answers = { open: 'Hàng · Chờ đối chiếu', closed: 'Hàng · Đã đối chiếu', repaid: 'Hàng · Đã bù' };
const list = (lines: Line[]) => lines.map((l) => l.n + ' ' + stock[l.good]).join(' · ');

interface QuestionProps {
  entry: Wallet['history'][number];
  /** No case for it waits at support. */
  lost?: boolean;
  asked: boolean;
  busy?: boolean;
  ask(on: boolean): void;
  send(cmd: string): void;
}
/** Under a receipt that brought goods: asks support to compare them with the book of the market, once. */
export function ParcelQuestion({ entry, lost = false, asked, busy = false, ask, send }: QuestionProps) {
  const { id, parcel } = entry;
  if (!parcel) return null;
  if (parcel.review && !(lost && parcel.review === 'open')) return <p>{answers[parcel.review]}</p>;
  if (!asked) return <Button onClick={() => ask(true)}>Kiểm tra hàng · {id.slice(0, 6)}</Button>;
  return (
    <>
      <p>Sổ chợ ghi đã giao {list(parcel.lines)}. Chọn điều chưa đúng để gửi yêu cầu, mỗi lần giao một phiếu.</p>
      {parcelQuestions.map((text, n) => (
        <Button key={text} disabled={busy} onClick={() => send('review:missing:' + id + ':' + n)}>
          {text}
        </Button>
      ))}
      <Button onClick={() => ask(false)}>Quay lại</Button>
    </>
  );
}

interface CaseProps {
  ticket: Report;
  me: string;
  now: number;
  /** A button that asks before it sends. */
  ask(label: string, cmd: string, cost?: string): ReactNode;
}
/** One question about goods, for support. One proposes how much to make up for, another one agrees. */
export function ParcelCase({ ticket: { id, target, parcel }, me, now, ask }: CaseProps) {
  const { lines, repaid = [], proposal: p } = parcel!,
    left = lines.filter((l) => !repaid.includes(l.good)),
    [chosen, pick] = useState(left[0].good),
    good = left.some((l) => l.good === chosen) ? chosen : left[0].good,
    [amount, set] = useState(1);
  const most = lines.reduce((n, l) => n + (l.good === good ? l.n : 0), 0),
    n = Math.min(amount, most),
    chest = 'Vào rương của ' + target.name + ', mỗi loại một lần cho lần giao này.';
  const waits = p && p.at + 86400000 >= now;
  return (
    <>
      <p>
        Giao dịch {parcel!.ref.slice(0, 8)} · {new Date(parcel!.at).toLocaleString('vi-VN')} · Đã giao{' '}
        {list(lines)} · {parcelQuestions[parcel!.question]}
        {repaid.length > 0 && ' · Đã bù ' + repaid.map((g) => stock[g]).join(', ')}
      </p>
      {target.id === me ? (
        <p className="world-unmet">Cần người khác xử lý phiếu này.</p>
      ) : (
        <>
          {waits ? (
            <>
              <p>
                Đề nghị bù {p.n} {stock[p.good]} · {parcelReasons[p.reason]}
              </p>
              {p.by === me ? (
                <p>Chờ người duyệt thứ hai</p>
              ) : (
                ask('Duyệt bù ' + p.n + ' ' + stock[p.good], 'review:accept:' + id + ':' + p.code, chest)
              )}
            </>
          ) : (
            <>
              <p>Đối chiếu sổ chợ và lần đối soát trước khi đề nghị bù.</p>
              {left.length > 1 && (
                <Choice
                  label="Hàng cần bù"
                  className="choice--words"
                  options={goods
                    .filter((g) => left.some((l) => l.good === g))
                    .map((g) => ({ value: g, name: stock[g], content: stock[g] }))}
                  value={good}
                  onChange={(g) => pick(g as Good)}
                />
              )}
              <div className="world-row" role="group" aria-label="Số lượng bù">
                <Button disabled={n <= 1} onClick={() => set(n - 1)}>
                  Bớt
                </Button>
                <span className="settings__label">
                  {n}/{most} {stock[good]}
                </span>
                <Button disabled={n >= most} onClick={() => set(n + 1)}>
                  Thêm
                </Button>
              </div>
              {parcelReasons.map((reason, i) => (
                <div key={reason}>
                  {ask(
                    'Đề nghị · ' + reason,
                    'review:offer:' + id + ':' + i + ':' + good + ':' + n,
                    'Đề nghị bù ' + n + ' ' + stock[good] + '. Cần người thứ hai duyệt trong 24 giờ.',
                  )}
                </div>
              ))}
            </>
          )}
          {ask(
            (repaid.length ? 'Phần còn lại' : 'Hàng') + ' đã giao đủ',
            'review:reject:' + id,
            'Phiếu đóng lại, không hỏi lại được cho lần giao này.',
          )}
        </>
      )}
    </>
  );
}

const signed = (n: number) => (n > 0 ? '+' : '−') + number(Math.abs(n));
/** The last daily look at the books, for support. */
export function BooksReport({ books: r }: { books: BooksView }) {
  const at = 'Đối soát ' + new Date(r.at).toLocaleString('vi-VN') + ' · ';
  if (r.ok) return <p>{at}Khớp</p>;
  const off = [
    r.difference && 'Đồng ' + signed(r.difference),
    r.ash.difference && 'Tro ' + signed(r.ash.difference),
    ...goods.map((g) => r.goods[g].difference && stock[g] + ' ' + signed(r.goods[g].difference)),
    r.wrongReceipts && r.wrongReceipts + ' biên nhận ghi sai',
    r.unexplainedStock && r.unexplainedStock + ' rương khác biên nhận cuối',
    r.unexplainedAsh && r.unexplainedAsh + ' túi tro khác biên nhận cuối',
    r.other && r.other + ' lỗi khác',
  ].filter(Boolean);
  return (
    <>
      <p className="world-unmet">
        {at}Lệch · {off.join(' · ')}
      </p>
      <p>Báo người vận hành số đối soát {r.id}. Chưa duyệt bù khi chưa rõ nguyên nhân.</p>
    </>
  );
}
