import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  fee,
  feeQuestions,
  finery,
  wornFinery,
  goods,
  minimum,
  marketLock,
  remaining,
  stands,
  weekly,
  type Good,
  type Offer,
  type SaleView,
} from '../world/market';
import { firstLook, parseLook, saleRead, type Shelf } from '../world/pages';
import { numbered, say, thing, type Saying } from '../world/say';
import { lot } from '../world/workshop';
import type { PlainKey, Say } from '../i18n';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm, useAsk } from './parts/Confirm';
import { atDock, ToDock } from './parts/Dock';
import { Opening } from './parts/Opening';
import { recall, remember } from './remember';
import { Pager } from './WorldCommunity';
import { ParcelQuestion } from './WorldParcel';
import { pressing } from './pending';
import type { AdventureProps } from './WorldAdventure';
import { day, hour, kept, number, useLines, useWords } from './words';

const coins = (n: number) => say('trade.coins', { n });
const wares = (l: { n: number; good: Good }) => say(`wares.${l.good}`, { n: l.n });
const summary = (o: Offer): Saying[] =>
  o.lines.length || o.coins ? [...o.lines.map(wares), ...(o.coins ? [coins(o.coins)] : [])] : [say('trade.nothing')];
/** What is typed for a lot belongs to that lot alone. Without it, or once the lot has gone past it, the field offers
 * the next possible price. */
type Typed = Record<string, { text: string; revision: number }>;
/** The server reads no number that begins with a zero. */
export const digits = (text: string) => text.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '');
export function bidFor(typed: Typed, l: Pick<SaleView, 'id' | 'revision'>, min: number) {
  const mine = typed[l.id];
  return mine && (mine.revision === l.revision || +mine.text >= min) ? mine.text : String(min);
}
const sorts = {
  unit: 'trade.byUnit',
  price: 'trade.byPrice',
  time: 'trade.byTime',
  count: 'bench.quantity',
} as const satisfies Record<string, PlainKey>;
const tabs = {
  orders: 'trade.orders',
  buy: 'trade.buy',
  sell: 'trade.sell',
  trade: 'field.handOver',
  purse: 'trade.purse',
} as const satisfies Record<string, PlainKey>;
type Tab = keyof typeof tabs;
const formats = { buy: 'trade.fixed', bid: 'trade.auction' } as const satisfies Record<string, PlainKey>;
const looks = [
  'trade.look0',
  'trade.look1',
  'trade.look2',
  'trade.look3',
] as const satisfies readonly PlainKey[];
const reviews = {
  open: 'trade.reviewOpen',
  closed: 'trade.reviewClosed',
  refunded: 'trade.reviewPaid',
} as const satisfies Record<string, PlainKey>;
/** A list of words to choose from. */
const choices = (names: Record<string, PlainKey>, t: Say) =>
  Object.entries(names).map(([value, name]) => ({ value, name: t(name), content: t(name) }));
