import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
const f = await launch({ features: 'all', webDir: process.env.HK_WORLD_WEB_DIR }),
  players = [];
try {
  const enter = async (name, width, height, lamp) => {
    const guest = await f.server.create(name);
    const story = { choices: [lamp > 2 ? 1 : 0, 0, 0, 0, 0, lamp % 2 === 1 ? 0 : 1], lamp, oath: 'later' };
    const heritage = {
      keeps: [0, 1, 2],
      fire: true,
      stone: { period: '2026-08', mode: 'story', at: 1, ticks: 1242, hits: 1, pair: ['slash', 'crush'], set: 0 },
    };
    await f.db.connection.query(
      "UPDATE world_character SET hero=jsonb_set(jsonb_set(jsonb_set(hero,'{journey,story}', (hero#>'{journey,story}')||$1::jsonb),'{journey,heritage}', (hero#>'{journey,heritage}')||$2::jsonb),'{journey,school,best}','[null,null,null,1100]') WHERE id=$3",
      [story, heritage, guest.id],
    );
    const p = await f.play(guest, { width, height, touch: true });
    p.page.setDefaultTimeout(7000);
    p.btn = (name) => p.page.getByRole('button', { name, exact: true });
    p.tap = (name) => p.btn(name).tap();
    p.snap = async (tag) => {
      await wait(440);
      await p.shot('memories-' + tag);
    };
    p.enter = async () => {
      await p.page.locator('.rank__name').tap();
      await p.tap('Hồi tưởng');
    };
    players.push(p);
    return p;
  };
  const a = await enter('Trà', 844, 390, 1);
  await a.snap('boat');
  const b = await enter('Sơn', 568, 320, 4);
  await b.snap('bell');
  await a.enter();
  await a.snap('list');
  await a.tap('Thắp đèn hồi đá');
  await until(() => a.hero.journey.heritage.keeps.includes(3));
  await a.tap('Kỷ lục');
  await a.snap('score');
  assert.match(await a.page.locator('.settings__part').innerText(), /20.7 giây/);
  await a.tap('Bến nhà');
  await a.tap('Đặt Đá vọng');
  await until(() => a.hero.journey.heritage.display === 3);
  await wait(1020);
  await a.tap('Ghi lời truyền');
  await until(() => a.hero.journey.heritage.echo);
  await a.page.keyboard.press('Escape');
  await a.page.keyboard.press('Escape');
  await a.snap('shelf');
  await b.enter();
  await b.tap('Bến nhà');
  await b.snap('small');
  assert.equal(b.hero.journey.heritage.display, undefined);
  assert.equal(b.hero.journey.heritage.keeps.length, 3);
  assert.equal(b.hero.journey.story.lamp, 4);
  assert.equal(a.hero.journey.story.lamp, 1);
  console.log('Two personal dock endings, monthly record and persistent trophy OK');
} catch (e) {
  for (const p of players) {
    console.log(p.messages.slice(-4));
    await p.shot('memories-error-' + p.me).catch(() => {});
  }
  throw e;
} finally {
  await f.stop();
}
