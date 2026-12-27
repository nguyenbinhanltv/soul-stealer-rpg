import { it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { isolated } from './isolated';
import { emptyMarket, auditMarket } from '../../server/world/exchange';
import { inflation, type WindowEvent } from '../../server/world/economy';
import { goods, day } from '../../src/world/market';
import { add } from '../../src/world/workshop';
import type { HallRequest } from '../../server/world/hall';
const monday = Date.UTC(2026, 11, 28);
function trades(loop: boolean, prices: number[]) {
  const events: WindowEvent[] = [];
  for (let w = 0; w < 3; w++) {
    const at = new Date(monday - (3 - w) * 7 * day);
    for (const good of goods)
      for (let i = 0; i < 30; i++) {
        const actor = loop ? 'a' : 'a' + i;
        events.push({
          at,
          actor,
          op: 'market:buy',
          changes: {
            sales: [{ kind: 'sold', ref: randomUUID(), good, n: 2, price: prices[w] * 2, buyer: actor, seller: 'b' + i }],
          },
        });
      }
  }
  return events;
}
it('uses completed UTC weeks, excludes circular turnover and never interprets missing data as a stable price', () => {
  expect(inflation([], monday).warning).toBeNull();
  expect(inflation(trades(true, [100, 120, 160]), monday).warning).toBeNull();
  expect(inflation(trades(false, [100, 115, 170]), monday).warning).toBe(false);
  const tx = trades(false, [100, 120, 140]);
  tx[0].changes = { ...tx[0].changes, issued: 30000, fees: 7400, previous: { issued: 0, fees: 0 } };
  const report = inflation(tx, monday + 3 * day);
  expect(report.warning).toBe(true);
  expect(report.history[0]).toMatchObject({ active: 30, sample: 30, basket: 100 * goods.length, saleRate: 1, net: 22600 });
});
it.skipIf(!process.env.WORLD_TEST_DB)(
  'requires a matching fee, fresh independent staff and one audited approval even after losing the ACK',
  () =>
    isolated(async (current, reopen, pg) => {
      const admins = process.env.WORLD_SUPPORT_IDS,
        pause = process.env.WORLD_MARKET_PAUSE;
      try {
        const create = async (name: string) => {
          const token = await current().create(name),
            { id } = await current().lookup(token),
            device = randomUUID();
          await current().command(id, 'seed', 'seed', 0, (h) => {
            h.linked = true;
            h.quests.push('lake');
            h.journey!.wallet!.coins = 10;
            add(h.journey!.bench!, 'blank', 1, false);
            return '';
          });
          await pg.query(
            "insert into world_identity(issuer,subject,owner,created) values('test',$1,$2,now()-interval '4 days')",
            [id, id],
          );
          await pg.query("insert into world_device(id,owner,label,session_hash) values($1,$2,'Fixture',$3)", [
            device,
            id,
            randomUUID(),
          ]);
          const read = async () => (await current().lookup(token)).hero;
          const call = async (cmd: string, key: string = randomUUID(), verified = true) => {
            const req: HallRequest = {
              cmd,
              id,
              key,
              device: verified ? device : undefined,
              dock: [id],
              near: [],
              version: (await read()).version,
            };
            return current().hall(req);
          };
          return { id, read, call };
        };
        const [a, b, c, d] = await Promise.all(['Hạ', 'Lâm', 'Yên', 'Bình'].map(create));
        process.env.WORLD_SUPPORT_IDS = [a.id, b.id, c.id].join(',');
        await pg.query("update world_hall set state=jsonb_set(state,'{exchange}',$1)", [{ ...emptyMarket(), issued: 40 }]);
        await a.call('market:sell:buy:blank:1:5');
        const charge = (await a.read()).journey!.wallet!.history[0].charge!;
        expect(charge.amount).toBe(2);
        await expect(d.call('review:claim:' + charge.id + ':0')).rejects.toThrow();
        const open = 'review:claim:' + charge.id + ':0';
        await a.call(open);
        await expect(a.call(open)).rejects.toThrow();
        const ticket = (await b.call('read')).view!.cases![0];
        const offer = 'review:offer:' + ticket.id + ':2';
        await expect(a.call(offer)).rejects.toThrow();
        await expect(b.call(offer, 'not-recent', false)).rejects.toThrow();
        await expect(d.call(offer)).rejects.toThrow();
        await expect(b.call('safe:resolve:' + ticket.id)).rejects.toThrow();
        const proposal = (await b.call(offer)).view!.cases![0].review!.proposal!;
        const approve = 'review:accept:' + ticket.id + ':' + proposal.code;
        await expect(b.call(approve)).rejects.toThrow();
        await expect(a.call(approve)).rejects.toThrow();
        await expect(c.call(approve + 'x')).rejects.toThrow();
        process.env.WORLD_MARKET_PAUSE = 'refund';
        await expect(c.call(approve)).rejects.toThrow();
        delete process.env.WORLD_MARKET_PAUSE;
        const result = await Promise.allSettled([c.call(approve, 'approval'), c.call(approve, 'approval')]);
        expect(result.every((x) => x.status === 'fulfilled')).toBe(true);
        await reopen();
        await c.call(approve, 'approval');
        await expect(c.call(approve)).rejects.toThrow();
        const w = (await a.read()).journey!.wallet!;
        expect(w.coins).toBe(10);
        expect(w.history[1].review).toBe('refunded');
        const x = (await pg.query("select state->'exchange' x from world_hall")).rows[0].x;
        expect(await auditMarket(pg, x)).toMatchObject({ difference: 0, fees: 2, refunds: 2, issued: 40 });
        expect((await pg.query("select * from world_hall_log where changes?'adjustment'")).rowCount).toBe(1);
      } finally {
        if (admins === undefined) delete process.env.WORLD_SUPPORT_IDS;
        else process.env.WORLD_SUPPORT_IDS = admins;
        if (pause === undefined) delete process.env.WORLD_MARKET_PAUSE;
        else process.env.WORLD_MARKET_PAUSE = pause;
      }
    }),
);
