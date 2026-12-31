/** Friend against friend in the arena, from asking to the result, with a round trip of 150 ms for both. One comes straight
 * from the entry and the other out of the world, and both go home afterwards. At last they meet at the ring by the lake.
 * The one at a computer has the keys of the flag `keys`, and with them the whole row of his skills. */
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';

const RTT = 150;
const loader = await createServer({ configFile: false, server: { middlewareMode: true, watch: null, hmr: false }, optimizeDeps: { noDiscovery: true } });
const [{ freshHero, recipes }, { unlock, features }, { syncBench }] = await Promise.all(
  ['build', 'journey', 'workshop'].map((name) => loader.ssrLoadModule('/src/world/' + name + '.ts')),
).finally(() => loader.close());
/** Somebody with strength from every source, so that the comparison is as long as it gets. */
const grown = (name, calling, level) => {
  const h = freshHero(name);
  Object.assign(h, { linked: true, calling, xp: 108000, rootKnown: true, owned: Object.keys(recipes) });
  unlock(h, [...features], 0);
  h.journey.book.passed = 3;
  Object.assign(h.journey.relics, { won: [0, 1, 2, 3, 4], taken: [0, 1, 2, 3, 4] });
  // The third set is another one, or there is nothing to choose from between two rounds.
  for (const p of h.presets.slice(0, 2)) Object.assign(p, { weapon: 'sun', charm: 'pearl' });
  syncBench(h);
  for (const item of h.journey.bench.items) Object.assign(item, { level, lines: [item.id === 'sun' ? 'wide' : 'light', 'plain'] });
  return h;
};
const f = await launch({ features: 'all', provider: { WORLD_ARENA_LIMIT: '2' } }),
  players = [];
/** Holds back what the page sends and what it is sent, half of the round trip each, and keeps the order. */
const far = (page) =>
  page.addInitScript((half) => {
    const Native = window.WebSocket;
    window.WebSocket = class extends Native {
      set onmessage(handler) {
        super.onmessage = (event) => setTimeout(() => handler.call(this, event), half);
      }
      send(data) {
        setTimeout(() => this.readyState === Native.OPEN && super.send(data), half);
      }
    };
  }, RTT / 2);
const keyed = (page) => page.addInitScript(() => location.protocol === 'http:' && sessionStorage.setItem('hon-kiem.try', 'keys'));
/** What both fight with, and the sets for the next round, end on the screen and lie under nothing that has to be read or pressed. */
const clear = async (p) => {
  const lies = await p.page.evaluate(() => {
    const boxes = (names) => [...document.querySelectorAll(names)].map((e) => [e.className, e.getBoundingClientRect()]).filter(([, r]) => r.width);
    const shown = boxes('.bout-banner, .bout-gear, .bout-sets > *').map(([, r]) => r);
    const over = boxes('.notes, .world-actions, .hub-alert, .touch__buttons > *, .touch__stick, .hub-vital, .arsenal').filter(
      ([, r]) => shown.some((b) => r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top),
    );
    const box = { top: Math.min(...shown.map((r) => r.top)), bottom: Math.max(...shown.map((r) => r.bottom)) };
    return { box, parts: shown.length, high: innerHeight, over: over.map(([name, r]) => [name, r.toJSON()]) };
  });
  assert.ok(lies.parts > 1, 'Only ' + lies.parts + ' of it is there');
  assert.ok(lies.box.top >= 0 && lies.box.bottom <= lies.high && !lies.over.length, JSON.stringify(lies));
};
/** Who is counted where. The processes report it now and then. */
const people = (shore, lake, arena, message) =>
  until(async () => {
    const m = await f.server.metrics();
    return m.regions.shore.population === shore && m.regions.lake.population === lake && m.arena.population === arena;
  }, message);
