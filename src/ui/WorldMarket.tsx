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
import { lot, stock } from '../world/workshop';
import { xpText as money } from '../world/progression';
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
import { kept, useWords } from './words';

const summary = (o: Offer) =>
  [...o.lines.map((x) => x.n + ' ' + stock[x.good]), o.coins ? money(o.coins) + ' đồng' : ''].filter(Boolean).join(' · ') ||
  'Chưa có';
/** What is typed for a lot belongs to that lot alone. Without it, or once the lot has gone past it, the field offers
 * the next possible price. */
type Typed = Record<string, { text: string; revision: number }>;
/** The server reads no number that begins with a zero. */
export const digits = (text: string) => text.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '');
export function bidFor(typed: Typed, l: Pick<SaleView, 'id' | 'revision'>, min: number) {
  const mine = typed[l.id];
  return mine && (mine.revision === l.revision || +mine.text >= min) ? mine.text : String(min);
}
const sorts = { unit: 'Giá đơn vị', price: 'Giá lô', time: 'Sắp hết', count: 'Số lượng' };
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
  const [tab, set] = useState(w.deal ? 'Trao tay' : (first ?? 'Đơn thợ')),
    [good, choose] = useState<Good>('ore'),
    [quantity, qty] = useState('1'),
    [price, amount] = useState('10'),
    [gift, pay] = useState('10'),
    [bids, raise] = useState<Typed>({}),
    [format, mode] = useState('buy');
  const words = useWords(h);
  const live = atDock(frame, self);
  // Leaving the dock or a changed lot ends what the first tap agreed to, as a fight does.
  const [confirm, setConfirm, sent] = useAsk(frame, (id) => [live, !!market && stands(id, market)], busy);
  useEffect(() => {
    if (!w.deal && !offer) {
      if (market?.mine) latest.current('read');
      return;
    }
    if (w.deal) set('Trao tay');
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
  const tabs = ['Đơn thợ', 'Mua', 'Bán', 'Trao tay', 'Sổ ví'];
  const names = goods.map((value) => ({ name: stock[value], value, content: stock[value] }));
  const pick = (
    <>
      <details className="world-options">
        <summary>
          {stock[good]} · {b ? lot(b, good).free : 0} có thể giao · {b ? lot(b, good).bound : 0} khóa
        </summary>
        <Choice<Good>
          label="Vật liệu"
          className="choice--words"
          options={names}
          value={good}
          onChange={(id) => {
            choose(id);
            setConfirm('');
          }}
        />
      </details>
      {field('Số lượng', quantity, qty, 2)}
    </>
  );
  /** `cost` is what is paid or given up for it. */
  const agree = (id: string, label: string, cost: string) =>
    confirm === id ? (
      <Confirm label={'Xác nhận · ' + label} busy={busy} onConfirm={() => act(id)} onCancel={() => setConfirm('')}>
        <p>{cost}</p>
      </Confirm>
    ) : (
      <Button onClick={() => setConfirm(id)}>{label}</Button>
    );
  const spend = (n: number) => 'Trả ' + money(n) + ' đồng, còn ' + money(w.coins - n) + ' đồng.';
  /** A price that is out of reach says by how much, in the place of its button. */
  const afford = (n: number, button: ReactNode) =>
    n > w.coins ? <p className="world-unmet">Thiếu {money(n - w.coins)} đồng</p> : button;
  const mine = d?.members[0].id === self.id ? 0 : 1;
  if (!v || !market) return <Opening what="sổ chợ" ask={() => request('read')} />;
  const reason =
    marketLock(h, v.linkedAt, v.at) ||
    (frame.dead ? 'Hãy hồi sinh trước' : frame.combat ? 'Hãy thoát giao tranh trước' : '');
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
      goods = l.n + ' ' + stock[l.good] + ' · ';
    return (
      <div key={l.id} className="world-recipe">
        <p>
          {l.n} {stock[l.good]} · {money(l.price)} đồng ·{' '}
          {(l.price / l.n).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}
          /đơn vị
        </p>
        <p>
          {own ? 'Tin của bạn' : l.seller.name} · {l.format === 'bid' ? 'Đấu giá' : 'Mua ngay'} ·{' '}
          Còn {remaining(l.expires - v.at)}
          {l.leading ? ' · Đang dẫn' : own && l.bid ? ' · Có người đặt' : ''}
        </p>
        {own
          ? !l.bid && agree('cancel:' + l.id, 'Hủy tin', goods + 'Hàng về lại kho. Phí đăng không hoàn.')
          : !reason &&
            live &&
            (l.format === 'buy' ? (
              afford(
                l.price,
                agree(
                  'buy:' + l.id + ':' + l.revision,
                  'Mua cả lô · ' + money(l.price) + ' đồng',
                  goods + spend(l.price),
                ),
              )
            ) : (
              <>
                {field('Giá từ ' + money(min), bid, (text) =>
                  raise({ ...bids, [l.id]: { text, revision: l.revision } }),
                )}
                {+bid >= min &&
                  +bid <= 1000000 &&
                  afford(
                    +bid - (l.leading ? l.price : 0),
                    agree(
                      ['bid', l.id, l.revision, +bid].join(':'),
                      'Đặt ' + money(+bid) + ' đồng',
                      goods + 'Giữ ' + money(+bid) + ' đồng tới khi hết giờ. Ai trả cao hơn thì bạn được hoàn đủ.',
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
        {money(w.coins)} đồng khả dụng · {weekly(w, v.at)}/6 đơn trong 7 ngày
      </p>
      <Choice
        label="Chợ bến"
        className="choice--words"
        options={tabs.map((name) => ({ value: name, name, content: name }))}
        value={tab}
        onChange={(t) => {
          set(t);
          setConfirm('');
        }}
      />
      {reason && <p className="world-unmet">{words(reason)}</p>}
      {offer && (
        <>
          <p>
            {offer.members[0].name} mời trao đổi · Còn {Math.max(0, Math.ceil((offer.expires - v.at) / 1000))} giây
          </p>
          <div className="world-row">
            <Button primary disabled={busy} onClick={() => act('trade:accept:' + offer.id + ':' + offer.revision)}>
              Nhận lời trao đổi
            </Button>
            <Button {...own('trade:cancel:' + offer.id)}>Từ chối</Button>
          </div>
        </>
      )}
      {!live && !frame.combat && !frame.dead && <ToDock what="Mua bán" {...{ frame, track }} />}
      {tab === 'Đơn thợ' && (
        <>
          <p>
            Tự thu 3 đốt trúc hoặc quặng từ ít nhất hai điểm sau khi nhận đơn. Giữ riêng phần thu cho đơn này, giao tại bến
            nhận 50 đồng. Hai điểm trúc trên Băng Hồ chưa tính vào đơn.
          </p>
          {w.job ? (
            <>
              <p>
                {w.job.nodes.length}/3 nguyên liệu · {new Set(w.job.nodes).size}/2 điểm
              </p>
              <div className="world-row">
                <Button onClick={() => open('professions')}>Tìm điểm thu</Button>
                {w.job.nodes.length === 3 && (
                  <Button primary disabled={busy} onClick={() => act('deliver')}>
                    Giao đơn · 50 đồng
                  </Button>
                )}
                {agree('drop', 'Trả đơn', 'Nguyên liệu về lại kho. Đơn sau phải thu từ đầu.')}
              </div>
            </>
          ) : (
            !reason &&
            live && (
              <Button primary disabled={busy} onClick={() => act('order')}>
                Nhận đơn thợ
              </Button>
            )
          )}
        </>
      )}
      {tab === 'Bán' && (
        <>
          {pick}
          <Choice
            label="Cách bán"
            className="choice--words"
            options={[
              { name: 'Mua ngay', value: 'buy', content: 'Mua ngay' },
              { name: 'Đấu giá', value: 'bid', content: 'Đấu giá' },
            ]}
            value={format}
            onChange={mode}
          />
          {field(format === 'buy' ? 'Giá cả lô' : 'Giá mở', price, amount)}
          <p>
            24 giờ · Trừ 2 đồng khi đăng. Phí bán {money(fee(sale))} đồng · Nhận {money(sale - fee(sale))} đồng ở giá này.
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
                'Đăng ' + quantity + ' ' + stock[good] + ' · ' + money(sale) + ' đồng',
                'Giữ hàng 24 giờ. ' + spend(2),
              ),
            )}
        </>
      )}
      {tab === 'Bán' && market.own.length > 0 && (
        <>
          <p className="settings__label">Tin đang đăng · {market.own.length}/5</p>
          {market.own.map(lotRow)}
        </>
      )}
      {tab === 'Mua' && (
        <>
          <details className="world-options">
            <summary>
              {[
                look.good === 'all' ? 'Tất cả' : stock[look.good],
                sorts[look.order],
                money(market.salePage.total) + ' lô đang bán',
              ].join(' · ')}
            </summary>
            <Choice
              label="Lọc lô"
              className="choice--words"
              value={look.good as string}
              onChange={(good) => view({ good: good as Shelf['good'] })}
              options={[{ name: 'Tất cả', value: 'all', content: 'Tất cả' }, ...names]}
            />
            <Choice
              label="Sắp xếp"
              className="choice--words"
              value={look.order as string}
              onChange={(order) => view({ order: order as Shelf['order'] })}
              options={Object.entries(sorts).map(([value, name]) => ({ value, name, content: name }))}
            />
          </details>
          {market.led.length > 0 && <p className="settings__label">Đang dẫn giá</p>}
          {market.led.map(lotRow)}
          {!market.sales.length && (
            <>
              <p>Chưa có lô nào {look.good === 'all' ? 'đang bán' : 'loại này'}.</p>
              {look.good !== 'all' && <Button onClick={() => view({ good: 'all' })}>Xem tất cả</Button>}
            </>
          )}
          {market.sales.map(lotRow)}
          <Pager at={market.salePage} go={(page) => view({}, page)} />
        </>
      )}
      {tab === 'Trao tay' &&
        (d ? (
          <>
            <p className="settings__label">
              {d.members[1 - mine].name} · Lượt {d.revision} · {Math.max(0, Math.ceil((d.expires - v.at) / 1000))} giây
            </p>
            <p>Bạn đưa · {summary(d.gifts[mine])}</p>
            <p>Bạn nhận · {summary(d.gifts[1 - mine])}</p>
            {!d.accepted ? (
              <p>Chờ nhận lời.</p>
            ) : (
              <>
                <p>
                  Phí của bạn ·{' '}
                  {money(d.gifts[1 - mine].coins ? fee(d.gifts[1 - mine].coins) : d.gifts[mine].coins ? 0 : 1)} đồng ·
                  Kho vật liệu không giới hạn ô
                </p>
                {d.locked.every(Boolean) ? (
                  d.approved[mine] ? (
                    <p>Chờ đối phương chốt.</p>
                  ) : (
                    <Button primary disabled={busy} onClick={() => trade('finish')}>
                      Chốt trao đổi
                    </Button>
                  )
                ) : (
                  <>
                    <div className="world-row">
                      {!d.locked[mine] && (
                        <Button primary disabled={busy} onClick={() => trade('lock')}>
                          Khóa đề nghị
                        </Button>
                      )}
                      <Button onClick={() => trade('clear')}>Lấy lại phần đưa</Button>
                    </div>
                    <p>Thay đổi sẽ bỏ khóa cả hai bên. Hết 90 giây hoặc rời bến sẽ hoàn lại tài sản.</p>
                    {pick}
                    <Button disabled={busy} onClick={() => trade('add', ':' + good + ':' + quantity)}>
                      Giữ vật
                    </Button>
                    {field('Số đồng đưa', gift, pay)}
                    <Button disabled={busy} onClick={() => trade('pay', ':' + +gift)}>
                      Giữ đồng
                    </Button>
                  </>
                )}
              </>
            )}
            <Button onClick={() => trade('cancel')}>Hủy trao đổi</Button>
          </>
        ) : (
          <>
            <p>Đứng cách nhau tối đa 5 m tại Bến Đèn. Mỗi bên đưa tối đa 6 loại hàng. Chỉ một bên được đưa đồng.</p>
            {!market.members.length && <p>Chưa có ai đủ gần để trao đổi.</p>}
            {market.members.map((p) => (
              <Button key={p.id} {...own('trade:start:' + p.id)}>
                Trao đổi · {p.name} · {p.id.slice(0, 4)}
              </Button>
            ))}
          </>
        ))}
      {tab === 'Sổ ví' && (
        <>
          <p className="settings__label">Mẫu trang trí</p>
          <p>Trang trí vĩnh viễn, không tăng sức mạnh. Cất và dùng lại miễn phí.</p>
          {finery.map(([name, cost], i) => {
            const worn = wornFinery(h, i);
            return (
              <div className="world-recipe" key={i}>
                <p>{['Đá viền bục kỷ vật', 'Sen bên thuyền', 'Yên đỏ trên ngựa và hươu', 'Cờ hạc ở Bến Đèn'][i]}</p>
                {w.cosmetics.includes(i) ? (
                  <Button {...own((worn ? 'hide:' : 'show:') + i)}>{(worn ? 'Cất ' : 'Dùng ') + name}</Button>
                ) : (
                  afford(cost, agree('style:' + i, name + ' · ' + money(cost) + ' đồng', spend(cost)))
                )}
              </div>
            );
          })}
          <p className="settings__label">Biên nhận gần đây</p>
          {!w.history.length && <p>Chưa có giao dịch nào.</p>}
          {w.history.map((r, i) => (
            <div key={i} className="world-recipe">
              <p>
                {new Date(r.at).toLocaleDateString('vi-VN')} · {words(kept(r.note.replace(/\d{4,}/g, (n) => money(+n)), r.said))} ·{' '}
                {r.id.slice(0, 8)}
              </p>
              {r.charge &&
                (r.review ? (
                  <p>{{ open: 'Chờ đối chiếu', closed: 'Đã đối chiếu', refunded: 'Đã hoàn phí' }[r.review]}</p>
                ) : confirm === r.charge.id ? (
                  <>
                    <p>Chọn lý do để gửi yêu cầu kiểm tra phí {money(r.charge.amount)} đồng.</p>
                    {feeQuestions.map((text, n) => (
                      <Button
                        key={n}
                        onClick={() => {
                          setConfirm('');
                          request('review:claim:' + r.charge!.id + ':' + n);
                        }}
                      >
                        {text}
                      </Button>
                    ))}
                    <Button onClick={() => setConfirm('')}>Quay lại</Button>
                  </>
                ) : (
                  <Button onClick={() => setConfirm(r.charge!.id)}>Kiểm tra phí · {r.charge.id.slice(0, 6)}</Button>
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
              Phát {money(market.audit.issued)} · Phí {money(market.audit.fees)} · Ví {money(market.audit.available)} ·
              Giữ {money(market.audit.held)} · Hoàn {money(market.audit.refunds)} · Lệch{' '}
              {money(market.audit.difference)}
              {market.audit.at && ' · Lúc ' + new Date(market.audit.at).toLocaleTimeString('vi-VN')}
            </p>
          )}
        </>
      )}
      <Button onClick={() => request('read')}>Cập nhật chợ</Button>
    </>
  );
}
