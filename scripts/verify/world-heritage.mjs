import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { has } from './world-sets.mjs';
// While guilds are closed nobody sees what one of them has built, and it stays in their books.
const built = (...works) => (has('guild') ? works : []);
const f = await launch({ features: 'all' }),
  players = [];
try {
  /** Everybody gets a guild of their own with this many finished works, or none at all. */
  const enter = async (name, width, height, lamp, stage) => {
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
    if (stage !== undefined) {
      const now = Date.now(),
        member = { id: guest.id, name, rank: 3, since: now, points: 0 },
        guild = { id: randomUUID(), name: 'Hội ' + name, crest: stage, owner: guest.id, active: now, stage };
      Object.assign(guild, { members: [member], requests: [], invited: [], log: [], message: 0, points: 0, flags: 0 });
      await f.db.connection.query(
        "UPDATE world_character SET hero=jsonb_set(hero,'{journey,friends,guild}',$1) WHERE id=$2",
        [{ id: guild.id, rank: 3, since: now, crest: guild.crest, stage }, guest.id],
      );
      await f.db.connection.query(
        "UPDATE world_hall SET state=jsonb_set(state,'{guilds}',(state->'guilds')||$1::jsonb)",
        [JSON.stringify([guild])],
      );
    }
    // The lobby rewrites the address on the way into the world. Its own game stays without the test interface.
    const prepare = (page) =>
      page.addInitScript(() => {
        const replace = history.replaceState.bind(history);
        history.replaceState = (data, title, url) => replace(data, title, url === '?world' ? '?world&automation' : url);
      });
    const p = await f.play(guest, { width, height, touch: true, prepare });
    p.page.setDefaultTimeout(7000);
    p.btn = (name) => p.page.getByRole('button', { name, exact: true });
    p.tap = (name) => p.btn(name).tap();
    p.snap = async (tag) => {
      await wait(440);
      await p.shot('memories-' + tag);
    };
    p.seen = () => until(() => p.page.evaluate(() => window.__HON_KIEM__?.world.seen()), 'no world drawn yet');
    p.enter = async () => {
      await p.page.locator('.rank__name').tap();
      await p.tap('Hồi tưởng');
    };
    players.push(p);
    return p;
  };
  /** Two players at one spot of the dock, each with their own wick, ending and guild works and the same people. */
  const compare = async (pair, expected) => {
    await until(
      () => pair.every((p) => pair.every((other) => [...p.slots.values()].some((actor) => actor.id === other.me))),
      'the two do not stand together',
    );
    const seen = await Promise.all(pair.map((p) => p.seen()));
    assert.deepEqual(
      seen.map(({ wick, epilogue, works }) => ({ wick, epilogue, works })),
      expected,
    );
    assert(seen[0].people.includes('tam'));
    assert.deepEqual(seen[0].people, seen[1].people);
  };
  const a = await enter('Trà', 844, 390, 1, 3);
  await a.snap('boat');
  const b = await enter('Sơn', 568, 320, 4);
  await b.snap('bell');
  await compare(
    [a, b],
    [
      { wick: ['bridge lights'], epilogue: ['dock lamp', 'boat'], works: built('Nhà đèn', 'Cột cờ', 'Bia lưu danh') },
      { wick: ['iron handle'], epilogue: ['forge bell', 'dock bell'], works: [] },
    ],
  );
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
  // The other two endings, and the works of two guilds that are not done yet.
  for (const p of players.splice(0)) await p.context.close();
  const c = await enter('Mai', 390, 844, 2, 1),
    d = await enter('Khê', 1200, 720, 3, 2);
  await c.snap('works-1');
  await d.snap('works-2');
  await compare(
    [c, d],
    [
      { wick: ['bridge lights'], epilogue: ['dock lamp', 'dock bell'], works: built('Nhà đèn') },
      { wick: ['iron handle'], epilogue: ['forge bell', 'boat'], works: built('Nhà đèn', 'Cột cờ') },
    ],
  );
  console.log('Four personal dock endings, two wicks, guild works for members, monthly record and persistent trophy OK');
} catch (e) {
  for (const p of players) {
    console.log(p.messages.slice(-4));
    await p.shot('memories-error-' + p.me).catch(() => {});
  }
  throw e;
} finally {
  await f.stop();
}
