/** Friend against friend in the arena, from asking to the result, with a round trip of 150 ms for both. One comes straight
 * from the entry and the other out of the world, and both go home afterwards. At last they meet at the ring by the lake. */
import assert from 'node:assert/strict';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';

const RTT = 150;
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
/** Who is counted where. The processes report it now and then. */
const people = (shore, lake, arena, message) =>
  until(async () => {
    const m = await f.server.metrics();
    return m.regions.shore.population === shore && m.regions.lake.population === lake && m.arena.population === arena;
  }, message);
try {
  const enter = async (name, hero, place, how) => {
    const acc = await f.server.create(name, { area: 'lake', auto: false, ...place }, ['lake', 'ferry']);
    await f.db.connection.query('UPDATE world_character SET hero=hero || $2::jsonb WHERE id=$1', [
      acc.id,
      JSON.stringify({ linked: true, ...hero }),
    ]);
    const p = await f.play(acc, { prepare: far, ...how });
    p.page.setDefaultTimeout(8000);
    p.press = (label) => {
      const button = p.page.getByRole('button', { name: label, exact: true });
      return how.touch ? button.tap() : button.click();
    };
    p.sees = (text) => p.page.getByText(text).first().waitFor();
    players.push(p);
    return p;
  };
  const a = await enter('Vân', { calling: 'fist', xp: 12000 }, { x: -71, z: 43 }, { arena: true });
  await people(0, 0, 1, 'Not straight into the arena');
  await a.sees('Chưa có ai rảnh. Bật cờ để người vào sau gặp bạn.');
  await a.shot('arena-alone');
  const b = await enter('Đông', { calling: 'seal', xp: 4000 }, { x: -64, z: 40 }, { touch: true, width: 844, height: 390 });
  await people(0, 1, 1, 'Not at the lake');
  await b.press('Đồng hành');
  await b.press('Vào Võ Đài');
  await until(() => b.frame.arena, 'arena');
  await people(0, 0, 2, 'Still in the region');

  // Each sees how strong the other is, and what makes it up, before anybody says yes.
  await until(() => a.arena?.peers.length && b.arena?.peers.length, 'peers');
  await a.shot('arena-peers');
  await b.shot('arena-peers-small');
  await a.press('Thách đấu Đông');
  await until(() => b.arena?.from, 'the question');
  assert.ok(b.arena.from.might > 1000 && b.arena.from.parts.length);
  await b.sees('Vân mời giao đấu');
  await b.shot('arena-asked');
  await a.shot('arena-waits');
  await b.press('Nhận lời');
  await until(() => a.frame.duel && b.frame.duel && a.arena.match && b.arena.match, 'match');
  await a.page.locator('.hub-facing').waitFor();
  await a.shot('arena-count');
  await b.shot('arena-count-small');
  // The server fights with the numbers that both have been shown.
  const { sides } = a.arena.match;
  for (const p of players) assert.equal(p.self.max, sides.find((s) => s.id === p.me).numbers.health);
  assert.notEqual(a.self.max, b.self.max);

  await until(() => a.frame.duel.count === 0, 'start', 9000);
  const rival = (p) => [...p.slots.values()].find((x) => p.frame.duel?.opponents.includes(x.id));
  const gap = () => Math.hypot(rival(a).x - a.self.x, rival(a).z - a.self.z);
  const begun = a.frame.tick;
  let shown = false,
    answered = begun;
  while (a.frame.duel) {
    const foe = rival(a);
    // A match in which somebody never lifts a hand counts for nobody.
    if (b.frame.duel && b.frame.tick - answered > 4 * 60) {
      answered = b.frame.tick;
      await b.page.keyboard.press('k');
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
    assert.ok(a.frame.tick - begun < 100 * 60, 'No end to it');
  }
  const seconds = Math.round((a.frame.tick - begun) / 60);
  await until(() => players.every((p) => p.hero.journey.record.last.length), 'record');
  await a.shot('arena-won');
  await b.shot('arena-lost-small');
  const [won] = a.hero.journey.record.last,
    [lost] = b.hero.journey.record.last;
  assert.match(won.summary, /^Võ Đài · Thắng · 100% – \d+%/);
  assert.match(lost.summary, /^Võ Đài · Thua · \d+% – 100%/);
  const { rows } = await f.db.connection.query('SELECT detail FROM world_match');
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0].detail.might, sides.map((s) => s.might));
  assert.equal(rows[0].detail.arena, true);

  // Equal strength, by the flags, once both have rested. One loses the connection for a while and is still in the match.
  for (const p of players) {
    await p.press('Tìm đối thủ');
    await p.page.getByRole('button', { name: 'Cân bằng', exact: true }).waitFor({ timeout: 20000 });
    await p.press('Cân bằng');
    if (p === a) await a.shot('arena-even');
    await p.press('Bật cờ');
  }
  await until(() => a.frame.duel && b.frame.duel, 'even match');
  await a.page.locator('.hub-facing').waitFor();
  await a.shot('arena-count-even');
  assert.deepEqual([a.self.max, b.self.max], [200, 200]);
  await until(() => a.frame.duel.count === 0, 'start', 9000);
  await b.context.setOffline(true);
  await a.page.waitForTimeout(4000);
  assert.ok(a.frame.duel, 'The match waits for whoever is gone');
  const { epochs } = b;
  await b.context.setOffline(false);
  await until(() => b.epochs > epochs && b.frame?.duel, 'back in the match', 15000);
  await a.page.locator('.world-track').click();
  await a.shot('arena-page');
  await a.press('Bỏ cuộc');
  await a.shot('arena-give-up');
  await a.press('Xác nhận bỏ cuộc');
  await until(() => players.every((p) => p.hero.journey.record.last.length === 2 && !p.frame.duel), 'second record');
  assert.match(a.hero.journey.record.last[0].summary, /^Võ Đài · Cân bằng · Rút lui/);
  await b.press('Tìm đối thủ');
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

  // The ring by the lake leads into the same rooms and back.
  for (const p of players) {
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
  await a.page.locator('.world-track').click();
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
