/** The way back of each group that opens: heroes stand in the middle of its content, the server stops, and it starts again
 * without the group. Nobody may lose anything from the books, hang in a place that is no more, or reach what is closed: each
 * tries it again on the very spot, and is refused with the words that belong to it. Then the group opens once more and
 * everybody goes on. With the ground come two in the middle of a match, two accounts with codes and a Tower of their own, and
 * the only change of the tables. A name or two pick the groups: `world-back.mjs arts pets`. */
import { strict as assert } from 'node:assert';
import { randomUUID } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { isDeepStrictEqual } from 'node:util';
import { serve, temporaryDatabase, until } from './world-fixture.mjs';
import { read } from './world-bots.mjs';
import { startProvider } from './world-provider.mjs';
import { groups, setOf } from './world-sets.mjs';
import { distance, places } from '../../src/world/shore.ts';

/** What the public server has had since the first release, which is where the first group goes back to. */
const before = 'realm,classes';
const asked = process.argv.slice(2);
assert(asked.every((name) => groups.includes(name)), 'There are ' + groups.join(', '));
const beside = (point, d = 1.2) => ({ area: 'shore', x: point.x, z: point.z + d });
const dock = beside(places.dock),
  dummy = beside(places.dummy);
/** Somebody far on the road: every quest on this side of the content, blades that are mastered, both slots. */
const grown = (h, calling = 'sword') => {
  Object.assign(h, { xp: 48000, ash: 5000, linked: true, rootKnown: true, calling, worn: calling });
  h.owned = [...new Set([...h.owned, 'link', 'anchor', 'form'])];
  for (const key of Object.keys(h.mastery)) h.mastery[key] = 960;
  h.quests = ['shrine', 'bridge', 'bamboo', 'gate', 'ferry', 'lake', 'warden', 'test-slash', 'test-pierce', 'test-crush'];
  h.journey.book.passed = 3;
  // The server gives these for the tu vi as soon as somebody signs in.
  h.journey.bench.issued = Math.floor((h.xp - 1200) / 100);
};
const told = (h, n) => Object.assign(h.journey.story, { choices: Array(n).fill(0), read: 2, ...(n > 3 && { oath: 'boat' }) });

/** For each group its heroes: where they stand, what is in their books, the commands that lead into the content, and how a
 * frame shows that they are in it. `shut` is what the server has to refuse once the group is closed, and `refused` what it
 * says then. Some of these words are also for somebody who stands elsewhere, so each asks where it worked before. Whoever was
 * `led` away hears that it is closed wherever he is. */
