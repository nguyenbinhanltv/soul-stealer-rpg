/** The way back of each group that opens: heroes stand in the middle of its content, the server stops, and it starts again
 * without the group. Nobody may lose anything from the books, hang in a place that is no more, or reach what is closed. Then
 * the group opens once more and everybody goes on. A name or two pick the groups: `world-back.mjs arts pets`. */
import { strict as assert } from 'node:assert';
import { randomUUID } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { isDeepStrictEqual } from 'node:util';
import { serve, temporaryDatabase, until } from './world-fixture.mjs';
import { read } from './world-bots.mjs';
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
 * frame shows that they are in it. `shut` is what the server has to refuse once the group is closed. */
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
      again: ['path:relic:wear:leaf'],
      resumed: (_, h) => h.presets[h.active].robe === 'leaf' && h.journey.bench.items.every((it) => it.level === 5),
    },
  ],
  story: [
    {
      name: 'Kể Chuyện',
      at: dock,
      book: (h) => told(h, 1),
      into: ['path:story:pin:story', 'walk:shrine'],
      inside: (f) => !!f.walking,
      shut: 'walk:shrine',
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
    },
  ],
};

const db = await temporaryDatabase();
const sql = async (text, values) => (await db.connection.query(text, values)).rows;
const stored = async (id) => (await sql('SELECT hero,place FROM world_character WHERE id=$1', [id]))[0];
const start = (features) => {
  // The fixture takes this one before what a check asks for.
  process.env.HK_FEATURES = features;
  return serve(db);
};
/** All that is written of somebody, without the list of what is open today. */
const books = ({ version: _, journey: { features: __, active: ___, ...journey }, ...hero }) => ({ ...hero, journey });
const differs = (a, b, at = '') =>
  isDeepStrictEqual(a, b)
    ? []
    : a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a)
      ? [...new Set([...Object.keys(a), ...Object.keys(b)])].flatMap((k) => differs(a[k], b[k], at + '/' + k))
      : [at + ': ' + JSON.stringify(a) + ' became ' + JSON.stringify(b)];
/** Neither inside anything, nor led, nor carried. */
const loose = (f) => !f.run && !f.practice && !f.trip && !f.walking && !f.riding && !f.ward && !f.lobby && !f.duel;
const enter = async (bot, { name, into }, inside, commands = into) => {
  // A page tells the server about the keys all the time. Without that a walk and a trip stand still.
  bot.pulse ??= setInterval(() => bot.send({ op: 'input', data: { x: 0, z: 0, keys: 0 } }), 100);
  for (const command of commands) {
    delete bot.message;
    bot.act(command, randomUUID());
    await wait(420);
  }
  await until(() => inside(bot.frame, bot.hero), name + ' did not get in: ' + bot.message);
};

let server;
try {
  for (const group of groups.filter((name) => !asked.length || asked.includes(name))) {
    const open = setOf(group),
      n = groups.indexOf(group),
      shut = n ? setOf(groups[n - 1]) : before,
      heroes = cases[group];
    server = await start(open);
    for (const hero of heroes) {
      hero.guest = await server.create(hero.name, hero.at);
      const { hero: h } = await stored(hero.guest.id);
      hero.book(h);
      await sql('UPDATE world_character SET hero=$1 WHERE id=$2', [h, hero.guest.id]);
    }
    for (const hero of heroes) {
      hero.bot = await server.connect(hero.guest, read);
      await enter(hero.bot, hero, hero.inside);
    }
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

    server = await start(shut);
    for (const hero of heroes) {
      const { name, guest, saved } = hero,
        bot = await server.connect(guest, read);
      await until(() => bot.mePose && bot.frame, name + ' does not appear');
      assert.deepEqual(differs(saved, books(bot.hero)), [], name + ' lost something');
      assert(loose(bot.frame), name + ' still hangs in ' + Object.keys(bot.frame));
      assert(bot.mePose.hp > 0 && !bot.frame.dead, name + ' is dead');
      // He walks and strikes like anybody.
      const from = { ...bot.mePose };
      for (let i = 0; i < 24; i++) {
        bot.send({ op: 'input', data: { x: 1, z: 0, keys: 0 } });
        await wait(50);
      }
      bot.send({ op: 'input', data: { x: 0, z: 0, keys: 0 } });
      await until(() => distance(bot.mePose, from) > 1.5, name + ' cannot move');
      const { version } = bot.hero;
      delete bot.message;
      bot.act(hero.shut, randomUUID());
      await until(() => bot.message, name + ' heard nothing about ' + hero.shut);
      await wait(300);
      assert(loose(bot.frame) && bot.hero.version === version, name + ' could still do ' + hero.shut);
      hero.refused = bot.message;
      hero.bot = bot;
    }
    await wait(300);
    await server.stop();
    for (const { name, guest, saved } of heroes)
      assert.deepEqual(differs(saved, books((await stored(guest.id)).hero)), [], name + ' lost something while it was closed');

    // Open again. They come back to where the content begins, and it still knows them.
    server = await start(open);
    for (const hero of heroes) {
      await sql('UPDATE world_character SET place=place||$1::jsonb WHERE id=$2', [hero.at, hero.guest.id]);
      const bot = await server.connect(hero.guest, read);
      assert.deepEqual(differs(hero.saved, books(bot.hero)), [], hero.name + ' came back to other books');
      await enter(bot, hero, hero.resumed ?? hero.inside, hero.again);
      clearInterval(bot.pulse);
      console.log(group + ' · ' + hero.name + ' · ' + hero.shut + ' → ' + hero.refused);
    }
    await server.stop();
    server = undefined;
    await sql('DELETE FROM world_receipt');
  }
  console.log('Off and on again in the middle of each group: nothing lost, nobody stuck, nothing reached while closed');
} finally {
  await server?.stop().catch(() => {});
  await db.dispose();
}