try {
  const enter = async (name, calling, level, place, how) => {
    const acc = await f.server.create(name, { area: 'lake', auto: false, ...place }, ['lake', 'ferry']);
    await f.db.connection.query('UPDATE world_character SET hero=hero || $2::jsonb WHERE id=$1', [
      acc.id,
      JSON.stringify(grown(name, calling, level)),
    ]);
    const p = await f.play(acc, { prepare: (page) => Promise.all([far(page), !how.touch && keyed(page)]), ...how });
    p.page.setDefaultTimeout(8000);
    p.press = (label) => {
      const button = p.page.getByRole('button', { name: label, exact: true });
      return how.touch ? button.tap() : button.click();
    };
    p.sees = (text) => p.page.getByText(text).first().waitFor();
    players.push(p);
    return p;
  };
  const a = await enter('Vân', 'fist', 9, { x: -71, z: 43 }, { arena: true });
  await people(0, 0, 1, 'Not straight into the arena');
  await a.press('Mời bạn');
  await a.sees('Người cùng bang hoặc cùng nhóm sẽ hiện ở đây khi họ trực tuyến.');
  await a.shot('arena-alone');
  const b = await enter('Đông', 'seal', 5, { x: -64, z: 40 }, { touch: true, width: 844, height: 390 });
  await people(0, 1, 1, 'Not at the lake');
  await b.press('Đồng hành');
  await b.press('Vào Võ Đài');
  await until(() => b.frame.arena, 'arena');
  await people(0, 0, 2, 'Still in the region');

  // Each sees how strong the other is, and what makes it up, before anybody says yes.
  await until(() => a.arena?.peers.length && b.arena?.peers.length, 'peers');
  await a.shot('arena-peers');
  await b.shot('arena-peers-small');
  await a.press('Mời Đông');
  await until(() => b.arena?.from, 'the question');
  assert.ok(b.arena.from.might > 1000);
  assert.equal(b.arena.from.parts.length, 7);
  await b.sees('Vân mời giao đấu');
  await b.shot('arena-asked');
  await a.shot('arena-waits');
  await b.press('Nhận lời');
  await until(() => a.frame.duel && b.frame.duel && a.arena.match && b.arena.match, 'match');
  await a.page.locator('.bout-gear').waitFor();
  await a.shot('arena-count');
  await b.shot('arena-count-small');
  assert.equal(await a.page.locator('.arsenal button').count(), 7, 'Not the whole row');
  for (const p of players) await clear(p);
  // The server fights with the numbers that both have been shown.
  const { sides } = a.arena.match;
  for (const p of players) assert.equal(p.self.max, sides.find((s) => s.id === p.me).numbers.health);
  assert.notEqual(a.self.max, b.self.max);

  await until(() => a.frame.duel.count === 0, 'start', 9000);
  const rival = (p) => [...p.slots.values()].find((x) => p.frame.duel?.opponents.includes(x.id));
  const gap = () => Math.hypot(rival(a).x - a.self.x, rival(a).z - a.self.z);
  const begun = a.frame.tick;
  let shown = false,
    chose = false,
    answered = begun,
    round = 0;
  while (a.frame.duel) {
    const foe = rival(a);
    // A match in which somebody never lifts a hand counts for nobody. One who does it all the time can win, and she must not.
    if (b.frame.duel && !b.frame.duel.count && (b.frame.duel.round !== round || b.frame.tick - answered > 15 * 60)) {
      ({ round } = b.frame.duel);
      answered = b.frame.tick;
      await b.ask('second');
    }
    if (!chose && a.frame.duel?.round > 1 && a.frame.duel.count) {
      chose = true;
      for (const p of players) {
        await p.page.locator('.bout-sets').waitFor();
        await p.shot('arena-sets' + (p === b ? '-small' : ''));
        await clear(p);
      }
    }
    if (!foe?.hp) {
      await a.page.waitForTimeout(100);
      continue;
    }
    if (gap() > 2.2) {
      const key = Math.abs(foe.x - a.self.x) > Math.abs(foe.z - a.self.z) ? (foe.x > a.self.x ? 'd' : 'a') : foe.z > a.self.z ? 's' : 'w';
      await a.page.keyboard.down(key);
      await a.page.waitForTimeout(60);
      await a.page.keyboard.up(key);
    } else await a.page.keyboard.press('j', { delay: 40 });
    if (!shown && foe.hp < foe.max / 2) {
      shown = true;
      await a.shot('arena-fight');
      await b.shot('arena-fight-small');
    }
    assert.ok(a.frame.tick - begun < 300 * 60, 'No end to it');
  }
  assert.ok(chose, 'No choice between two rounds');
  const seconds = Math.round((a.frame.tick - begun) / 60);
  await until(() => players.every((p) => p.hero.journey.record.last.length), 'record');
  await a.shot('arena-won');
  await b.shot('arena-lost-small');
  const [won] = a.hero.journey.record.last,
    [lost] = b.hero.journey.record.last;
  assert.match(won.summary, /^Võ Đài · Thắng · 2 – [01]/);
  assert.match(lost.summary, /^Võ Đài · Thua · [01] – 2/);
  const { rows } = await f.db.connection.query('SELECT detail FROM world_match');
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0].detail.might, sides.map((s) => s.might));
  assert.equal(rows[0].detail.arena, true);

  // Equal strength, by the search, which begins once both have rested. One loses the connection for a while and is still in
  // the match.
  for (const p of players) {
    await p.page.locator('.result').getByRole('button', { name: 'Võ Đài', exact: true }).click();
    await p.press('Cân bằng');
    if (p === a) await a.shot('arena-even');
    await p.press('Tìm trận');
  }
  await until(() => a.frame.duel && b.frame.duel, 'even match', 25000);
  await a.page.locator('.bout-gear').waitFor();
  await a.shot('arena-count-even');
  assert.deepEqual([a.self.max, b.self.max], [200, 200]);
  await until(() => a.frame.duel.count === 0, 'start', 9000);
  await b.context.setOffline(true);
  await a.page.waitForTimeout(4000);
  assert.ok(a.frame.duel, 'The match waits for whoever is gone');
  const { epochs } = b;
  await b.context.setOffline(false);
  await until(() => b.epochs > epochs && b.frame?.duel, 'back in the match', 15000);
  await a.page.keyboard.press('Escape');
  await a.press('Trận này');
  await a.shot('arena-page');
  await a.press('Bỏ cuộc');
  await a.shot('arena-give-up');
  await a.press('Xác nhận bỏ cuộc');
  await until(() => players.every((p) => p.hero.journey.record.last.length === 2 && !p.frame.duel), 'second record');
  assert.match(a.hero.journey.record.last[0].summary, /^Võ Đài · Cân bằng · Rút lui/);
  for (const p of players) await p.page.locator('.result').getByRole('button', { name: 'Võ Đài', exact: true }).click();
  await b.press('Kết quả');
  await b.shot('arena-results-small');

  // Everybody comes back to where they stood.
  await b.press('Rời Võ Đài');
  await until(() => !b.frame.arena && b.self, 'home');
  assert.ok(Math.hypot(b.self.x + 64, b.self.z - 40) < 1.5, 'Not where she came from');
  await a.press('Rời Võ Đài');
  await until(() => !a.frame.arena && a.self, 'into the world');
  await people(0, 2, 0, 'Not back in the region');
  await b.page.waitForTimeout(500);
  await b.shot('arena-home-small');

  // The ring by the lake leads into the same rooms and back. The page of the arena takes a moment to go, and has a button of the same name.
  for (const p of players) {
    await p.page.locator('.hub-page').waitFor({ state: 'detached' });
    await p.press('Đồng hành');
    await p.press('Tranh đèn');
    await p.page.getByRole('button', { name: 'Bật cờ · Tìm đối thủ', exact: true }).waitFor({ timeout: 20000 });
  }
  await a.shot('ring-peers');
  await a.press('Thách đấu Đông');
  await b.page.getByRole('button', { name: 'Nhận lời tỉ thí', exact: true }).waitFor();
  await b.shot('ring-asked-small');
  await b.press('Nhận lời tỉ thí');
  await until(() => players.every((p) => p.frame.arena && p.frame.duel), 'from the ring into a room');
  assert.deepEqual(players.map((p) => p.self.max), sides.map((s) => s.numbers.health));
  await until(() => a.frame.duel.count === 0, 'start', 9000);
  await a.page.keyboard.press('Escape');
  await a.press('Trận này');
  await a.press('Bỏ cuộc');
  await a.press('Xác nhận bỏ cuộc');
  await until(() => players.every((p) => p.hero.journey.record.last.length === 3 && !p.frame.duel), 'third record');
  // Whoever came through the ring is back at it without asking.
  await people(0, 2, 0, 'Not back at the ring');
  await until(() => players.every((p) => p.self && !p.frame.arena), 'back at the ring');
  assert.ok(Math.hypot(b.self.x + 64, b.self.z - 40) < 1.5, 'Not where she stood at the ring');
  console.log(`Asked, fought and written down with ${RTT} ms of delay in ${seconds} s`, won.summary, sides.map((s) => s.might));
} catch (e) {
  for (const p of players) {
    console.log(p.messages.slice(-5), p.self, p.frame?.duel, p.arena);
    await p.shot('arena-error-' + p.me).catch(() => {});
  }
  throw e;
} finally {
  await f.stop();
}