const cases = {
  ground: [
    {
      name: 'Lò Rèn',
      at: beside(places.forge),
      book: (h) => {
        grown(h);
        h.owned.push('sun', 'coal');
        Object.assign(h.presets[h.active], { weapon: 'sun', charm: 'coal' });
      },
      into: ['path:shop:buy:reed:5', 'path:relic:take:leaf'],
      inside: (_, h) => !!h.journey.bench?.supply.reed && h.journey.relics.own.includes('leaf'),
      later: (h) => h.journey.bench.items.forEach((it) => (it.level = 5)),
      shut: 'path:shop:buy:reed:5',
      refused: 'Thao tác không hợp lệ',
      again: ['path:relic:wear:leaf'],
      resumed: (_, h) => h.presets[h.active].robe === 'leaf' && h.journey.bench.items.every((it) => it.level === 5),
    },
    // They have found each other and are in the first round when the server stops. One of them has signed in.
    ...['Trên Sàn', 'Đối Thủ'].map((name, i) => ({
      name,
      at: { ...dock, x: dock.x + i },
      account: ['river'][i],
      arena: true,
      book: (h) => grown(h),
      into: ['vs:open:slash:desk'],
      inside: (f) => !!f.duel,
      shut: 'vs:open:slash:desk',
      refused: 'Cần tài khoản đã liên kết, ở trong bãi, xuống thú và hết bảo hộ',
    })),
  ],
  story: [
    {
      name: 'Kể Chuyện',
      at: dock,
      book: (h) => told(h, 1),
      into: ['path:story:pin:story', 'walk:shrine'],
      inside: (f) => !!f.walking,
      shut: 'walk:shrine',
      refused: 'Chưa mở dẫn đường',
      led: true,
    },
  ],
  people: [
    {
      name: 'Mượn Kiếm',
      at: dummy,
      book: (h) => {
        grown(h);
        told(h, 2);
        h.journey.heritage.keeps = [0, 1];
        h.journey.school.best = [900, null, null, null];
      },
      into: ['study:1'],
      inside: (f) => !!f.practice,
      shut: 'study:1',
      refused: 'Tạm dừng truyền dạy',
    },
    {
      name: 'Bến Nhà',
      at: dock,
      book: (h) => {
        grown(h);
        told(h, 6);
        Object.assign(h.journey.story, { lamp: 1 });
        h.journey.heritage.keeps = [0, 1, 2, 3];
      },
      into: ['path:memory:show:3', 'path:memory:lamp:0'],
      inside: (_, h) => h.journey.heritage.display === 3 && h.journey.heritage.lamps === 1,
      shut: 'path:memory:show:0',
      refused: 'Chưa mở Bến nhà',
      again: ['path:memory:show:0'],
      resumed: (_, h) => h.journey.heritage.display === 0 && h.journey.heritage.lamps === 1,
    },
  ],
  runs: [
    {
      name: 'Giữa Lò',
      at: dock,
      book: (h) => grown(h),
      into: ['run:kiln:0:solo:lead:vi'],
      inside: (f) => f.run?.kind === 'kiln',
      // The first guardian has fallen, so the second is where the ticket goes on.
      later: (h) => {
        h.journey.runs.tickets.kiln.step = 1;
        h.journey.relics.won = [0];
      },
      shut: 'run:kiln:0:solo:lead:vi',
      refused: 'Chưa mở phụ bản',
      resumed: (f, h) => f.run?.kind === 'kiln' && h.journey.runs.tickets.kiln.step === 1,
    },
  ],
  arts: [
    {
      name: 'Trấn Giữ',
      at: dock,
      book: (h) => {
        grown(h, 'seal');
        Object.assign(h.journey.arts, { lessons: { body: 0, breath: 0, ward: 3 }, used: ['ward'] });
        h.journey.arts.kits[h.active] = { art: 'ward', alternate: false };
      },
      into: ['ward:dock'],
      inside: (f) => !!f.ward,
      shut: 'ward:dock',
      refused: 'Cần Trấn Lộ và một cọc ở gần',
    },
    {
      name: 'Học Nghệ',
      at: dummy,
      book: (h) => {
        grown(h, 'fist');
        h.journey.arts.lessons.body = 1;
        h.journey.arts.trial = undefined;
      },
      into: ['study:art:body:1'],
      inside: (f) => !!f.practice?.scene,
      shut: 'study:art:body:1',
      refused: 'Môn này đang tạm nghỉ',
    },
  ],
  pets: [
    {
      name: 'Trên Yên',
      at: dock,
      book: (h) => {
        grown(h);
        told(h, 4);
        Object.assign(h.journey.stable, { owned: ['horse', 'deer', 'fox'], mount: 'horse', pet: 'fox', footsteps: true });
        h.journey.stable.trips.fox = 4;
      },
      into: ['ride'],
      inside: (f) => !!f.riding,
      shut: 'ride',
      refused: 'Đến đường lớn, ngoài giao tranh để lên thú',
    },
    {
      name: 'Tự Săn',
      at: dock,
      book: (h) => {
        grown(h);
        told(h, 1);
        h.journey.hunt.known = [0, 1, 2, 3, 4, 6, 7, 8];
      },
      into: ['trip:10:40:12:1:1:none:0:0,1'],
      inside: (f) => !!f.trip,
      shut: 'trip:10:40:12:1:1:none:0:0,1',
      refused: 'Chưa mở tự săn',
      led: true,
    },
  ],
  hunts: [
    {
      name: 'Trong Ải',
      at: dock,
      book: (h) => grown(h),
      into: ['run:hunt:0:solo'],
      inside: (f) => f.run?.kind === 'hunt' || !!f.run?.hunt,
      shut: 'run:hunt:0:solo',
      refused: 'Chưa mở ải săn',
    },
    {
      name: 'Vực Rồng',
      at: dock,
      book: (h) => {
        grown(h);
        h.quests.push('kiln', 'palace');
      },
      into: ['run:dragon:0:solo:lead:vi'],
      inside: (f) => f.run?.kind === 'dragon',
      shut: 'run:dragon:0:solo:lead:vi',
      refused: 'Chưa mở phụ bản này',
    },
  ],
};

