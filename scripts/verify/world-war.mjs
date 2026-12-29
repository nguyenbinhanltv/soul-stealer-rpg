/** A guild war from the invitation to the result, played by five people in five browser windows, everything through the
 * pages. The shortest appointment is five minutes and a half lasts as long, so this script builds a server of its own
 * with shorter times into artifacts/world-war. The released server has no switch for that. */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { build } from 'vite';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
const mixed = process.argv.includes('--classes');
const callings = ['sword', 'seal', 'fist', 'seal', 'fist'];
/** The server as it is in the sources, with these numbers and nothing else changed. */
const quick = [
  ['src/world/versus.ts', 'half: 300, rest: 30, extra: 60', 'half: 24, rest: 20, extra: 60'],
  ['server/world/lanternWars.ts', 'at: now + Number(n) * 60000', 'at: now + Number(n) * 10000'],
];
const left = new Set(quick.map(([file]) => file));
await build({
  configFile: false,
  publicDir: false,
  logLevel: 'warn',
  plugins: [
    {
      name: 'quick-war',
      enforce: 'pre',
      transform(code, id) {
        const [file, from, to] = quick.find(([file]) => id.endsWith('/' + file)) ?? [];
        if (!file) return;
        assert.equal(code.split(from).length, 2, 'The time to shorten has moved in ' + file);
        left.delete(file);
        return { code: code.replace(from, to), map: null };
      },
    },
  ],
  build: {
    ssr: 'server/world/main.ts',
    target: 'node24',
    outDir: 'artifacts/world-war',
    emptyOutDir: true,
    rollupOptions: { output: { entryFileNames: 'main.mjs' } },
  },
});
assert.equal(left.size, 0, 'Not every time was shortened');
if (process.argv.includes('--build')) process.exit();
const f = await launch({
  features: 'all',
  serverBundle: 'artifacts/world-war/main.mjs',
  provider: mixed ? { WORLD_AREA_PREVIEW: 'shore,lake' } : undefined,
}),
  players = [];
