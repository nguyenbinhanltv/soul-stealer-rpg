/** Walk the solo quest line after the first forge, through the current real-world season. */
import { strict as assert } from 'node:assert';
import { setTimeout as wait } from 'node:timers/promises';
import { writeFileSync } from 'node:fs';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { places, origin, camps, distance, lakePlaces, pt } from '../../src/world/shore.ts';

const f = await launch();
let p,
  season = 'shore';
try {
  const guest = await f.server.create('Nguyệt Lâm', origin, ['shrine']);
  await f.db.connection.query(
    `UPDATE world_character SET hero=hero || '{"xp":180,"ash":36,"rootKnown":true}'::jsonb WHERE id=$1`,
    [guest.id],
  );
  p = await f.play(guest);
  const held = new Set(),
    start = performance.now(),
    log = [],
    { page } = p,
    keys = page.keyboard;
  const has = (k) => p.hero.quests.includes(k);
  const record = (label) => {
    const { x, z, hp } = p.self,
      { xp, ash, version } = p.hero;
    const step = { t: Math.round((performance.now() - start) / 1000), label, x, z, hp, xp, ash, version, area: p.frame.area };
    log.push(step);
    console.log(JSON.stringify(step));
  };
  const aim = async (goal, reach = 1.1) => {
    let move = '';
    if (goal && distance(goal, p.self) > reach) {
      const x = goal.x - p.self.x,
        z = goal.z - p.self.z;
      if (Math.abs(x) > 0.41 * Math.abs(z)) move += x > 0 ? 'd' : 'a';
      if (Math.abs(z) > 0.41 * Math.abs(x)) move += z > 0 ? 's' : 'w';
    }
    for (const k of held)
      if (!move.includes(k)) {
        await keys.up(k);
        held.delete(k);
      }
    for (const k of move)
      if (!held.has(k)) {
        await keys.down(k);
        held.add(k);
      }
  };
  let lastSlash = -Infinity,
    lastCast = -Infinity;
  async function go(label, goal, done, options = {}) {
    const limit = performance.now() + 1000 * (options.time ?? 60);
    while (performance.now() < limit) {
      await wait(65);
      const { frame, self } = p;
      if (!frame || !self) continue;
      assert(!frame.dead, 'Fell on ' + label);
      const enemies = [...p.slots.values()]
        .filter((a) => a.hp > 0 && a.kind !== 'ronin' && a.kind !== 'dummy' && a.kind !== 'gate' && distance(self, a) < 12)
        .sort((a, b) => distance(a, self) - distance(b, self));
      const foe = enemies[0],
        near = distance(self, goal) < (options.reach ?? 1.8);
      if (done ? done() : near) {
        await aim();
        record(label);
        return;
      }
      const fight = options.hunt && foe && distance(foe, goal) < 12;
      await aim(fight ? foe : goal, options.reach ? options.reach * 0.65 : 1.2);
      if (options.bait) continue;
      const danger = enemies.some((a) => a.warn > frame.tick && a.warn - frame.tick <= 8);
      if (danger && frame.tick - lastSlash > 16) {
        lastSlash = frame.tick;
        await keys.press('j', { delay: 35 });
      } else if (foe && !frame.cast && frame.tick - lastCast > 22) {
        lastCast = frame.tick;
        await keys.press('e', { delay: 35 });
      }
    }
    throw Error('Blocked on ' + label);
  }
  async function interact(label, button, ok) {
    await aim();
    if (p.frame.combat) {
      // Whoever followed us here keeps attacking. Finish the fight instead of standing still, then step back.
      const spot = pt(p.self.x, p.self.z);
      await go('clear before ' + label, spot, () => !p.frame.combat, { hunt: true, time: 45 });
      await go('back to ' + label, spot, undefined, { reach: 1.2 });
      await until(() => !p.frame.combat, 'Still fighting before ' + label, 18000);
    }
    await page.locator('.world-actions').getByRole('button', { name: button }).click({ timeout: 4500 });
    await until(ok, 'Could not ' + label, 6000);
    record(label);
  }
  record('dock');
  await keys.press('q');
  await page.getByRole('button', { name: '36 tro', exact: true }).click();
  await until(() => p.hero.owned.includes('link'));
  await keys.press('Escape');
  await go('bridge', places.bridge);
  await interact('lower bridge', 'Hạ cầu trúc', () => has('bridge'));
  await go('grove', places.grove);
  await interact('bamboo', 'Nhặt đèn trúc', () => has('bamboo'));
  await go('shortcut', places.bridge);
  await interact('bridge home', 'Qua cầu về bến', () => distance(p.self, origin) < 4);
  for (const [id, tag] of [
    [6, 'east'],
    [7, 'north'],
  ]) {
    const watch = () => p.hero.quests.filter((q) => q.startsWith('watch-' + tag)).length;
    await go('watch ' + tag, camps[id], () => watch() === 4, { time: 130, hunt: true });
    await p.shot('path-' + tag);
  }
  assert(has('gate'));
  await go('rest', origin);
  await go('boat', places.ferry);
  await interact('third lantern', 'Cắt đèn thuyền', () => has('ferry'));
  await interact('depart', 'Sang Băng Hồ', () => p.frame?.area === 'lake' && p.self);
  season = p.frame.winter ? 'winter' : 'bridge';
  lastSlash = lastCast = -Infinity;
  await wait(900);
  await p.shot('path-' + season + '-start');
  const pass = season === 'winter' ? lakePlaces.ice : lakePlaces.crossing;
  if (season === 'winter') {
    await go('ice approach', pt(pass.x, 13));
    if (p.frame.auto) {
      await keys.press('f');
      await until(() => !p.frame.auto);
    }
    await go('lure brute', pass, () => p.frame.iceOpen, { reach: 0.65, bait: true, time: 50 });
    await keys.press('f');
    await until(() => p.frame.auto);
  }
  await go('near bank', pt(pass.x, -8.5));
  await p.shot('path-' + season + '-pass');
  await go('far bank', pt(pass.x, -26));
  await go('temple', lakePlaces.shrine);
  await interact('bell', 'Gióng chuông', () => has('lake'));
  await page.getByRole('button', { name: 'Lối tắt · Bến tuyết' }).waitFor();
  await p.shot('path-' + season + '-bell');
  const atBell = p.hero.version;
  await interact('to snow dock', 'Lối tắt · Bến tuyết', () => distance(p.self, origin) < 1);
  await interact('back to temple', 'Lối tắt · Miếu cổ', () => distance(p.self, lakePlaces.shrine) < 1);
  assert.equal(p.epochs, 2);
  assert.equal(p.hero.version, atBell);
  await go('north bank', pt(pass.x, -25));
  await go('cross home', pt(pass.x, -5));
  await go('return', lakePlaces.ferry);
  await interact('shore', 'Về bến', () => p.frame?.area === 'shore' && p.self);
  await wait(1100);
  await go('heal', origin);
  lastSlash = lastCast = -Infinity;
  await go('guardian', places.boss);
  await interact('wake warden', 'Gọi Thạch Vệ', () => [...p.slots.values()].some((a) => a.kind === 'warden'));
  await p.shot('path-' + season + '-boss');
  const before = p.hero;
  await go('warden', places.boss, () => has('warden'), { hunt: true, time: 140 });
  assert.equal(p.hero.xp, before.xp + 60);
  assert.equal(p.hero.ash, before.ash + 12);
  await until(() => p.frame.warden?.wait > 290, 'Missing boss cooldown');
  assert.equal(await page.getByRole('button', { name: 'Gọi Thạch Vệ' }).count(), 0);
  await keys.press('r');
  await page
    .locator('.world-atlas__goal')
    .getByText(/Thạch Vệ · Hồi sau/)
    .waitFor({ timeout: 5000 });
  await page.getByRole('button', { name: /Thạch Vệ · .*Hồi sau/ }).waitFor({ timeout: 5000 });
  await wait(600);
  await p.shot('path-' + season + '-cooldown');
  await keys.press('Escape');
  assert.equal(p.epochs, 3);
  await go('home', origin);
  const saved = p.hero;
  await page.goto('about:blank');
  await p.context.close();
  await wait(600);
  p = await f.play(guest);
  assert.deepEqual(p.hero, saved);
  assert(p.frame.warden?.wait > 0);
  await p.shot('path-' + season + '-restored');
  const { rows } = await f.db.connection.query("SELECT status FROM world_crossing WHERE status='committed'");
  assert.equal(rows.length, 2);
  record('restored');
  writeFileSync('artifacts/world-play/path-' + season + '.json', JSON.stringify({ season, log, quests: p.hero.quests }, null, 2));
} catch (error) {
  console.error('Path', season, p?.messages.slice(-5), p?.self, p?.hero?.quests);
  await p?.shot('path-stop').catch(() => {});
  throw error;
} finally {
  await f.stop();
}
