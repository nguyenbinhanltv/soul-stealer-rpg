/** A guild war from the sign-up to the result, played by four people in four browser windows. */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
const mixed = process.argv.includes('--classes');
const callings = ['sword', 'seal', 'fist', 'seal'];
const f = await launch({ features: 'all', provider: mixed ? { WORLD_AREA_PREVIEW: 'shore,lake' } : undefined }),
  players = [];
try {
  const db = f.db.connection,
    day = 86400000;
  const enter = async (name, width, height, i) => {
    const acc = await f.server.create(name, { x: i - 2, z: 73 }, ['lake', 'ferry']);
    await db.query('UPDATE world_character SET hero=hero||$2::jsonb WHERE id=$1', [
      acc.id, { linked: true, ...(mixed && { calling: callings[i] }) },
    ]);
    return { acc, width, height };
  };
  const people = [];
  for (const [i, [name, w, h]] of [
    ['Vân', 844, 390],
    ['Lam', 1200, 720],
    ['Đông', 568, 320],
    ['Tùng', 844, 390],
  ].entries())
    people.push(await enter(name, w, h, i));
  const guilds = ['Hội Trúc', 'Hội Sen'].map((name, side) => {
    const members = people.slice(side * 2, side * 2 + 2).map(({ acc }, i) => ({
      id: acc.id,
      name: ['Vân', 'Lam', 'Đông', 'Tùng'][side * 2 + i],
      rank: i ? 1 : 3,
      since: Date.now() - 9 * day,
      points: 0,
    }));
    return {
      id: randomUUID(),
      name,
      crest: side,
      owner: members[0].id,
      active: Date.now(),
      members,
      requests: [],
      invited: [],
      log: [],
      message: 0,
      points: 0,
      stage: 0,
      flags: 0,
    };
  });
  for (const g of guilds)
    for (const m of g.members)
      await db.query("UPDATE world_character SET hero=jsonb_set(hero,'{journey,friends,guild}',$1) WHERE id=$2", [
        { id: g.id, name: g.name, rank: m.rank, crest: g.crest },
        m.id,
      ]);
  await db.query("UPDATE world_hall SET state=jsonb_set(state,'{guilds}',$1)", [JSON.stringify(guilds)]);
  await Promise.all(
    people.map(async ({ acc, width, height }, i) => {
      const p = await f.play(acc, { touch: true, width, height });
      p.page.setDefaultTimeout(8000);
      p.tap = (name) => p.page.getByRole('button', { name, exact: true }).first().tap();
      p.war = async () => {
        await p.tap('Đồng hành');
        await p.tap('Tranh đèn');
        await p.tap('Chiến bang');
      };
      p.close = async () => {
        const panel = p.page.locator('.world-panel');
        for (let tries = 0; await panel.isVisible(); tries++) {
          assert(tries < 10, 'The page does not close');
          // The last page fades out and takes no more taps, and one on the way back stays.
          await panel
            .locator('.settings__foot button')
            .tap({ timeout: 1000 })
            .catch(() => {});
          await panel.waitFor({ state: 'detached', timeout: 700 }).catch(() => {});
        }
      };
      players[i] = p;
    }),
  );
  const [a, b, c, d] = players;
  // The shortest appointment is five minutes, so the test writes one that is due soon.
  const war = {
    id: randomUUID(),
    guilds: guilds.map((g) => g.id),
    names: guilds.map((g) => g.name),
    at: Date.now() + 14000,
    squads: [[], []],
    confirmed: true,
  };
  await db.query("UPDATE world_hall SET state=jsonb_set(state,'{wars}',$1)", [JSON.stringify([war])]);
  for (const p of players) {
    await p.war();
    await p.tap('Cập nhật lịch');
    await p.tap('Đăng ký thi đấu');
    await until(() => p.hero.journey.record.banner, 'not signed');
  }
  await c.shot('war-signed');
  await until(() => Date.now() > war.at + 500, 'time', 20000);
  for (const p of players) {
    await p.close();
    await p.war();
    if (p === d) await d.shot('war-ready');
    await p.tap('Sẵn sàng giữ đèn');
  }
  await until(() => players.every((p) => p.frame.duel?.war), 'war did not start');
  if (mixed) {
    for (const [i, p] of players.entries()) {
      assert(p.frame.areaPreview);
      assert.equal(p.self.calling ?? 'sword', callings[i]);
      assert.equal(p.self.max, 300);
    }
  }
  for (const p of players) await p.close();
  await until(() => a.frame.duel.count === 0, 'start', 9000);
  // Only the first guild walks to its lamp. The other one stays where nothing counts.
  const lamp = a.frame.duel.lights[0];
  await a.page.keyboard.down('d');
  // The lamp counts whoever stands within three metres of it, on both axes together.
  await until(() => Math.hypot(a.self.x - lamp.x, a.self.z - lamp.z) < 2.6, 'lamp not reached', 6000, 16);
  await a.page.keyboard.up('d');
  await until(() => a.frame.duel.score[0] > 0, 'no point', 15000);
  await Promise.all([a.shot('war-lamp'), c.shot('war-lamp-568'), d.shot('war-lamp-844')]);
  await d.page.locator('.world-track').first().tap();
  await d.tap('Bỏ cuộc');
  await until(() => players.every((p) => p.hero.journey.record.last.length === 1), 'record');
  await until(() => players.every((p) => !p.frame.duel && p.frame.online === 4), 'return to the dock');
  const hall = (await db.query('SELECT state FROM world_hall')).rows[0].state;
  assert.deepEqual(
    hall.guilds.map((g) => g.flags),
    [1, 0],
  );
  assert.ok(hall.guilds.every((g) => g.log.some((l) => l.startsWith('Giữ đèn'))));
  assert.equal(hall.wars.length, 0);
  const matches = (await db.query('SELECT detail FROM world_match')).rows;
  assert.equal(matches.length, 1);
  assert.equal(matches[0].detail.winner, 0);
  assert.equal(matches[0].detail.forfeited, d.me);
  if (mixed) {
    const { members, callings: recorded } = matches[0].detail;
    assert.deepEqual(members.map(m => callings[players.findIndex(p => p.me === m.id)]), recorded);
  }
  assert.ok(players.every((p) => !p.hero.journey.record.banner && p.hero.xp === 0));
  await b.war();
  await b.tap('Kết quả');
  await b.shot('war-result');
  console.log('Sign-up, gathering, lamp, concession and guild flag OK');
} catch (e) {
  for (const [i, p] of players.entries()) {
    if (!p) continue;
    console.log(i, p.messages.slice(-4), p.self && [p.self.x, p.self.z], p.frame?.duel?.score, p.frame?.challenge);
    await p.shot('war-error-' + i).catch(() => {});
  }
  throw e;
} finally {
  await f.stop();
}
