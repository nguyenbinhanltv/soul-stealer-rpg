import { setTimeout as wait } from 'node:timers/promises';
import { checkWallets } from './world-audit.mjs';
import assert from 'node:assert/strict';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
const f = await launch({ features: 'all' }),
  players = [];
try {
  const db = f.db.connection;
  const create = async (name, amount) => {
    const a = await f.server.create(name, {}, ['lake']);
    const h = (await db.query('select hero from world_character where id=$1', [a.id])).rows[0].hero;
    h.linked = true;
    h.journey.wallet.coins = amount;
    if (name === 'Bạch') h.journey.wallet.cosmetics = [1, 2, 3];
    h.journey.bench.supply.ore = { free: 3, bound: 5 };
    await db.query(
      "insert into world_identity(issuer,subject,owner,created) values('fixture',$1,$2,now()-interval '4 days')",
      [a.id, a.id],
    );
    await db.query('update world_character set hero=$1 where id=$2', [h, a.id]);
    return a;
  };
  const seller = await create('Bạch', 20),
    buyer = await create('Hạ', 160);
  await db.query("update world_hall set state=jsonb_set(state,'{exchange}',$1)", [
    { issued: 180, fees: 0, deals: [], sales: [] },
  ]);
  const enter = async (a, width, height) => {
    const p = await f.play(a, { width, height, touch: true });
    players.push(p);
    p.page.setDefaultTimeout(8000);
    p.btn = (name) => p.page.getByRole('button', { name, exact: typeof name === 'string' });
    p.tap = (name) => p.btn(name).tap();
    p.input = (id, value) => p.page.getByLabel(id, { exact: true }).fill(value);
    p.wallet = () => p.hero.journey.wallet;
    await p.tap('Đồng hành');
    await p.tap('Chợ bến');
    return p;
  };
  const a = await enter(seller, 844, 390);
  await a.tap('Bán');
  await a.input('Giá cả lô', '100');
  await a.tap('Đăng 1 Quặng · 100 đồng');
  await a.shot('market-confirm');
  await a.tap('Xác nhận · Đăng 1 Quặng · 100 đồng');
  await until(() => a.wallet().coins === 18);
  const b = await enter(buyer, 568, 320);
  await b.tap('Mua');
  await b.tap('Mua cả lô · 100 đồng');
  await b.shot('market-buy');
  await b.tap('Xác nhận · Mua cả lô · 100 đồng');
  await until(() => b.wallet().coins === 60 && a.wallet().coins === 113);
  await b.tap('Trao tay');
  await b.tap(/Trao đổi · Bạch/);
  await a.tap('Nhận lời trao đổi');
  await a.tap('Giữ vật');
  await b.btn('Giữ đồng').waitFor();
  await b.tap('Cập nhật chợ');
  await wait(300);
  await b.tap('Giữ đồng');
  await until(() => b.wallet().coins === 50);
  await a.tap('Cập nhật chợ');
  await wait(400);
  await a.tap('Khóa đề nghị');
  await b.tap('Khóa đề nghị');
  await a.btn('Chốt trao đổi').waitFor();
  await a.shot('market-deal');
  await b.tap('Chốt trao đổi');
  await a.tap('Chốt trao đổi');
  await until(() => !a.wallet().deal && !b.wallet().deal);
  assert.equal(a.wallet().coins, 122);
  assert.equal(b.wallet().coins, 50);
  assert.deepEqual(b.hero.journey.bench.supply.ore, { free: 5, bound: 5 });
  await wait(1100);
  await a.tap('Sổ ví');
  await a
    .btn(/Kiểm tra phí/)
    .first()
    .tap();
  await a.tap('Mức phí không đúng');
  await until(() => a.wallet().history.some((r) => r.review === 'open'));
  await a.shot('market-review');
  const audit = await checkWallets(db);
  assert.equal(audit.unbalanced, false);
  assert.equal(audit.fees, 8);
  assert.equal(audit.index.warning, null);
  // The live gateway throttles consecutive hall changes, including free display changes.
  await wait(1100);
  await a.tap('Vân đá · 30 đồng');
  await a.tap('Xác nhận · Vân đá · 30 đồng');
  await until(() => a.wallet().coins === 92);
  await wait(1100);
  await a.tap('Cất Cờ vân hạc');
  await until(() => a.wallet().hidden?.includes(3));
  await wait(1100);
  await a.tap('Dùng Cờ vân hạc');
  await until(() => a.wallet().hidden?.length === 0);
  await a.page.keyboard.press('Escape');
  await a.page.keyboard.press('Escape');
  await wait(550);
  await a.shot('market-dock');
  const final = await checkWallets(db);
  assert.equal(final.fees, 38);
  assert.equal(final.unbalanced, false);
  console.log('Market, direct trade and finery across two touch browsers OK', final);
} catch (e) {
  for (const p of players) {
    console.log(p.messages.slice(-9));
    await p.shot('market-error-' + p.me).catch(() => {});
  }
  throw e;
} finally {
  await f.stop();
}
