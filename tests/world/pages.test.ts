import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import {
  cut,
  extend,
  firstLook,
  guildRead,
  guildRows,
  parseLook,
  plain,
  saleRead,
  saleRows,
  type Look,
} from '../../src/world/pages';
import type { Listing } from '../../src/world/market';
import { isolated } from './isolated';

it('accepts only pages, goods and orders that exist', () => {
  expect(parseLook(firstLook, '')).toBe(firstLook);
  expect(parseLook(firstLook, 'guilds:3:Trúc Lâm')).toMatchObject({ guilds: 3, find: 'Trúc Lâm', sales: 0 });
  expect(parseLook(firstLook, 'sales:ore:time:2')).toMatchObject({ good: 'ore', order: 'time', sales: 2 });
  for (const bad of [
    'guilds:-1',
    'guilds:1:<b>',
    'guilds:99999',
    'sales:gold:unit:0',
    'sales:ore:name:0',
    'sales:ore:unit',
    'x',
  ])
    expect(parseLook(firstLook, bad), bad).toBeUndefined();
  expect(plain('Đèn Trúc')).toBe('den truc');
});
it('never leaves a reader on a page that has emptied', () => {
  expect(cut([1, 2, 3], 9, 2)).toEqual({ rows: [3], at: { page: 1, pages: 2, total: 3 } });
  expect(cut([], 4, 2)).toEqual({ rows: [], at: { page: 0, pages: 1, total: 0 } });
});
const read = (look: Look, cmd: string) => parseLook(look, cmd.slice('read:'.length))!;
it('turns the pages of the search on the screen, not of a name still being typed', () => {
  const look = read(firstLook, guildRead(0, ' Trúc Lâm '));
  expect(look).toMatchObject({ find: 'Trúc Lâm', guilds: 0 });
  expect(read(look, guildRead(1, look.find))).toMatchObject({ find: 'Trúc Lâm', guilds: 1 });
});
it('adds up two quick choices on the market before the first answer is back', () => {
  const goods = saleRead(firstLook, undefined, { good: 'ore' }),
    order = saleRead(firstLook, goods.asked, { order: 'price' }),
    page = saleRead(firstLook, order.asked, {}, 1);
  let look = firstLook;
  for (const step of [goods, order]) look = read(look, step.cmd);
  expect(look).toMatchObject({ good: 'ore', order: 'price', sales: 0 });
  expect(read(look, page.cmd)).toMatchObject({ good: 'ore', order: 'price', sales: 1 });
});
it('leaves no gap in the journal when the first page moved on during the request', () => {
  const rows = (from: number, to: number) => Array.from({ length: from - to + 1 }, (_, i) => ({ revision: from - i }));
  const moved = rows(101, 77);
  expect(extend(moved, 76, rows(75, 51))).toBe(moved);
  expect(extend(rows(100, 76), 76, rows(75, 51))).toEqual(rows(100, 51));
});
it.skipIf(!process.env.WORLD_TEST_DB)('reaches every guild, lot and old entry through short pages', () =>
  isolated(async (current, _, admin) => {
    const token = await current().create('An'),
      id = (await current().lookup(token)).id,
      other = randomUUID(),
      now = Date.now();
    const guilds = Array.from({ length: 130 }, (_, i) => ({
      id: randomUUID(),
      name: 'Đèn ' + String(i).padStart(3, '0'),
      crest: 0,
      owner: other,
      active: now,
      members: [],
      requests: [],
      invited: i === 129 ? [id] : [],
      log: [],
      message: 0,
      points: 0,
      stage: 0,
      flags: 0,
    }));
    const lot = (i: number, seller: string, leader?: string): Listing => ({
      id: randomUUID(),
      seller: { id: seller, name: 'K' },
      format: 'bid',
      good: i % 2 ? 'ore' : 'reed',
      n: 1,
      price: 100 - i,
      opens: now,
      expires: now + 3600000,
      revision: 1,
      leader,
    });
    const sales = [...Array.from({ length: 60 }, (_, i) => lot(i, other)), lot(5, id), lot(7, other, id)];
    await admin.query('UPDATE world_hall SET state=$1', [
      { guilds, cases: [], exchange: { issued: 0, fees: 0, deals: [], sales } },
    ]);
    const read = async (look: Partial<Look>) =>
      (await current().hall({ id, key: 'r', cmd: 'read', version: 0, dock: [], near: [], look: { ...firstLook, ...look } }))
        .view!;
    const seen = new Set<string>();
    const first = await read({});
    expect(first.directory[0].name).toBe('Đèn 129');
    expect(first.guildPage).toEqual({ page: 0, pages: Math.ceil(130 / guildRows), total: 130 });
    for (let p = 0; p < first.guildPage.pages; p++) for (const g of (await read({ guilds: p })).directory) seen.add(g.id);
    expect(seen.size).toBe(130);
    expect((await read({ find: 'den 07' })).directory).toHaveLength(10);
    const market = first.market!;
    expect(market.sales).toHaveLength(saleRows);
    expect(market.salePage.total).toBe(60);
    expect(market.own).toHaveLength(1);
    expect(market.led).toHaveLength(1);
    expect(JSON.stringify(market)).not.toContain('"leader"');
    const prices: number[] = [];
    for (let p = 0; p < 4; p++) prices.push(...(await read({ good: 'ore', sales: p })).market!.sales.map((s) => s.price));
    expect(prices).toHaveLength(30);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));

    for (let i = 0; i < 60; i++) await current().command(id, 'c' + i, 'note', i, () => 'Dòng ' + i);
    const lines: string[] = [];
    let before: number | undefined;
    for (;;) {
      const page = (await current().journal(token, before))!;
      expect(page.rows.length).toBeLessThanOrEqual(25);
      lines.push(...page.rows.map((r) => r.message));
      before = page.rows.at(-1).revision;
      if (!page.more) break;
    }
    expect(lines).toHaveLength(60);
    expect(new Set(lines).size).toBe(60);
    expect(lines[0]).toBe('Dòng 59');
  }),
);
