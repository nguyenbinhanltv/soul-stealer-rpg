import { setTimeout as wait } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
const f = await launch({ features: 'all', serverBundle: process.env.HK_WORLD_BUNDLE }),
  players = [];
try {
  const enter = async (name, width, height) => {
    const a = await f.server.create(name, {}, ['lake']);
    await f.db.connection.query("update world_character set hero=jsonb_set(hero,'{linked}','true') where id=$1", [a.id]);
    const p = await f.play(a, { width, height, touch: true });
    p.page.setDefaultTimeout(6000);
    p.btn = (name) => p.page.getByRole('button', { name, exact: true });
    p.tap = (name) => p.btn(name).tap();
    players.push(p);
    await p.tap('Đồng hành');
    await p.tap('Nhà đèn');
    return p;
  };
  const a = await enter('Vân', 844, 390);
  await a.page.getByRole('textbox', { name: 'Tên bang', exact: true }).fill('Bến Mưa');
  await a.tap('Lập bang');
  await until(() => a.hero.journey.friends.guild?.rank === 3, 'create');
  const b = await enter('Nguyệt', 568, 320);
  await b.tap('Xin gia nhập');
  await b.btn('Rút đơn').waitFor();
  await a.tap('Cập nhật sổ');
  await a.tap('Duyệt đơn');
  await until(() => b.hero.journey.friends.guild?.rank === 0, 'accept');
  await b.tap('Cập nhật sổ');
  await b.btn('Góp đèn · 1 điểm').waitFor();
  await b.shot('guild-joined');
  await a.shot('guild-admin');
  await wait(1050);
  await b.tap('Quanh đây');
  await b.tap('Báo cáo');
  await b.tap('Quấy rối');
  await until(() => b.messages.some((m) => m.includes('Đã ghi phiếu')));
  await b.tap('Chặn');
  await until(() => b.hero.journey.friends.blocks.length === 1);
  await b.tap('Riêng tư');
  await b.shot('guild-privacy');
  assert.equal(b.hero.journey.friends.blocks[0].id, a.me);
  assert.equal((await f.db.connection.query("select jsonb_array_length(state->'cases') n from world_hall")).rows[0].n, 1);
  console.log('Guild creation, approval, block and private report on two devices OK');
} catch (e) {
  for (const p of players) {
    console.log(p.messages.slice(-5));
    await p.shot('guild-error-' + p.me).catch(() => {});
  }
  throw e;
} finally {
  await f.stop();
}
