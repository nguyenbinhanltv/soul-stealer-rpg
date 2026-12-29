import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { allBut, until } from './world-fixture.mjs';
// The ring as it is while the arena is closed. What it leads to otherwise is in world-arena.mjs.
const f = await launch({ features: allBut('arena'), serverBundle: process.env.HK_WORLD_BUNDLE }),
  players = [];
try {
  const enter = async (name, width, height) => {
    const acc = await f.server.create(name, { area: 'lake', x: -71, z: 43 }, ['lake', 'ferry']);
    await f.db.connection.query("update world_character set hero=jsonb_set(hero,'{linked}','true') where id=$1", [acc.id]);
    const p = await f.play(acc, { touch: true, width, height });
    p.page.setDefaultTimeout(6500);
    p.tap = (name) => p.page.getByRole('button', { name, exact: true }).tap();
    p.panel = async () => {
      await p.tap('Đồng hành');
      await p.tap('Tranh đèn');
    };
    players.push(p);
    return p;
  };
  const a = await enter('Vân', 844, 390),
    b = await enter('Đông', 568, 320);
  const startingHP = players.map((p) => p.self.max);
  await a.panel();
  await b.panel();
  await a.tap('Thách đấu Đông');
  await b.shot('versus-invite');
  await b.tap('Nhận lời tỉ thí');
  await until(() => a.frame.duel && b.frame.duel, 'duel');
  assert.equal(a.self.hp, 300);
  await a.shot('versus-count');
  await b.page.locator('.world-track').tap();
  await b.tap('Hủy giao đấu');
  await until(() => !a.frame.duel && !b.frame.duel, 'cancel');
  assert.equal(b.hero.journey.record.last.length, 0);
  for (const p of players) {
    const key = p.self.x < -71 ? 'd' : 'a';
    await p.page.keyboard.down(key);
    await until(() => Math.abs(p.self.x + 71) < 10, 'back to circle');
    await p.page.keyboard.up(key);
    await p.panel();
    await p.tap('Bật cờ · Tìm đối thủ');
  }
  await until(() => a.frame.duel?.count === 0, 'start', 10000);
  await b.shot('versus-fight');
  await a.page.locator('.world-track').tap();
  await a.tap('Bỏ cuộc');
  await a.shot('versus-concede');
  await a.tap('Xác nhận bỏ cuộc');
  await until(() => a.hero.journey.record.last.length && b.hero.journey.record.last.length, 'record');
  // The durable record can arrive one frame before the return to the open world.
  await until(() => players.every((p, i) => !p.frame.duel && p.self.max === startingHP[i]), 'return to lake');
  for (const p of players) {
    assert.equal(p.hero.journey.record.medals, 0);
    assert.equal(p.hero.xp, 0);
    assert.notEqual(p.self.hp, 300);
  }
  await b.panel();
  await b.tap('Kết quả');
  await b.shot('versus-result');
  // The result list still knows whom it was against when they are far away.
  await a.page.keyboard.down('d');
  await until(() => Math.hypot(a.self.x - b.self.x, a.self.z - b.self.z) > 34, 'walk away', 15000);
  await a.page.keyboard.up('d');
  const [match] = b.hero.journey.record.last;
  assert.equal(match.opponent.id, a.me);
  await b.tap('Báo cáo trận');
  await b.shot('versus-report');
  await b.tap('Xác nhận báo gian lận');
  await until(() => b.messages.some((m) => m.includes('Đã ghi phiếu')), 'report');
  const { rows } = await f.db.connection.query("select state->'cases' as cases from world_hall");
  assert.equal(rows[0].cases.length, 1);
  assert.equal(rows[0].cases[0].target.id, a.me);
  assert(match.id.startsWith(rows[0].cases[0].ref));
  await wait(1050);
  await b.tap('Chặn');
  await until(() => b.hero.journey.friends.blocks.some((p) => p.id === a.me), 'block');
  await b.page.getByText('Đã chặn', { exact: true }).waitFor();
  await b.shot('versus-blocked');
  console.log('Challenge, cancel, flags, forfeit, return, and report and block from the result list OK');
} catch (e) {
  for (const p of players) {
    console.log(p.messages.slice(-5), p.self, p.frame?.challenge);
    await p.shot('versus-error-' + p.me).catch(() => {});
  }
  throw e;
} finally {
  await f.stop();
}
