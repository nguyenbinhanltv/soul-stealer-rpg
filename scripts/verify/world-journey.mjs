/** Full speed, real keyboard and production renderer. A new account enters with no seeded progress. */
import { strict as assert } from 'node:assert';
import { setTimeout as wait } from 'node:timers/promises';
import { writeFileSync } from 'node:fs';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { camps, distance, origin, places } from '../../src/world/shore.ts';

const f = await launch();
let p;
try {
  const guest = await f.server.session({ name: 'Thanh Vân' });
  assert.equal(guest.status, 200);
  p = await f.play(guest);
  const { page } = p,
    keys = page.keyboard,
    start = performance.now();
  const seconds = () => Math.round((performance.now() - start) / 1000);
  const log = [],
    held = new Set();
  let session = p.epochs;
  const record = (what) => {
    const { xp, ash, version } = p.hero,
      { x, z, hp } = p.self;
    const data = { what, t: seconds(), xp, ash, version, x, z, hp };
    log.push(data);
    console.log(JSON.stringify(data));
  };
  async function steer(dest, r = 1.3) {
    if (session !== p.epochs) {
      // A page that was cut off forgets which keys are down, and takes no new ones before it shows the world again.
      session = p.epochs;
      for (const c of held) await keys.up(c);
      held.clear();
      await page.locator('.hud:not([inert])').waitFor();
      record('reconnected');
    }
    let directions = '';
    if (dest && distance(p.self, dest) > r) {
      const x = dest.x - p.self.x,
        z = dest.z - p.self.z;
      if (Math.abs(x) > 0.41 * Math.abs(z)) directions += x > 0 ? 'd' : 'a';
      if (Math.abs(z) > 0.41 * Math.abs(x)) directions += z > 0 ? 's' : 'w';
    }
    for (const c of held)
      if (!directions.includes(c)) {
        await keys.up(c);
        held.delete(c);
      }
    for (const c of directions)
      if (!held.has(c)) {
        await keys.down(c);
        held.add(c);
      }
  }
  const interact = async (what, visible, ok) => {
    await steer();
    await page.locator('.world-actions button').filter({ hasText: visible }).first().waitFor({ timeout: 4000 });
    await keys.press('c', { delay: 55 });
    if (what === 'root') {
      await page.getByRole('button', { name: /Phản Kiếm · Focus/ }).click();
      await until(ok, 'First technique did not settle');
      await page.keyboard.press('Escape');
    }
    await until(ok, 'Interaction did not settle ' + what, 5000);
    record(what);
    await p.shot('journey-' + what);
  };
  record('dock');
  assert.equal(p.hero.xp, 0);
  assert.deepEqual(p.hero.owned, []);
  let camp = 0,
    stat = 30,
    lastHit = -1,
    lastShot = -1,
    defeats = 0,
    seen = 0,
    quiet = 0,
    spot = '',
    still = 0;
  while (seconds() < 1800) {
    await wait(60);
    assert.equal(f.server.child.exitCode, null, 'World process stopped during the journey');
    const { self, frame, hero } = p;
    // Counted in turns of this loop: a computer that stops for a while stops the page and the server as well.
    quiet = p.frames === seen ? quiet + 1 : 0;
    seen = p.frames;
    assert(quiet < 500, 'The page has received nothing for half a minute');
    const at = self && self.x + ' ' + self.z;
    still = held.size && at === spot ? still + 1 : 0;
    spot = at;
    assert(still < 500, 'Stands still for half a minute with ' + [...held] + ' held down');
    if (!self || !frame) continue;
    if (seconds() >= stat) {
      record('hunt');
      stat += 30;
    }
    if (frame.dead) {
      await steer();
      record('dead');
      defeats++;
      await until(() => p.frame.dead === 1, 'Death timer stalled');
      await page
        .getByRole('button', { name: hero.quests.includes('shrine') && hero.xp < 180 ? 'Về bia' : 'Hồi sinh ở bến' })
        .click();
      await until(() => !p.frame.dead && p.self.hp > 0);
      continue;
    }
    const done = hero.xp >= 180 && hero.ash >= 36 && hero.rootKnown;
    const stone = !hero.quests.includes('shrine') || (!hero.rootKnown && hero.xp >= 40);
    if (stone && distance(self, places.shrine) < 6 && !frame.combat) {
      if (!hero.quests.includes('shrine')) await interact('shrine', /Thắp bia/, () => p.hero.quests.includes('shrine'));
      else await interact('root', /Học|Chọn nhánh/, () => p.hero.rootKnown);
      continue;
    }
    if (done && distance(self, origin) < 3 && !frame.combat) break;
    const nearby = [...p.slots.values()]
      .filter((a) => ['husk', 'wisp', 'brute'].includes(a.kind) && a.hp > 0 && distance(a, self) < 11)
      .sort((a, b) => distance(a, self) - distance(b, self));
    const foe = nearby[0];
    if (!foe && (!frame.camps.includes(camp) || distance(self, camps[camp]) < 5)) {
      const next = frame.camps.filter((i) => i !== camp).sort((a, b) => distance(self, camps[a]) - distance(self, camps[b]))[0];
      camp = next ?? (camp + 1) % 6;
    }
    await steer(done ? origin : stone ? places.shrine : (foe ?? camps[camp]));
    const threat = nearby.some((a) => a.warn > frame.tick && a.warn - frame.tick <= 9);
    if (threat && frame.tick - lastHit > 15) {
      await keys.press('j', { delay: 35 });
      lastHit = frame.tick;
    } else if (foe && frame.cast === 0 && frame.tick - lastShot > 20) {
      await keys.press('e', { delay: 35 });
      lastShot = frame.tick;
    }
  }
  await steer();
  record('forge');
  assert(distance(p.self, origin) < 5);
  assert(p.hero.xp >= 180 && p.hero.ash >= 36 && p.hero.rootKnown);
  await keys.press('q', { delay: 75 });
  const old = p.hero;
  await page.getByRole('button', { name: '36 tro', exact: true }).click();
  await until(() => p.hero.owned.includes('link'), 'Forge did not settle');
  assert.equal(p.hero.ash, old.ash - 36);
  assert.equal(p.hero.version, old.version + 1);
  record('link');
  await wait(700);
  await p.shot('journey-link');
  await keys.press('Escape');
  const saved = p.hero;
  await page.goto('about:blank');
  await p.context.close();
  await wait(800);
  const q = await f.play(guest);
  assert.deepEqual(q.hero, saved);
  assert.equal(q.frame.souls, 0);
  assert.equal(q.me, p.me);
  await q.shot('journey-restored');
  // One lost line can happen on a busy computer. More of them are a fault of the server or of the page.
  assert(p.epochs <= 3, 'Lost the connection ' + (p.epochs - 1) + ' times');
  const result = {
    seconds: seconds(),
    sessions: p.epochs,
    defeats,
    frames: p.frames,
    xp: q.hero.xp,
    version: q.hero.version,
    earnedAsh: old.ash,
    restored: true,
    hero: q.hero.presets[0].root,
    log,
  };
  writeFileSync('artifacts/world-play/journey.json', JSON.stringify(result, null, 2));
  console.log('Restored', seconds(), 's', defeats, 'deaths', q.hero.version, 'saves');
} catch (e) {
  if (p) {
    console.log('Latest messages', p.messages.slice(-4), p.self, p.hero?.xp);
    await p.shot('journey-failure').catch(() => {});
  }
  throw e;
} finally {
  await f.stop();
}
