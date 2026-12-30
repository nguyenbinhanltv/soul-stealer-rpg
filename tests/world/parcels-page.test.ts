import { createElement as h, type ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { BooksReport, ParcelCase, ParcelQuestion } from '../../src/ui/WorldParcel';
import { WorldCommunity } from '../../src/ui/WorldCommunity';
import { WorldMarket } from '../../src/ui/WorldMarket';
import { freshHero } from '../../src/world/build';
import type { HallView, Report } from '../../src/world/community';
import { features, unlock } from '../../src/world/journey';
import { goods, stands, type BooksView, type Good, type MarketView } from '../../src/world/market';
import { firstLook } from '../../src/world/pages';

const text = (markup: string) => markup.replace(/<[^>]+>/g, '|').replace(/\|+/g, '|');
const now = 1.8e12,
  ref = 'd'.repeat(36),
  nothing = () => {};
const row = (difference = 0) => ({ opening: 0, gained: 0, used: 0, closing: difference, difference, held: 0 });
const books = (over: Partial<BooksView> = {}): BooksView => ({
  ...{ id: 12, at: now, ok: true, difference: 0, wrongReceipts: 0, unexplainedStock: 0, unexplainedAsh: 0, other: 0 },
  ash: row(),
  goods: Object.fromEntries(goods.map((g) => [g, row()])) as BooksView['goods'],
  ...over,
});
const ticket = (proposal?: NonNullable<Report['parcel']>['proposal']): Report => ({
  ...{ id: 'c'.repeat(36), at: now, from: 'x', target: { id: 'a', name: 'An' }, reason: 2 },
  parcel: { owner: 'a', ref, at: now, question: 1, lines: [{ good: 'ore', n: 3 }, { good: 'reed', n: 1 }], proposal },
});
const market = (over: Partial<MarketView>) =>
  ({ sales: [], own: [], led: [], paused: [], near: [], members: [], ...over }) as unknown as MarketView;
const hall = (over: Partial<HallView>): HallView => ({
  ...{ at: now, directory: [], guildPage: { page: 0, pages: 1, total: 0 }, near: [], staff: true, look: firstLook },
  ...(over as object),
});
function page(of: typeof WorldCommunity | typeof WorldMarket, tab: string, v: HallView) {
  const hero = freshHero('An');
  hero.linked = true;
  unlock(hero, [...features], 0);
  const history = hero.journey!.wallet!.history;
  history.push({ id: ref, at: now, note: 'Nhận 3 Quặng · −30 đồng', parcel: { lines: [{ good: 'ore', n: 3 }] } });
  history.push({ id: ref, at: now, note: 'Bán Quặng · +9 đồng' });
  const props = {
    ...{ hero, hall: v, tab, send: nothing, track: nothing, open: nothing, busy: false },
    self: { id: 'me', name: 'An', x: 0, z: 78 },
    frame: { tick: 600, area: 'shore', camps: [], combat: false, dead: 0 },
  };
  return text(renderToStaticMarkup(h(of, props as unknown as ComponentProps<typeof WorldMarket>)));
}

it('asks about goods only under a receipt that brought some, and says what became of it', () => {
  const v = hall({ market: market({}), staff: false });
  expect(page(WorldMarket, 'purse', v).split('Kiểm tra hàng')).toHaveLength(2);
  // The question stays open while the shelf of the market changes.
  expect(stands('parcel:' + ref, { sales: [], led: [], own: [] })).toBe(true);
  const entry = { id: ref, at: 0, note: '', parcel: { lines: [{ good: 'ore' as Good, n: 3 }] } };
  const question = ({ lost = false, ...over }: { lost?: boolean; parcel?: object }, asked = false, busy = false) => {
    const props = { entry: { ...entry, ...over } as typeof entry, lost, asked, busy, ask: nothing, send: nothing };
    return renderToStaticMarkup(h(ParcelQuestion, props));
  };
  expect(text(question({}, true))).toContain('Sổ chợ ghi đã giao 3 Quặng');
  expect(question({}, true, true).match(/disabled/g)).toHaveLength(3);
  expect(question({ parcel: undefined })).toBe('');
  expect(text(question({ parcel: { ...entry.parcel, review: 'repaid' } }))).toBe('|Hàng · Đã bù|');
  // An earlier release may have closed the case without telling the receipt.
  const open = { parcel: { ...entry.parcel, review: 'open' } };
  expect(text(question(open))).toBe('|Hàng · Chờ đối chiếu|');
  expect(text(question({ ...open, lost: true }))).toContain('Kiểm tra hàng');
});

it('gives support one case at a time: how much, who else has to agree, and never their own', () => {
  const sent: string[] = [];
  const show = (r: Report, me: string, at = now) => {
    sent.length = 0;
    const ask = (label: string, cmd: string) => (sent.push(cmd), label);
    return text(renderToStaticMarkup(h(ParcelCase, { ticket: r, me, now: at, ask })));
  };
  const id = 'c'.repeat(36);
  expect(show(ticket(), 'b')).toContain('1/3 Quặng');
  expect(sent).toEqual([0, 1, 2].map((i) => 'review:offer:' + id + ':' + i + ':ore:1').concat('review:reject:' + id));
  expect(show(ticket(), 'a')).toContain('Cần người khác xử lý');
  expect(sent).toEqual([]);
  const waiting = ticket({ by: 'b', at: now, reason: 0, code: 'abcd', good: 'ore', n: 2 });
  expect(show(waiting, 'b')).toContain('Chờ người duyệt thứ hai');
  expect(sent).toEqual(['review:reject:' + id]);
  expect(show(waiting, 'c')).toContain('Đề nghị bù 2 Quặng · Giao thiếu');
  expect(sent[0]).toBe('review:accept:' + id + ':abcd');
  expect(show(waiting, 'c', now + 86400001)).toContain('1/3 Quặng');
  // One kind has been made up for, and the other one is what is left to decide.
  const half = ticket();
  half.parcel!.repaid = ['ore'];
  expect(show(half, 'b')).toMatch(/Đã bù Quặng.*1\/1 Đốt trúc.*Phần còn lại đã giao đủ/);
  expect(sent[0]).toBe('review:offer:' + id + ':0:reed:1');
});

it('shows support the last daily look, and a difference with what to do', () => {
  const v = hall({ market: market({ books: books() }), cases: [ticket()] });
  const all = page(WorldCommunity, 'support', v);
  expect(all).toMatch(/Đối soát [^|]+ · \|?Khớp/);
  expect(all).toContain('Hàng đã giao đủ');
  // A question about goods is no complaint about its author.
  expect(all).not.toContain('Hạn chế 24 giờ');
  expect(page(WorldCommunity, 'support', { ...v, staff: false })).not.toContain('Đối soát');
  const off = { ...books().goods, silver: row(2), ore: row(-1500) };
  const markup = renderToStaticMarkup(h(BooksReport, { books: books({ ok: false, wrongReceipts: 1, goods: off }) }));
  expect(markup).toContain('world-unmet');
  expect(text(markup)).toMatch(/Lệch · \|?Quặng −1\.500 · Tinh quặng \+2 · 1 biên nhận ghi sai/);
  expect(text(markup)).toContain('số đối soát 12');
});