const provider = await startProvider(),
  db = await temporaryDatabase();
const sql = async (text, values) => (await db.connection.query(text, values)).rows;
const stored = async (id) => (await sql('SELECT hero,place FROM world_character WHERE id=$1', [id]))[0];
const start = (features) => {
  // The fixture takes this one before what a check asks for.
  process.env.HK_FEATURES = features;
  return serve(db, { provider: provider.settings });
};
/** Every column and every index there is. */
const shape = async () =>
  (
    await sql(`SELECT table_name||'.'||column_name AS name FROM information_schema.columns WHERE table_schema='public'
      UNION SELECT 'index '||indexname FROM pg_indexes WHERE schemaname='public' ORDER BY 1`)
  ).map(({ name }) => name);
/** The tables of the Tower on the account come with the first start that has `account` (docs/mmorpg/operations.md, "Mở nhóm"). */
const brought = { ground: ['world_settings', 'world_tower', 'world_tower_import', 'world_tower_link', 'world_tower_run'] };
/** All that is written of somebody, without the list of what is open today. */
const books = ({ version: _, journey: { features: __, active: ___, ...journey }, ...hero }) => ({ ...hero, journey });
const differs = (a, b, at = '') =>
  isDeepStrictEqual(a, b)
    ? []
    : a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a)
      ? [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => differs(a[k], b[k], at + '/' + k))
      : [at + ': ' + JSON.stringify(a) + ' became ' + JSON.stringify(b)];
/** Neither inside anything, nor led, nor carried. */
const loose = (f) => !f.run && !f.practice && !f.trip && !f.walking && !f.riding && !f.ward && !f.lobby && !f.duel && !f.arena;
/** The page of whoever was in the arena asks for it again, open or not. */
const connect = ({ guest, arena = false }) => server.connect(guest, read, { arena });
/** All of them go in, and only then is anybody waited for: two of them need each other. */
const enter = async (heroes, commandsOf, insideOf) => {
  for (const hero of heroes) {
    const { bot } = hero;
    // A page tells the server about the keys all the time. Without that a walk and a trip stand still.
    bot.pulse ??= setInterval(() => bot.send({ op: 'input', data: { x: 0, z: 0, keys: 0 } }), 100);
    for (const command of commandsOf(hero)) {
      delete bot.message;
      bot.act(command, randomUUID());
      await wait(420);
    }
  }
  for (const hero of heroes) await until(() => insideOf(hero)(hero.bot.frame, hero.bot.hero), hero.name + ' did not get in: ' + hero.bot.message);
};