try {
  const db = f.db.connection,
    day = 86400000;
  const people = [];
  for (const [i, [name, width, height, side, rank]] of [
    ['Vân', 844, 390, 0, 3],
    ['Lam', 1200, 720, 0, 1],
    ['Đông', 568, 320, 1, 3],
    ['Tùng', 844, 390, 1, 1],
    ['Nhi', 568, 320, 0, 1],
  ].entries()) {
    const acc = await f.server.create(name, { x: i - 2, z: 73 }, ['lake', 'ferry']);
    await db.query('UPDATE world_character SET hero=hero||$2::jsonb WHERE id=$1', [
      acc.id, { linked: true, ...(mixed && { calling: callings[i] }) },
    ]);
    people.push({ acc, name, width, height, side, rank });
  }
  // Only the past is written into the database, two guilds whose people have been in them for more than 72 hours.
  const guilds = ['Hội Trúc', 'Hội Sen'].map((name, side) => {
    const members = people
      .filter((p) => p.side === side)
      .map((p) => ({ id: p.acc.id, name: p.name, rank: p.rank, since: Date.now() - 9 * day, points: 0 }));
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
        { id: g.id, name: g.name, rank: m.rank, since: m.since, crest: g.crest },
        m.id,
      ]);
  await db.query("UPDATE world_hall SET state=jsonb_set(state,'{guilds}',$1)", [JSON.stringify(guilds)]);
  const hall = async () => (await db.query('SELECT state FROM world_hall')).rows[0].state;
  await Promise.all(
    people.map(async ({ acc, width, height }, i) => {
      const p = await f.play(acc, { touch: true, width, height });
      p.page.setDefaultTimeout(12000);
      p.tap = (name) => p.page.getByRole('button', { name, exact: true }).first().tap();
      p.sees = (text) => p.page.locator('.world-panel').getByText(text).first().waitFor();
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
  const [a, b, c, d, e] = players,
    four = players.slice(0, 4);
  await a.war();
  await a.tap('Hẹn Hội Sen');
  await a.sees('Hội Trúc – Hội Sen');
  await c.war();
  await c.tap('Nhận lịch đấu');
  const war = await until(async () => (await hall()).wars.find((w) => w.confirmed), 'not accepted');
  await Promise.all(
    players.map(async (p) => {
      if (p !== a && p !== c) await p.war();
      await wait(1050);
      await p.tap('Cập nhật lịch');
      await p.tap(p === e ? 'Đăng ký thay người' : 'Đăng ký thi đấu');
      await p.page.getByRole('button', { name: 'Rút đăng ký', exact: true }).waitFor();
    }),
  );
  assert(four.every((p) => p.hero.journey.record.banner));
  assert.deepEqual((await hall()).wars[0].subs, [e.me, null]);
  await wait(1050);
  await e.tap('Cập nhật lịch');
  await Promise.all([c.shot('war-signed'), e.shot('war-signed-sub')]);
  assert(Date.now() < war.at, 'Too slow for the shortened appointment');
  await until(() => Date.now() > war.at + 500, 'time', 60000);
  await Promise.all(
    four.map(async (p) => {
      await p.close();
      await p.war();
      if (p === d) await d.shot('war-ready');
      await p.tap('Sẵn sàng giữ đèn');
    }),
  );
  await until(() => four.every((p) => p.frame.duel?.war), 'war did not start');
  if (mixed) {
    for (const [i, p] of four.entries()) {
      assert(p.frame.areaPreview);
      assert.equal(p.self.calling ?? 'sword', callings[i]);
      assert.equal(p.self.max, 300);
    }
  }
  for (const p of four) await p.close();
  await until(() => a.frame.duel.count === 0, 'start', 9000);
  // Only the first guild walks to its lamp. The other one stays where nothing counts.
  const lamp = a.frame.duel.lights[0];
  await a.page.keyboard.down('d');
  // The lamp counts whoever stands within three metres of it, on both axes together.
  await until(() => Math.hypot(a.self.x - lamp.x, a.self.z - lamp.z) < 2.6, 'lamp not reached', 6000, 16);
  await a.page.keyboard.up('d');
  await until(() => a.frame.duel.score[0] > 0, 'no point', 15000);
  const [before] = a.frame.duel.score;
  await Promise.all([a.shot('war-lamp'), c.shot('war-lamp-568'), d.shot('war-lamp-844')]);
  // Whoever stands ready comes in during the break, when somebody leaves them the place.
  await e.close();
  await e.war();
  await e.tap('Đứng chờ thay người');
  await e.sees('Đang chờ vào sân');
  await e.shot('war-bench');
  await until(() => b.frame.duel.rest, 'no break', 30000);
  await b.page.locator('.world-track').first().tap();
  await b.tap('Nhường chỗ cho Nhi');
  await b.shot('war-break');
  await b.tap('Xác nhận nhường chỗ');
  await until(() => e.frame.duel?.war && !b.frame.duel, 'no substitution');
  assert(e.frame.duel.score[0] >= before);
  if (mixed) {
    assert(e.frame.areaPreview);
    assert.equal(e.self.calling, callings[4]);
    assert.equal(e.self.max, 300);
  }
  await e.close();
  await until(() => !a.frame.duel.rest, 'second half', 25000);
  await e.shot('war-second-half');
  await d.page.locator('.world-track').first().tap();
  await d.tap('Bỏ cuộc');
  await d.shot('war-concede');
  await d.tap('Xác nhận bỏ cuộc');
  await until(() => players.every((p) => p.hero.journey.record.last.length === 1), 'record');
  await until(() => players.every((p) => !p.frame.duel && p.frame.online === 5), 'return to the dock');
  const state = await hall();
  assert.deepEqual(
    state.guilds.map((g) => g.flags),
    [1, 0],
  );
  assert.ok(state.guilds.every((g) => g.log.some((l) => l.startsWith('Giữ đèn'))));
  assert.equal(state.wars.length, 0);
  const matches = (await db.query('SELECT detail FROM world_match')).rows;
  assert.equal(matches.length, 1);
  assert.equal(matches[0].detail.winner, 0);
  assert.equal(matches[0].detail.forfeited, d.me);
  if (mixed) {
    assert.equal(matches[0].detail.subs[0].calling, callings[4]);
    const { members, callings: recorded } = matches[0].detail;
    assert.deepEqual(members.map(m => callings[players.findIndex(p => p.me === m.id)]), recorded);
  }
  assert.deepEqual(
    matches[0].detail.subs.map((p) => p.id),
    [e.me],
  );
  assert.ok(players.every((p) => !p.hero.journey.record.banner && p.hero.xp === 0));
  await b.close();
  await b.war();
  await b.tap('Kết quả');
  await b.shot('war-result');
  console.log('Invitation, sign-up, gathering, lamp, substitute in the break, concession and guild flag OK');
} catch (e) {
  for (const [i, p] of players.entries()) {
    if (!p) continue;
    console.log(i, p.messages.slice(-4), p.self && [p.self.x, p.self.z], p.frame?.duel, p.frame?.challenge);
    await p.shot('war-error-' + i).catch(() => {});
  }
  throw e;
} finally {
  await f.stop();
}
