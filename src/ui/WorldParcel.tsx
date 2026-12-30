import { useState, type ReactNode } from 'react';
import type { Report } from '../world/community';
import { goods, parcelQuestions, parcelReasons } from '../world/market';
import type { BooksView, Good, Line, Wallet } from '../world/market';
import { say, thing } from '../world/say';
import type { PlainKey } from '../i18n';
import { useT } from '../i18n/useT';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { dayAndHour, number, useWords } from './words';

const answers = {
  open: 'trade.goodsOpen',
  closed: 'trade.goodsClosed',
  repaid: 'trade.goodsRepaid',
} as const satisfies Record<string, PlainKey>;
const list = (lines: Line[]) => lines.map((l) => say(`wares.${l.good}`, { n: l.n }));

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
  const { id, parcel } = entry,
    t = useT('world'),
    v = useWords(undefined);
  if (!parcel) return null;
  if (parcel.review && !(lost && parcel.review === 'open')) return <p>{t(answers[parcel.review])}</p>;
  if (!asked)
    return (
      <Button onClick={() => ask(true)}>
        {t('trade.checkGoods')} · {id.slice(0, 6)}
      </Button>
    );
  return (
    <>
      <p>{t('trade.askGoods', { goods: v(list(parcel.lines)) })}</p>
      {parcelQuestions.map((text, n) => (
        <Button key={text} disabled={busy} onClick={() => send('review:missing:' + id + ':' + n)}>
          {t(text)}
        </Button>
      ))}
      <Button onClick={() => ask(false)}>{t('common.back')}</Button>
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
  const t = useT('world'),
    v = useWords(undefined);
  const { lines, repaid = [], proposal: p } = parcel!,
    left = lines.filter((l) => !repaid.includes(l.good)),
    [chosen, pick] = useState(left[0].good),
    good = left.some((l) => l.good === chosen) ? chosen : left[0].good,
    [amount, set] = useState(1);
  const most = lines.reduce((n, l) => n + (l.good === good ? l.n : 0), 0),
    n = Math.min(amount, most),
    goodsOf = (l: Line) => v(list([l])),
    chest = t('trade.intoChest', { name: target.name });
  const waits = p && p.at + 86400000 >= now;
  return (
    <>
      <p>
        {t('trade.delivery', { ref: parcel!.ref.slice(0, 8), date: dayAndHour(parcel!.at), goods: v(list(lines)) })} ·{' '}
        {t(parcelQuestions[parcel!.question])}
        {repaid.length > 0 && ' · ' + t('trade.madeGood', { goods: repaid.map((g) => v(thing(g))).join(', ') })}
      </p>
      {target.id === me ? (
        <p className="world-unmet">{t('trade.otherHand')}</p>
      ) : (
        <>
          {waits ? (
            <>
              <p>
                {t('trade.offerWas', { goods: goodsOf(p) })} · {t(parcelReasons[p.reason])}
              </p>
              {p.by === me ? (
                <p>{t('trade.second')}</p>
              ) : (
                ask(t('trade.agree', { goods: goodsOf(p) }), 'review:accept:' + id + ':' + p.code, chest)
              )}
            </>
          ) : (
            <>
              <p>{t('trade.lookFirst')}</p>
              {left.length > 1 && (
                <Choice
                  label={t('trade.which')}
                  className="choice--words"
                  options={goods
                    .filter((g) => left.some((l) => l.good === g))
                    .map((g) => ({ value: g, name: v(thing(g)), content: v(thing(g)) }))}
                  value={good}
                  onChange={(g) => pick(g as Good)}
                />
              )}
              <div className="world-row" role="group" aria-label={t('trade.howMany')}>
                <Button disabled={n <= 1} onClick={() => set(n - 1)}>
                  {t('trade.fewer')}
                </Button>
                <span className="settings__label">
                  {n}/{most} {v(thing(good))}
                </span>
                <Button disabled={n >= most} onClick={() => set(n + 1)}>
                  {t('trade.more')}
                </Button>
              </div>
              {parcelReasons.map((reason, i) => (
                <div key={reason}>
                  {ask(
                    t('trade.propose', { why: t(reason) }),
                    'review:offer:' + id + ':' + i + ':' + good + ':' + n,
                    t('trade.proposeRule', { goods: goodsOf({ n, good }) }),
                  )}
                </div>
              ))}
            </>
          )}
          {ask(
            repaid.length ? t('trade.restRight') : t('trade.allRight'),
            'review:reject:' + id,
            t('trade.closes'),
          )}
        </>
      )}
    </>
  );
}

const signed = (n: number) => (n > 0 ? '+' : '−') + number(Math.abs(n));
/** The last daily look at the books, for support. */
export function BooksReport({ books: r }: { books: BooksView }) {
  const t = useT('world'),
    v = useWords(undefined);
  const date = dayAndHour(r.at);
  if (r.ok) return <p>{t('trade.booksRight', { date })}</p>;
  const off = [
    r.difference && t('trade.offCoins', { coins: signed(r.difference) }),
    r.ash.difference && t('glossary.ash') + ' ' + signed(r.ash.difference),
    ...goods.map((g) => r.goods[g].difference && v(thing(g)) + ' ' + signed(r.goods[g].difference)),
    r.wrongReceipts && t('trade.offReceipts', { n: r.wrongReceipts }),
    r.unexplainedStock && t('trade.offChests', { n: r.unexplainedStock }),
    r.unexplainedAsh && t('trade.offAsh', { n: r.unexplainedAsh }),
    r.other && t('trade.offOther', { n: r.other }),
  ].filter(Boolean);
  return (
    <>
      <p className="world-unmet">
        {t('trade.booksWrong', { date })} · {off.join(' · ')}
      </p>
      <p>{t('trade.booksRule', { id: String(r.id) })}</p>
    </>
  );
}