/** Through the provider and back, the way a browser goes. A guest brings his fighter into the account. */
const signIn = async (who, guest = '') => {
  provider.sub = who;
  const begun = await server.session({ action: guest ? 'link' : 'signin' }, guest),
    { headers } = await fetch(begun.body.url, { redirect: 'manual' }),
    back = new URL(headers.get('location')),
    cookie = [guest, begun.cookie].filter(Boolean).join('; ');
  await fetch(server.api + back.pathname + back.search, { redirect: 'manual', headers: { cookie: begun.cookie } });
  assert((await server.session(null, cookie)).body.pending, who + ' did not come back from the provider');
  const done = await server.session({ action: 'confirm' }, cookie);
  assert.equal(done.status, 200, who + ' could not sign in');
  return done.cookie;
};
const tower = async (cookie, order) => {
  const r = await fetch(server.api + '/world/tower', {
    method: order ? 'POST' : 'GET',
    headers: { origin: server.origin, 'Content-Type': 'application/json', cookie },
    body: order && JSON.stringify(order),
  });
  return { status: r.status, body: await r.json() };
};
/** An account with its eight codes written down and a Tower of its own. */
const settle = async (cookie, wave) => {
  const { status, body } = await server.session({ action: 'codes' }, cookie);
  assert.equal(status, 200, 'No codes');
  assert.equal((await server.session({ action: 'saved', set: body.set }, cookie)).status, 200);
  const { body: view } = await tower(cookie),
    record = { wave, points: 700 * wave, time: 45 * wave };
  const kept = await tower(cookie, { action: 'save', version: view.version, profile: { ...view.profile, record } });
  assert.deepEqual([kept.status, kept.body.profile.record], [200, record]);
};
/** All that belongs to the accounts, without the hours at which somebody was last seen. */
const accountBooks = async () => ({
  accounts: await sql('SELECT id,issuer,subject,fighter,moved FROM world_account ORDER BY subject'),
  codes: await sql('SELECT * FROM world_account_code ORDER BY 1,2'),
  towers: await sql('SELECT * FROM world_tower ORDER BY account'),
  choices: await sql('SELECT * FROM world_settings ORDER BY account'),
});