/** The shelf somebody looked at last, on this device. */
export const lastShelf = () => {
  const kept = recall('shelf');
  return kept && parseLook(firstLook, 'sales:' + kept + ':0') ? 'read:sales:' + kept + ':0' : 'read';
};
export function WorldMarket(props: AdventureProps) {
  const { hero: h, frame, self, hall: v, send, track, open, busy, sending, tab: first } = props;
  const w = h.journey!.wallet!,
    b = h.journey!.bench;
  const request = (cmd: string) => send('hall:' + cmd),
    latest = useRef(request);
  latest.current = request;
  useEffect(() => latest.current(lastShelf()), []);
  const asked = useRef<Shelf>(undefined);
  const act = (cmd: string) => {
    sent();
    request('market:' + cmd);
  };
  const own = pressing(send, sending, 'hall:market:');
  const market = v?.market,
    d = w.deal ? market?.mine : undefined,
    // An invitation is not in the wallet, so that nobody is held up by one they have not answered.
    offer = !w.deal && market?.mine?.members[1].id === self.id && !market.mine.accepted ? market.mine : undefined;
  const [tab, set] = useState(w.deal ? 'trade' : ((first as Tab | undefined) ?? 'orders')),
    [good, choose] = useState<Good>('ore'),
    [quantity, qty] = useState('1'),
    [price, amount] = useState('10'),
    [gift, pay] = useState('10'),
    [bids, raise] = useState<Typed>({}),
    [format, mode] = useState('buy');
  const words = useWords(h),
    t = useLines(h);
  const money = (n: number) => t('trade.coins', { n });
  const live = atDock(frame, self);
  // Leaving the dock or a changed lot ends what the first tap agreed to, as a fight does.
  const [confirm, setConfirm, sent] = useAsk(frame, (id) => [live, !!market && stands(id, market)], busy);
  useEffect(() => {
    if (!w.deal && !offer) {
      if (market?.mine) latest.current('read');
      return;
    }
    if (w.deal) set('trade');
    latest.current('read');
    const timer = window.setInterval(() => latest.current('read'), 2000);
    return () => window.clearInterval(timer);
  }, [w.deal, offer?.id]);
  useEffect(() => {
    if (v?.look.good === asked.current?.good && v?.look.order === asked.current?.order) asked.current = undefined;
  }, [v]);
  const field = (label: string, value: string, set: (s: string) => void, max = 7) => (
    <label className="settings__label world-row">
      <span>{label}</span>
      <input
        className="world-field"
        style={{ maxWidth: 130 }}
        inputMode="numeric"
        aria-label={label}
        maxLength={max}
        value={value}
        onChange={(e) => {
          set(digits(e.target.value));
          setConfirm('');
        }}
        onKeyDown={(e) => e.stopPropagation()}
      />
    </label>
  );
  const names = goods.map((value) => ({ name: words(thing(value)), value, content: words(thing(value)) }));
  const pick = (
    <>
      <details className="world-options">
        <summary>
          {words(thing(good))} · {t('trade.free', { amount: String(b ? lot(b, good).free : 0) })} ·{' '}
          {t('bench.bound', { amount: String(b ? lot(b, good).bound : 0) })}
        </summary>
        <Choice<Good>
          label={t('glossary.materials')}
          className="choice--words"
          options={names}
          value={good}
          onChange={(id) => {
            choose(id);
            setConfirm('');
          }}
        />
      </details>
      {field(t('bench.quantity'), quantity, qty, 2)}
    </>
  );
  /** `cost` is what is paid or given up for it. */
  const agree = (id: string, label: string, cost: string) =>
    confirm === id ? (
      <Confirm label={t('relics.confirm') + ' · ' + label} busy={busy} onConfirm={() => act(id)} onCancel={() => setConfirm('')}>
        <p>{cost}</p>
      </Confirm>
    ) : (
      <Button onClick={() => setConfirm(id)}>{label}</Button>
    );
  const spend = (n: number) => t('trade.spend', { price: money(n), left: money(w.coins - n) });
  /** A price that is out of reach says by how much, in the place of its button. */
  const afford = (n: number, button: ReactNode) =>
    n > w.coins ? <p className="world-unmet">{t('trade.short', { coins: money(n - w.coins) })}</p> : button;
  const mine = d?.members[0].id === self.id ? 0 : 1;
  if (!v || !market) return <Opening what={t('trade.book')} ask={() => request('read')} />;
  const reason =
    marketLock(h, v.linkedAt, v.at) ||
    (frame.dead ? say('refusals.riseFirst') : frame.combat ? say('refusals.leaveFight') : undefined);
  const look = v.look;
  const view = (change: Partial<Shelf>, page = 0) => {
    const next = saleRead(look, asked.current, change, page);
    asked.current = next.asked;
    remember('shelf', next.asked.good + ':' + next.asked.order);
    setConfirm('');
    request(next.cmd);
  };
  const sale = +price;
  const lotRow = (l: SaleView) => {
    const own = l.seller.id === self.id,
      min = l.bid ? minimum(l) : l.price,
      bid = bidFor(bids, l, min),
      goods = words(wares(l)) + ' · ';
    return (
      <div key={l.id} className="world-recipe">
        <p>
          {words(wares(l))} · {money(l.price)} · {t('trade.each', { price: number(l.price / l.n, 2) })}
        </p>
        <p>
          {own ? t('trade.yours') : l.seller.name} · {t(formats[l.format])} ·{' '}
          {t('field.timeLeft', { time: words(remaining(l.expires - v.at)) })}
          {l.leading ? ' · ' + t('trade.leading') : own && l.bid ? ' · ' + t('trade.hasBid') : ''}
        </p>
        {own
          ? !l.bid && agree('cancel:' + l.id, t('trade.takeOff'), goods + t('trade.takeOffRule'))
          : !reason &&
            live &&
            (l.format === 'buy' ? (
              afford(
                l.price,
                agree(
                  'buy:' + l.id + ':' + l.revision,
                  t('trade.buyLot', { coins: money(l.price) }),
                  goods + spend(l.price),
                ),
              )
            ) : (
              <>
                {field(t('trade.from', { coins: number(min) }), bid, (text) =>
                  raise({ ...bids, [l.id]: { text, revision: l.revision } }),
                )}
                {+bid >= min &&
                  +bid <= 1000000 &&
                  afford(
                    +bid - (l.leading ? l.price : 0),
                    agree(
                      ['bid', l.id, l.revision, +bid].join(':'),
                      t('trade.bid', { coins: money(+bid) }),
                      goods + t('trade.bidRule', { coins: money(+bid) }),
                    ),
                  )}
              </>
            ))}
      </div>
    );
  };
  const trade = (op: string, extra = '') => act('trade:' + op + ':' + d!.id + ':' + d!.revision + extra);
  return (
    <>
      <p className="settings__label">
        {t('trade.purseLine', { coins: money(w.coins), done: weekly(w, v.at) })}
      </p>
      <Choice
        label={t('field.market')}
        className="choice--words"
        options={choices(tabs, t)}
        value={tab as string}
        onChange={(id) => {
          set(id as Tab);
          setConfirm('');
        }}
      />
      {reason && <p className="world-unmet">{words(reason)}</p>}
      {offer && (
        <>
          <p>
            {t('trade.invites', { name: offer.members[0].name, n: Math.max(0, Math.ceil((offer.expires - v.at) / 1000)) })}
          </p>
          <div className="world-row">
            <Button primary disabled={busy} onClick={() => act('trade:accept:' + offer.id + ':' + offer.revision)}>
              {t('trade.accept')}
            </Button>
            <Button {...own('trade:cancel:' + offer.id)}>{t('arena.decline')}</Button>
          </div>
        </>
      )}
      {!live && !frame.combat && !frame.dead && <ToDock what={'trade.atDock'} {...{ frame, track }} />}
      {tab === 'orders' && (
        <>
          <p>
            {t('trade.orderRule')}
          </p>
          {w.job ? (
            <>
              <p>
                {t('trade.orderDone', { goods: w.job.nodes.length, points: new Set(w.job.nodes).size })}
              </p>
              <div className="world-row">
                <Button onClick={() => open('professions')}>{t('trade.findPoints')}</Button>
                {w.job.nodes.length === 3 && (
                  <Button primary disabled={busy} onClick={() => act('deliver')}>
                    {t('trade.deliver')}
                  </Button>
                )}
                {agree('drop', t('trade.giveUp'), t('trade.giveUpRule'))}
              </div>
            </>
          ) : (
            !reason &&
            live && (
              <Button primary disabled={busy} onClick={() => act('order')}>
                {t('trade.takeOrder')}
              </Button>
            )
          )}
        </>
      )}
      {tab === 'sell' && (
        <>
          {pick}
          <Choice
            label={t('trade.format')}
            className="choice--words"
            options={choices(formats, t)}
            value={format}
            onChange={mode}
          />
          {field(format === 'buy' ? t('trade.lotPrice') : t('trade.openPrice'), price, amount)}
          <p>
            {t('trade.sellRule', { fee: money(fee(sale)), rest: money(sale - fee(sale)) })}
          </p>
          {!reason &&
            live &&
            sale >= 2 &&
            sale <= 1000000 &&
            +quantity > 0 &&
            afford(
              2,
              agree(
                ['sell', format, good, quantity, price].join(':'),
                t('trade.list', { goods: words(wares({ n: +quantity, good })), coins: money(sale) }),
                t('trade.listRule') + ' ' + spend(2),
              ),
            )}
        </>
      )}
      {tab === 'sell' && market.own.length > 0 && (
        <>
          <p className="settings__label">{t('trade.own', { n: market.own.length })}</p>
          {market.own.map(lotRow)}
        </>
      )}
      {tab === 'buy' && (
        <>
          <details className="world-options">
            <summary>
              {[
                look.good === 'all' ? t('run.all') : words(thing(look.good)),
                t(sorts[look.order]),
                t('trade.lots', { n: market.salePage.total }),
              ].join(' · ')}
            </summary>
            <Choice
              label={t('trade.filter')}
              className="choice--words"
              value={look.good as string}
              onChange={(good) => view({ good: good as Shelf['good'] })}
              options={[{ name: t('run.all'), value: 'all', content: t('run.all') }, ...names]}
            />
            <Choice
              label={t('trade.sort')}
              className="choice--words"
              value={look.order as string}
              onChange={(order) => view({ order: order as Shelf['order'] })}
              options={choices(sorts, t)}
            />
          </details>
          {market.led.length > 0 && <p className="settings__label">{t('trade.led')}</p>}
          {market.led.map(lotRow)}
          {!market.sales.length && (
            <>
              <p>{look.good === 'all' ? t('trade.noLots') : t('trade.noSuchLots')}</p>
              {look.good !== 'all' && <Button onClick={() => view({ good: 'all' })}>{t('trade.seeAll')}</Button>}
            </>
          )}
          {market.sales.map(lotRow)}
          <Pager at={market.salePage} go={(page) => view({}, page)} />
        </>
      )}
      {tab === 'trade' &&
        (d ? (
          <>
            <p className="settings__label">
              {d.members[1 - mine].name} · {t('trade.round', { round: String(d.revision) })} · {t('arena.seconds', { n: Math.max(0, Math.ceil((d.expires - v.at) / 1000)) })}
            </p>
            <p>
              {t('trade.youGive')} · {words(summary(d.gifts[mine]))}
            </p>
            <p>
              {t('trade.youGet')} · {words(summary(d.gifts[1 - mine]))}
            </p>
            {!d.accepted ? (
              <p>{t('trade.waitAnswer')}</p>
            ) : (
              <>
                <p>
                  {t('trade.dealFee', { coins: money(d.gifts[1 - mine].coins ? fee(d.gifts[1 - mine].coins) : d.gifts[mine].coins ? 0 : 1) })}
                </p>
                {d.locked.every(Boolean) ? (
                  d.approved[mine] ? (
                    <p>{t('trade.waitDeal')}</p>
                  ) : (
                    <Button primary disabled={busy} onClick={() => trade('finish')}>
                      {t('trade.finish')}
                    </Button>
                  )
                ) : (
                  <>
                    <div className="world-row">
                      {!d.locked[mine] && (
                        <Button primary disabled={busy} onClick={() => trade('lock')}>
                          {t('trade.lock')}
                        </Button>
                      )}
                      <Button onClick={() => trade('clear')}>{t('trade.clear')}</Button>
                    </div>
                    <p>{t('trade.dealRule')}</p>
                    {pick}
                    <Button disabled={busy} onClick={() => trade('add', ':' + good + ':' + quantity)}>
                      {t('trade.putGoods')}
                    </Button>
                    {field(t('trade.coinsGiven'), gift, pay)}
                    <Button disabled={busy} onClick={() => trade('pay', ':' + +gift)}>
                      {t('trade.putCoins')}
                    </Button>
                  </>
                )}
              </>
            )}
            <Button onClick={() => trade('cancel')}>{t('trade.callOff')}</Button>
          </>
        ) : (
          <>
            <p>{t('trade.tradeRule')}</p>
            {!market.members.length && <p>{t('trade.nobody')}</p>}
            {market.members.map((p) => (
              <Button key={p.id} {...own('trade:start:' + p.id)}>
                {t('trade.start', { name: p.name })} · {p.id.slice(0, 4)}
              </Button>
            ))}
          </>
        ))}
      {tab === 'purse' && (
        <>
          <p className="settings__label">{t('trade.finery')}</p>
          <p>{t('trade.fineryRule')}</p>
          {finery.map((cost, i) => {
            const worn = wornFinery(h, i),
              name = words(numbered('finery', i));
            return (
              <div className="world-recipe" key={i}>
                <p>{t(looks[i])}</p>
                {w.cosmetics.includes(i) ? (
                  <Button {...own((worn ? 'hide:' : 'show:') + i)}>{worn ? t('trade.hide', { finery: name }) : t('trade.show', { finery: name })}</Button>
                ) : (
                  afford(cost, agree('style:' + i, name + ' · ' + money(cost), spend(cost)))
                )}
              </div>
            );
          })}
          <p className="settings__label">{t('trade.receipts')}</p>
          {!w.history.length && <p>{t('trade.noReceipts')}</p>}
          {w.history.map((r, i) => (
            <div key={i} className="world-recipe">
              <p>
                {day(r.at)} · {words(kept(r.note.replace(/\d{4,}/g, (n) => number(+n)), r.said))} ·{' '}
                {r.id.slice(0, 8)}
              </p>
              {r.charge &&
                (r.review ? (
                  <p>{t(reviews[r.review])}</p>
                ) : confirm === r.charge.id ? (
                  <>
                    <p>{t('trade.askFee', { coins: money(r.charge.amount) })}</p>
                    {feeQuestions.map((text, n) => (
                      <Button
                        key={n}
                        onClick={() => {
                          setConfirm('');
                          request('review:claim:' + r.charge!.id + ':' + n);
                        }}
                      >
                        {t(text)}
                      </Button>
                    ))}
                    <Button onClick={() => setConfirm('')}>{t('common.back')}</Button>
                  </>
                ) : (
                  <Button onClick={() => setConfirm(r.charge!.id)}>
                    {t('trade.checkFee')} · {r.charge.id.slice(0, 6)}
                  </Button>
                ))}
              <ParcelQuestion
                entry={r}
                lost={!!market.asked && !market.asked.includes(r.id)}
                asked={confirm === 'parcel:' + r.id}
                busy={busy}
                ask={(on) => setConfirm(on ? 'parcel:' + r.id : '')}
                send={(cmd) => (sent(), request(cmd))}
              />
            </div>
          ))}
          {market.audit && (
            <p>
              {t('trade.audit', { issued: market.audit.issued, fees: market.audit.fees, available: market.audit.available, held: market.audit.held, refunds: market.audit.refunds, difference: market.audit.difference })}
              {market.audit.at && ' · ' + t('trade.auditAt', { time: hour(market.audit.at) })}
            </p>
          )}
        </>
      )}
      <Button onClick={() => request('read')}>{t('trade.refresh')}</Button>
    </>
  );
}
