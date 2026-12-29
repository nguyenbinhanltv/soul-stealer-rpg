/** Plays a rift from its first second to its end in the real game: two pages, a computer and a phone, and two more hands in the same one, first
 * on the shore and then on the ice lake. Compares what the ledger wrote with what the bar showed, and leaves pictures of
 * the beginning, the middle and the end. Needs `pnpm build:world` and `pnpm build:world:web`. */
import { strict as assert } from 'node:assert';
import { setTimeout as wait } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { serve, temporaryDatabase, until } from './world-fixture.mjs';
import { launch } from './world-browser.mjs';
import { read } from './world-bots.mjs';
import { HZ, key } from '../../src/world/protocol.ts';
import { camps, distance, offset, toward, winterCamps } from '../../src/world/shore.ts';

const { values } = parseArgs({ options: { area: { type: 'string', default: 'shore,lake' }, lang: { type: 'string', default: 'vi' } } });
process.env.WORLD_AREA_PREVIEW ??= 'shore,lake';
if (values.lang !== 'vi') process.env.HK_TRY = 'languages';
const features = 'all',
  sizes = [
    ['desk', { width: 1280, height: 720 }],
    ['phone', { width: 844, height: 390, touch: true }],
  ];
const sites = { shore: camps[0], lake: winterCamps[1] };

const db = await temporaryDatabase();
const before = await serve(db, { features });
const guests = {};
const done = ['shrine', 'gate', 'lamp', 'lake'];
for (const area of values.area.split(',')) {
  const come = (names, r) =>
    Promise.all(names.map((name, i) => before.create(name + ' ' + area, { area, ...offset(sites[area], i * 2, r) }, done)));
  guests[area] = { pair: await come(['An', 'Mơ'], 15), more: await come(['Lan', 'Trúc'], 6) };
}
await before.stop();
await db.connection.query(`UPDATE world_character SET hero=hero || '{"xp":24000,"rootKnown":true}'::jsonb`);
// The last one was ten minutes ago, so the next one is due as soon as somebody fights.
const last = { camp: 0, began: -600 * HZ, over: -540 * HZ, step: 0, felled: 0, need: 8, hands: {}, got: {} };
const { rowCount } = await db.connection.query(`UPDATE world_region SET state=state || jsonb_build_object('rift',$1::jsonb)`, [last]);
assert.equal(rowCount, 2, 'No region was saved');