let server, built;
try {
  for (const group of groups.filter((name) => !asked.length || asked.includes(name))) {
    const open = setOf(group),
      n = groups.indexOf(group),
      shut = n ? setOf(groups[n - 1]) : before,
      heroes = cases[group];
    if (!built) {
      server = await start(shut);
      await server.stop();
      built = await shape();
    }
    server = await start(open);
    const now = await shape(),
      more = now.filter((name) => !built.includes(name)),
      tables = new Set(more.filter((name) => !name.startsWith('index ')).map((name) => name.split('.')[0]));
    assert.deepEqual(built.filter((name) => !now.includes(name)), [], group + ' has taken something from the tables');
    assert.deepEqual([...tables].sort(), brought[group] ?? [], group + ' has changed the tables');
    if (!brought[group]) assert.deepEqual(more, [], group + ' has added an index');
    built = now;
    for (const hero of heroes) {
      hero.guest = await server.create(hero.name, hero.at);
      const { hero: h } = await stored(hero.guest.id);
      hero.book(h);
      await sql('UPDATE world_character SET hero=$1 WHERE id=$2', [h, hero.guest.id]);
      if (!hero.account) continue;
      hero.guest.cookie = await signIn(hero.account, hero.guest.cookie);
      await settle(hero.guest.cookie, 14);
    }
    // Of those who have an account one has no fighter yet, and nothing but the Tower to lose.
    const signed = heroes.filter((hero) => hero.account).map(({ name, guest }) => ({ name, cookie: guest.cookie, wave: 14 }));
    if (signed.length) {
      signed.push({ name: null, cookie: await signIn('brook'), wave: 9 });
      await settle(signed[1].cookie, 9);
    }
    for (const hero of heroes) hero.bot = await connect(hero);
    await enter(heroes, (hero) => hero.into, (hero) => hero.inside);
    await wait(1200);
    for (const { name, bot, inside } of heroes) assert(inside(bot.frame, bot.hero), name + ' was not left in it');
    for (const { bot } of heroes) clearInterval(bot.pulse);
    await server.stop();
    for (const hero of heroes) {
      const { hero: h } = await stored(hero.guest.id);
      if (hero.later) {
        hero.later(h);
        await sql('UPDATE world_character SET hero=$1 WHERE id=$2', [h, hero.guest.id]);
      }
      hero.saved = books(h);
    }
    const accounts = signed.length && (await accountBooks());

    server = await start(shut);
    assert.deepEqual(await shape(), built, group + ' leaves other tables behind');
    for (const { name, cookie } of signed) {
      const { body } = await server.session(null, cookie);
      assert.deepEqual([body.name, body.account, body.tower, body.arena], [name, undefined, undefined, undefined], 'The session of ' + name);
      assert.equal((await tower(cookie)).status, 404, 'The Tower of ' + name + ' is still there');
      assert.notEqual((await server.session({ action: 'codes' }, cookie)).status, 200, name + ' still gets codes');
    }
    for (const hero of heroes) {
      const { name, saved } = hero,
        bot = await connect(hero);
      await until(() => bot.mePose && bot.frame, name + ' does not appear');
      assert.deepEqual(differs(saved, books(bot.hero)), [], name + ' lost something');
      assert(loose(bot.frame), name + ' still hangs in ' + Object.keys(bot.frame));
      assert(bot.mePose.hp > 0 && !bot.frame.dead, name + ' is dead');
      const { version } = bot.hero;
      assert(hero.led || distance(bot.mePose, hero.at) < 0.5, name + ' does not stand where he did it before');
      delete bot.message;
      bot.act(hero.shut, randomUUID());
      await until(() => bot.message, name + ' heard nothing about ' + hero.shut);
      await wait(300);
      assert(loose(bot.frame) && bot.hero.version === version, name + ' could still do ' + hero.shut);
      // Whoever leads a party reads first whom it is about.
      assert.equal(bot.message.split(' · ').at(-1), hero.refused, name + ' was refused for another reason');
      // He walks like anybody.
      const from = { ...bot.mePose };
      for (let i = 0; i < 24; i++) {
        bot.send({ op: 'input', data: { x: 1, z: 0, keys: 0 } });
        await wait(50);
      }
      bot.send({ op: 'input', data: { x: 0, z: 0, keys: 0 } });
      await until(() => distance(bot.mePose, from) > 1.5, name + ' cannot move');
    }
    await wait(300);
    await server.stop();
    for (const { name, guest, saved } of heroes)
      assert.deepEqual(differs(saved, books((await stored(guest.id)).hero)), [], name + ' lost something while it was closed');
    if (accounts) assert.deepEqual(await accountBooks(), accounts, 'An account has changed while they were closed');

    // Open again. They come back to where the content begins, and it still knows them.
    server = await start(open);
    for (const { name, cookie, wave } of signed) {
      const { body } = await server.session(null, cookie);
      assert.deepEqual([body.account.codes, body.tower.record.wave], [8, wave], 'The account of ' + name + ' came back to something else');
      assert.equal((await tower(cookie)).body.profile.record.wave, wave);
    }
    for (const hero of heroes) {
      await sql('UPDATE world_character SET place=place||$1::jsonb WHERE id=$2', [hero.at, hero.guest.id]);
      hero.bot = await connect(hero);
      assert.deepEqual(differs(hero.saved, books(hero.bot.hero)), [], hero.name + ' came back to other books');
    }
    await enter(heroes, (hero) => hero.again ?? hero.into, (hero) => hero.resumed ?? hero.inside);
    for (const hero of heroes) {
      clearInterval(hero.bot.pulse);
      console.log(group + ' · ' + hero.name + ' · ' + hero.shut + ' → ' + hero.refused);
    }
    await server.stop();
    server = undefined;
    await sql('DELETE FROM world_receipt');
  }
  console.log('Off and on again in the middle of each group: nothing lost, nobody stuck, nothing reached while closed');
} finally {
  await server?.stop().catch(() => {});
  provider.close();
  await db.dispose();
}
