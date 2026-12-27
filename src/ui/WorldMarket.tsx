import { useEffect, useRef, useState } from 'react';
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
import { saleRead, type Shelf } from '../world/pages';
import { lot, stock } from '../world/workshop';
import { distance, origin } from '../world/shore';
import { xpText as money } from '../world/progression';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Pager, useHall } from './WorldCommunity';
import type { AdventureProps } from './WorldAdventure';

const summary = (o: Offer) =>
  [...o.lines.map((x) => x.n + ' ' + stock[x.good]), o.coins ? money(o.coins) + ' đồng' : ''].filter(Boolean).join(' · ') ||
  'Chưa có';
export function WorldMarket({ hero: h, frame, self, hall: v, send, track, open }: AdventureProps) {
  const w = h.journey!.wallet!,
    b = h.journey!.bench;
  const request = useHall(send),
    latest = useRef(request);
  latest.current = request;
  const asked = useRef<Shelf>(undefined);
  const act = (cmd: string) => {
    const [op, id] = cmd.split(':');
    // Once a price is sent, its field offers the next possible one again.
    if (op === 'bid') raise(({ [id]: sent, ...others }) => others);
    setConfirm('');
    request('market:' + cmd);
  };
  const market = v?.market,
    d = w.deal ? market?.mine : undefined,
    // An invitation is not in the wallet, so that nobody is held up by one they have not answered.
    offer = !w.deal && market?.mine?.members[1].id === self.id && !market.mine.accepted ? market.mine : undefined;
  const [tab, set] = useState(w.deal ? 'Trao tay' : 'Đơn thợ'),
    [good, choose] = useState<Good>('ore'),
    [quantity, qty] = useState('1'),
    [price, amount] = useState('10'),
    [gift, pay] = useState('10'),
    [bids, raise] = useState<Record<string, string>>({}),
    [format, mode] = useState('buy'),
    [confirm, setConfirm] = useState('');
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
          set(e.target.value.replace(/[^0-9]/g, ''));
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
      <p>
        {stock[good]} · {b ? lot(b, good).free : 0} có thể giao · {b ? lot(b, good).bound : 0} khóa
      </p>
      {field('Số lượng', quantity, qty, 2)}
    </>
  );
  const agree = (id: string, label: string) =>
    confirm === id ? (
      <div className="world-row">
        <Button primary onClick={() => act(id)}>
          Xác nhận · {label}
        </Button>
        <Button onClick={() => setConfirm('')}>Quay lại</Button>
      </div>
    ) : (
      <Button onClick={() => setConfirm(id)}>{label}</Button>
    );
  const mine = d?.members[0].id === self.id ? 0 : 1;
  const live = frame.area === 'shore' && distance(self, origin) < 14;
  // A fight, a death, leaving the dock or a changed lot ends what the first tap agreed to.
  useEffect(() => setConfirm(''), [frame.combat, !!frame.dead, live, !!market && stands(confirm, market)]);
  if (!v || !market)
    return (
      <>
        <p>Đang mở sổ chợ…</p>
        <Button onClick={() => request('read')}>Xem lại</Button>
      </>
    );
  const reason =
    marketLock(h, v.linkedAt, v.at) ||
    (frame.dead ? 'Hãy hồi sinh trước' : frame.combat ? 'Hãy thoát giao tranh trước' : '');
  const look = v.look;
  const view = (change: Partial<Shelf>, page = 0) => {
    const next = saleRead(look, asked.current, change, page);
    asked.current = next.asked;
    setConfirm('');
    request(next.cmd);
  };
  const sale = +price;
  const lotRow = (l: SaleView) => {
    const own = l.seller.id === self.id,
      min = l.bid ? minimum(l) : l.price,
      bid = bids[l.id] ?? String(min);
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
          ? !l.bid && agree('cancel:' + l.id, 'Hủy tin')
          : !reason &&
            live &&
            (l.format === 'buy' ? (
              agree('buy:' + l.id + ':' + l.revision, 'Mua cả lô · ' + money(l.price) + ' đồng')
            ) : (
              <>
                {field('Giá từ ' + money(min), bid, (text) => raise({ ...bids, [l.id]: text }))}
                {+bid >= min &&
                  +bid <= 1000000 &&
                  agree(['bid', l.id, l.revision, +bid].join(':'), 'Đặt ' + money(+bid) + ' đồng')}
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
      {reason && <p>{reason}</p>}
      {offer && (
        <>
          <p>
            {offer.members[0].name} mời trao đổi · Còn {Math.max(0, Math.ceil((offer.expires - v.at) / 1000))} giây
          </p>
          <div className="world-row">
            <Button primary onClick={() => act('trade:accept:' + offer.id + ':' + offer.revision)}>
              Nhận lời trao đổi
            </Button>
            <Button onClick={() => act('trade:cancel:' + offer.id)}>Từ chối</Button>
          </div>
        </>
      )}
      {!live && (
        <div className="world-row">
          <Button onClick={() => track(frame.area === 'shore' ? 'dock' : 'ferry')}>Chỉ đường về bến</Button>
        </div>
      )}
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
                  <Button primary onClick={() => act('deliver')}>
                    Giao đơn · 50 đồng
                  </Button>
                )}
                {agree('drop', 'Trả đơn')}
              </div>
            </>
          ) : (
            !reason &&
            live && (
              <Button primary onClick={() => act('order')}>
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
            agree(
              ['sell', format, good, quantity, price].join(':'),
              'Đăng ' + quantity + ' ' + stock[good] + ' · ' + money(sale) + ' đồng',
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
            options={['Giá đơn vị', 'Giá lô', 'Sắp hết', 'Số lượng'].map((name, i) => ({
              value: ['unit', 'price', 'time', 'count'][i],
              name,
              content: name,
            }))}
          />
          {market.led.length > 0 && <p className="settings__label">Đang dẫn giá</p>}
          {market.led.map(lotRow)}
          <p className="settings__label">{market.salePage.total} lô đang bán</p>
          {!market.sales.length && <p>Chưa có lô phù hợp.</p>}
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
            <p>Bạn đưa　{summary(d.gifts[mine])}</p>
            <p>Bạn nhận　{summary(d.gifts[1 - mine])}</p>
            {!d.accepted ? (
              <p>Chờ nhận lời.</p>
            ) : (
              <>
                <p>
                  Phí của bạn · {d.gifts[1 - mine].coins ? fee(d.gifts[1 - mine].coins) : d.gifts[mine].coins ? 0 : 1} đồng ·
                  Kho vật liệu không giới hạn ô
                </p>
                {d.locked.every(Boolean) ? (
                  d.approved[mine] ? (
                    <p>Chờ đối phương chốt.</p>
                  ) : (
                    <Button primary onClick={() => trade('finish')}>
                      Chốt trao đổi
                    </Button>
                  )
                ) : (
                  <>
                    <div className="world-row">
                      {!d.locked[mine] && (
                        <Button primary onClick={() => trade('lock')}>
                          Khóa đề nghị
                        </Button>
                      )}
                      <Button onClick={() => trade('clear')}>Lấy lại phần đưa</Button>
                    </div>
                    <p>Thay đổi sẽ bỏ khóa cả hai bên. Hết 90 giây hoặc rời bến sẽ hoàn lại tài sản.</p>
                    {pick}
                    <Button onClick={() => trade('add', ':' + good + ':' + quantity)}>Giữ vật</Button>
                    {field('Số đồng đưa', gift, pay)}
                    <Button onClick={() => trade('pay', ':' + +gift)}>Giữ đồng</Button>
                  </>
                )}
              </>
            )}
            <Button onClick={() => trade('cancel')}>Hủy trao đổi</Button>
          </>
        ) : (
          <>
            <p>Đứng cách nhau tối đa 5 m tại Bến Đèn. Mỗi bên đưa tối đa 6 loại hàng. Chỉ một bên được đưa đồng.</p>
            {market.members.map((p) => (
              <Button key={p.id} onClick={() => act('trade:start:' + p.id)}>
                Trao đổi · {p.name} 〈{p.id.slice(0, 4)}〉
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
                  <Button onClick={() => act((worn ? 'hide:' : 'show:') + i)}>{(worn ? 'Cất ' : 'Dùng ') + name}</Button>
                ) : (
                  agree('style:' + i, name + ' · ' + cost + ' đồng')
                )}
              </div>
            );
          })}
          <p className="settings__label">Biên nhận gần đây</p>
          {w.history.map((r, i) => (
            <div key={i} className="world-recipe">
              <p>
                {new Date(r.at).toLocaleDateString('vi-VN')} · {r.note} 〈{r.id.slice(0, 8)}〉
              </p>
              {r.charge &&
                (r.review ? (
                  <p>{{ open: 'Chờ đối chiếu', closed: 'Đã đối chiếu', refunded: 'Đã hoàn phí' }[r.review]}</p>
                ) : confirm === r.charge.id ? (
                  <>
                    <p>Chọn lý do để gửi yêu cầu kiểm tra phí {r.charge.amount} đồng.</p>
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
                  <Button onClick={() => setConfirm(r.charge!.id)}>Kiểm tra phí 〈{r.charge.id.slice(0, 6)}〉</Button>
                ))}
            </div>
          ))}
          {market.audit && (
            <p>
              Phát {market.audit.issued} · Phí {market.audit.fees} · Ví {market.audit.available} · Giữ {market.audit.held} ·
              Hoàn {market.audit.refunds} · Lệch {market.audit.difference}
            </p>
          )}
        </>
      )}
      <Button onClick={() => request('read')}>Cập nhật chợ</Button>
    </>
  );
}
