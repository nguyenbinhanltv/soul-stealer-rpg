/** The lessons of the three arts as a player meets them: the page, a borrowed set, a real answer to a real blow, the
 * ward at the forge and the lantern through the bamboo. Touch at the smallest sizes, the walk itself by keyboard. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { places } from '../../src/world/shore.ts';

const f = await launch({ features: 'all', serverBundle: process.env.HK_WORLD_BUNDLE }),
  players = [];
const query = (...args) => f.db.connection.query(...args);
async function enter(name, at, size, change = () => {}) {
  const guest = await f.server.create(name, at, ['shrine', 'ferry']);
  const { hero } = (await query('SELECT hero FROM world_character WHERE id=$1', [guest.id])).rows[0];
  Object.assign(hero, { xp: 48000, linked: true, rootKnown: true });
  hero.journey.book.passed = 1;
  change(hero);
  await query('UPDATE world_character SET hero=$1 WHERE id=$2', [hero, guest.id]);
  const p = await f.play(guest, { ...size, touch: true });
  p.page.setDefaultTimeout(6000);
  p.tap = (name) => p.page.getByRole('button', { name, exact: true }).first().tap();
  /** Through what the place offers: its own button, or the list behind it when there is more to do. */
  p.open = async (name = 'Luyện sở trường') => {
    const action = p.page.locator('.world-actions button');
    await until(async () => (await action.count()) > 0, 'nothing to do here');
    const own = p.page.getByRole('button', { name, exact: true });
    if (!(await own.first().isVisible())) await action.first().tap();
    await own.first().tap();
    await p.page.getByRole('heading', { name: 'Đưa đèn qua trúc' }).waitFor();
  };
  p.foes = () => [...p.slots.values()].filter((m) => ['brute', 'husk'].includes(m.kind) && m.hp > 0);
  p.arts = () => p.hero.journey.arts;
  /** Nothing may be wider than the page, and what is tapped has to be large enough for a finger. */
  p.fits = async () => {
    const bad = await p.page.evaluate(() => {
      const panel = document.querySelector('.world-panel'),
        { right } = panel.getBoundingClientRect();
      return [...panel.querySelectorAll('button, p, summary')].flatMap((e) => {
        const r = e.getBoundingClientRect();
        if (!r.width) return [];
        const small = e.tagName !== 'P' && r.height < 38;
        return r.right > right + 1 || small ? [e.textContent.slice(0, 40) + ' ' + Math.round(r.height)] : [];
      });
    });
    assert.deepEqual(bad, []);
  };
  players.push(p);
  return p;
}
/** Answers every blow that is due with a cut, which is a perfect guard at that moment. */
async function answer(p, done, ms) {
  await until(
    async () => {
      if (done()) return true;
      const due = p.foes().some((m) => m.warn - p.frame.tick > 3 && m.warn - p.frame.tick <= 8);
      if (due) {
        await p.page.keyboard.press('j');
        await wait(420);
      }
      return done();
    },
    'the lesson never ended',
    ms,
    7,
  );
}
try {
  const a = await enter('Thủy', { x: places.dummy.x, z: places.dummy.z + 1.5 }, { width: 568, height: 320 });
  await a.open();
  await wait(400);
  await a.shot('arts-page-568');
  await a.fits();
  await a.tap('Mượn bộ và tập');
  await until(() => a.frame.practice?.scene, 'no scene');
  assert.equal(a.frame.practice.scene.title, 'Thủ thế');
  await wait(700);
  await a.shot('arts-stand-568');
  await answer(a, () => a.arts().lessons.body === 1, 60000);
  await until(() => !a.frame.practice, 'the set is not given back');
  assert.equal(a.messages.at(-1), 'Tá Lực · 1/3');
  // The slower way leads to the same place.
  await wait(1100);
  await a.open();
  await a.page.getByText('Tập từng bước, không cần nhanh tay').tap();
  await wait(200);
  await a.shot('arts-steps-568');
  await a.fits();
  await a.tap('Đẩy cần về phía thân tre');
  await until(() => a.arts().lessons.body === 2, 'the question does not count');
  await a.page.close();

  const b = await enter('Mộc', { x: places.forge.x + 1, z: places.forge.z + 2 }, { width: 844, height: 390 }, (h) => {
    h.mastery = { slash: 960, pierce: 960, crush: 240 };
    h.quests.push('test-slash', 'master-slash');
  });
  await b.open('Học Trấn Lộ');
  await wait(300);
  await b.shot('arts-forge-844');
  await b.fits();
  await b.tap('Mượn bộ và tập');
  await until(() => b.frame.practice?.scene?.acts.length, 'no ward to set');
  await wait(900);
  await b.shot('arts-ward-before-844');
  await b.page.getByRole('button', { name: /Đặt Trấn Lộ/ }).tap();
  await until(() => b.frame.ward, 'no ward');
  await wait(500);
  await b.shot('arts-ward-844');
  await answer(b, () => b.arts().lessons.ward === 1, 60000);
  await until(() => !b.frame.practice, 'the set is not given back');
  await wait(1100);
  await b.open('Học Trấn Lộ');
  await b.tap('Truy Ảnh');
  await b.page.getByText('Trăng in bóng nước').waitFor();
  await b.page.close();

  const c = await enter('Hỏa', { x: places.dummy.x, z: places.dummy.z + 1.5 }, { width: 844, height: 390 });
  await c.open();
  await c.tap('Đi không sở trường');
  await until(() => c.frame.practice?.scene?.title === 'Đưa đèn qua trúc', 'no lantern');
  await wait(1200);
  await c.shot('arts-lantern-844');
  let held = [],
    shots = 0;
  const steer = async (keys) => {
    for (const k of held.filter((k) => !keys.includes(k))) await c.page.keyboard.up(k);
    for (const k of keys.filter((k) => !held.includes(k))) await c.page.keyboard.down(k);
    held = keys;
  };
  await until(
    async () => {
      if (!c.frame.practice) return true;
      const bearer = [...c.slots.values()].find((m) => m.name === 'Người đưa đèn'),
        me = c.self;
      if (!bearer || !me) return false;
      const gap = (m) => Math.hypot(m.x - bearer.x, m.z - bearer.z),
        prey = c.foes().sort((u, v) => gap(u) - gap(v))[0] ?? bearer,
        [x, z] = [prey.x - me.x, prey.z - me.z],
        far = Math.hypot(x, z) > 1.7;
      await steer(far ? [x > 0.6 && 'd', x < -0.6 && 'a', z > 0.6 && 's', z < -0.6 && 'w'].filter(Boolean) : []);
      if (prey !== bearer && !far) await c.page.keyboard.press('j');
      if (prey !== bearer) await c.page.keyboard.press('k');
      if (!far && shots++ === 3) await c.shot('arts-lantern-fight-844');
      return false;
    },
    'the lantern neither arrives nor goes out',
    100000,
    60,
  );
  await steer([]);
  await until(() => c.arts().lanterns?.none, 'no note of the walk');
  console.log('lantern', c.arts().lanterns.none);
  await wait(1100);
  await c.open();
  await c.page.getByText(/^Để trống · Đèn/).scrollIntoViewIfNeeded();
  await wait(250);
  await c.shot('arts-note-844');
  assert.deepEqual([c.hero.xp, c.hero.ash], [48000, 0]);
  console.log('Lessons with real blows, thợ Lâm at his forge and the lantern OK');
} catch (e) {
  for (const p of players) {
    if (p.page.isClosed()) continue;
    console.log(p.messages.slice(-4), p.frame?.practice);
    await p.shot('arts-error-' + p.me).catch(() => {});
  }
  throw e;
} finally {
  await f.stop();
}