const world = await launch({ database: db, features });
const keys = { '1,0': ['KeyD'], '-1,0': ['KeyA'], '0,1': ['KeyS'], '0,-1': ['KeyW'] };
/** One of the two who help: guards on time, for it answers every frame. */
function help(hand, i, center) {
  const me = hand.mePose,
    { tick, cast } = hand.frame,
    foes = [...hand.slots.values()].filter((a) => a.hp > 0 && a.kind !== 'ronin' && a.kind !== 'dummy' && distance(a, center) < 13);
  hand.keys = 0;
  if (!me || !foes.length) return { x: 0, z: 0 };
  const foe = foes.sort((a, b) => distance(a, me) - distance(b, me))[0],
    d = distance(foe, me),
    struck = foes.some((a) => a.warn >= tick && a.warn - tick < 10);
  hand.keys = struck || cast || d > 4 ? key.slash : key.cast;
  const way = d > 1.5 ? toward(me, foe) : undefined;
  return way === undefined ? { x: 0, z: 0 } : { x: Math.sin(way), z: Math.cos(way) };
}
/** Runs to the next foe, strikes, and guards on time as far as the way through the page allows. */
async function fight(player, center) {
  const { page } = player;
  let held = [];
  while (!player.done) {
    const me = player.self,
      foes = [...player.slots.values()].filter((a) => a.hp > 0 && a.kind !== 'ronin' && a.kind !== 'dummy' && distance(a, center) < 13);
    // The keys arrive too late for many a guard. Whoever is hurt waits outside the line, for the pictures.
    player.hurt ||= !!me && me.hp < me.max * 0.6;
    const foe = me && !player.hurt && foes.sort((a, b) => distance(a, me) - distance(b, me))[0],
      to = foe || (player.hurt ? offset(center, me ? toward(center, me) : 0, 16) : center),
      d = me ? distance(to, me) : 0;
    const want = [];
    if (d > (foe ? 1.5 : player.hurt ? 1 : 3)) {
      const x = (to.x - me.x) / d,
        z = (to.z - me.z) / d;
      if (Math.abs(x) > 0.38) want.push(...keys[Math.sign(x) + ',0']);
      if (Math.abs(z) > 0.38) want.push(...keys['0,' + Math.sign(z)]);
    }
    for (const k of held.filter((k) => !want.includes(k))) await page.keyboard.up(k);
    for (const k of want.filter((k) => !held.includes(k))) await page.keyboard.down(k);
    held = want;
    const { tick } = player.frame,
      struck = foes.some((a) => a.warn >= tick && a.warn - tick < 12 && distance(a, me) < 5);
    if (struck || (foe && d < 3)) await page.keyboard.press('KeyJ');
    await wait(40);
  }
  for (const k of held) await page.keyboard.up(k);
}
try {
  for (const [area, { pair, more }] of Object.entries(guests)) {
    const players = [],
      hands = [];
    for (const [i, guest] of pair.entries())
      players.push(
        await world.play(guest, {
          ...sizes[i][1],
          prepare: (page) => 
            page.addInitScript((language) => {
              if (location.protocol === 'http:') localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { language } }));
            }, values.lang),
        }),
      );
    const shots = (name) => Promise.all(players.map((p, i) => p.shot('rift-' + area + '-' + sizes[i][0] + '-' + name)));
    const best = players.map(() => 0);
    players.forEach((p, i) => (p.onFrame = (m) => (best[i] = Math.max(best[i], m.rift?.got ?? 0))));
    // They come once both pages stand there, or the first pictures would be late.
    for (const [i, guest] of more.entries()) {
      const hand = await world.server.connect(guest, read);
      hands.push(hand);
      hand.camp = 0;
      hand.timer = setInterval(() => {
        const { x, z } = help(hand, i, sites[area]);
        hand.send({ op: 'input', data: { x, z, keys: hand.keys } });
      }, 50);
    }
    const fights = players.map((p) => fight(p, sites[area]));
    await until(() => players.every((p) => p.frame?.rift?.need), 'No rift opened', 40000);
    const { camp, need } = players[0].frame.rift;
    assert.deepEqual(sites[area], { shore: camps, lake: winterCamps }[area][camp], 'It opened at another camp');
    await wait(1600);
    await shots('begins');
    const view = () => players[0].frame.rift;
    await until(() => !view() || view().got > 1 || view().left < 30, 'The bar stands still', 40000);
    await shots('middle');
    await players[0].page.keyboard.press('KeyR');
    await wait(700);
    await players[0].shot('rift-' + area + '-desk-map');
    await players[0].page.keyboard.press('Escape');
    await until(() => !view() || view().left === 0, 'It does not end', 70000);
    await wait(300);
    await shots('end');
    for (const p of players) p.done = true;
    await Promise.all(fights);
    await until(() => players.every((p) => !p.frame.rift), 'Its line stays', 12000);
    // Every prize that the page showed is in the ledger, once.
    for (const [i, guest] of pair.entries()) {
      const { rows } = await db.connection.query(
        `SELECT source,message FROM world_receipt WHERE character_id=$1 AND command='rift' ORDER BY revision`,
        [guest.id],
      );
      console.log(area, sizes[i][0], { camp, need, shown: best[i], written: rows.map((r) => r.message) });
      assert.equal(rows.length, best[i], 'The ledger says something else than the bar');
      assert.equal(new Set(rows.map((r) => r.source)).size, rows.length);
    }
    for (const p of players) await p.context.close();
    for (const hand of hands) {
      clearInterval(hand.timer);
      hand.ws.close();
    }
  }
} finally {
  await world.stop();
}
