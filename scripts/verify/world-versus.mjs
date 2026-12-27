import assert from 'node:assert/strict';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
const f = await launch({ features: 'all' }),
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
  console.log('Challenge, cancel, flags, forfeit and return OK');
} catch (e) {
  for (const p of players) {
    console.log(p.messages.slice(-5), p.self, p.frame?.challenge);
    await p.shot('versus-error-' + p.me).catch(() => {});
  }
  throw e;
} finally {
  await f.stop();
}
