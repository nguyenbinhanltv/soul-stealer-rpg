/** One art through the realms as a player meets it: the first trip, the bridge, the ferryman, the old road and an own
 * order. Touch on the page at the smallest sizes, the fights by keyboard. And the second of two choices, by its key
 * and by its button of a gamepad. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { places } from '../../src/world/shore.ts';

const f = await launch({ features: 'all', serverBundle: process.env.HK_WORLD_BUNDLE }),
  players = [];
const query = (...args) => f.db.connection.query(...args);
const small = { width: 568, height: 320 },
  wide = { width: 844, height: 390 };
async function enter(name, at, size, change = () => {}) {
  const guest = await f.server.create(name, at, ['shrine', 'ferry']);
  const { hero } = (await query('SELECT hero FROM world_character WHERE id=$1', [guest.id])).rows[0];
  Object.assign(hero, { xp: 108000, linked: true, rootKnown: true, mastery: { slash: 240, pierce: 240, crush: 240 } });
  hero.journey.book.passed = 3;
  hero.journey.arts.lessons = { body: 3, breath: 5, ward: 3 };
  hero.journey.story.choices = [0, 0, 0];
  change(hero, hero.journey.arts);
  await query('UPDATE world_character SET hero=$1 WHERE id=$2', [hero, guest.id]);
  const p = await f.play(guest, { touch: true, ...size });
  p.page.setDefaultTimeout(6000);
  p.arts = () => p.hero.journey.arts;
  p.button = (name) => p.page.getByRole('button', { name, exact: true }).first();
  p.tap = (name) => p.button(name).tap();
  p.see = (text) => p.page.getByText(text).first().scrollIntoViewIfNeeded();
  p.foes = () => [...p.slots.values()].filter((m) => ['brute', 'husk'].includes(m.kind) && m.hp > 0);
  /** Through what the place offers: its own button, or the list behind it when there is more to do. */
  p.open = async (name = 'Luyện sở trường') => {
    // The server takes three actions a second, and nobody taps through these pages faster than that.
    await wait(1100);
    const action = p.page.locator('.world-actions button');
    await until(async () => (await action.count()) > 0, 'nothing to do here');
    if (!(await p.button(name).isVisible())) await action.first().tap();
    await p.tap(name);
    await wait(350);
  };
  /** Nothing may be wider than the page, but for the strip of groups, which scrolls and fades out where more follow.
   * What is tapped has to be large enough for a finger. */
  p.fits = async () => {
    const bad = await p.page.evaluate(() => {
      const panel = document.querySelector('.world-panel'),
        { right } = panel.getBoundingClientRect();
      return [...panel.querySelectorAll('button, p, summary')].flatMap((e) => {
        const r = e.getBoundingClientRect();
        // What a row that scrolls sideways hides is a swipe away.
        for (let row = e.parentElement; row && row !== panel; row = row.parentElement)
          if (row.scrollWidth > row.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(row).overflowX)) return [];
        if (!r.width) return [];
        const low = e.tagName !== 'P' && r.height < 38;
        const wide = r.right > right + 1 && !e.closest('.hub-groups[data-beyond~="right"]');
        return wide || low ? [e.textContent.slice(0, 40) + ' ' + Math.round(r.height)] : [];
      });
    });
    assert.deepEqual(bad, []);
  };
  p.shoot = async (name, ...texts) => {
    if (texts.length) await p.see(texts[0]);
    await wait(250);
    await p.shot('depth-' + name + '-' + size.width);
  };
  let held = [];
  p.steer = async (keys) => {
    for (const k of held.filter((k) => !keys.includes(k))) await p.page.keyboard.up(k);
    for (const k of keys.filter((k) => !held.includes(k))) await p.page.keyboard.down(k);
    held = keys;
  };
  p.walk = async (to, stop = 0.5) => {
    const [x, z] = [to.x - p.self.x, to.z - p.self.z],
      far = Math.hypot(x, z) > stop;
    await p.steer(far ? [x > 0.4 && 'd', x < -0.4 && 'a', z > 0.4 && 's', z < -0.4 && 'w'].filter(Boolean) : []);
    return !far;
  };
  players.push(p);
  return p;
}
/** How many ticks are left before the next blow falls. */
const due = (p) => Math.min(...p.foes().map((m) => (m.warn > p.frame.tick ? m.warn - p.frame.tick : Infinity)));
try {
  const forge = { x: places.forge.x + 1, z: places.forge.z + 2 },
    dummy = { x: places.dummy.x, z: places.dummy.z + 1.5 };
  // Each art belongs to one calling.
  const a = await enter('Thủy', forge, small, (h, b) => {
    h.calling = h.worn = 'seal';
    b.used = [];
  });
  await a.open('Lò rèn');
  // The book opens where the next recipe stands. She has no second slot yet, so that is with the skills of the calling, as the arts are.
  await a.page.locator('.choice__option[aria-pressed=true]').getByText('Phù kỹ', { exact: true }).waitFor();
  await a.tap('Sở trường');
  await a.tap('Trấn Lộ');
  await a.shoot('trial-before', /^Lần đầu, mang/);
  await a.fits();
  await a.tap('Mang Trấn Lộ đi thử');
  await until(() => a.arts().trial?.art === 'ward', 'no trial');
  assert.equal(a.arts().kits[0].art, 'none');
  await a.page.locator('.world-panel').getByText('Đang thử').waitFor();
  await a.shoot('trial', /^Đặt dấu ở một cọc/);
  await a.fits();
  await a.page.close();

  const b = await enter('Mộc', dummy, small, (h, b) => {
    h.calling = h.worn = 'fist';
    b.used = [];
    b.situations = { body: 1 };
    b.trial = { art: 'body', set: 0 };
    b.lanterns = { none: { ticks: 1900, hits: 5, home: false }, body: { ticks: 1100, hits: 1, home: true } };
    b.studies['5/body'] = { camp: 5, art: 'body', ticks: 600, hits: 1, kills: 4 };
  });
  await b.open();
  await b.shoot('page');
  await b.fits();
  await b.shoot('errand', /^Đỡ đúng rồi|ngoài đường|ngoài bãi/);
  await b.shoot('ferryman', 'Minh Tâm · Người lái đò');
  await b.shoot('compare', 'So hai lần thử');
  await b.tap('Mượn bộ và lên cầu');
  await until(() => b.frame.practice?.scene?.lane, 'no bridge');
  await wait(900);
  await b.shoot('bridge');
  const still = () => b.foes().find((m) => m.kind === 'husk');
  let last = -999;
  const { z: line } = still();
  await until(
    async () => {
      if (!b.frame.practice) return true;
      const left = due(b);
      // Behind the one who stands still, then a guard and three cuts at once.
      if (b.frame.tick - last < 200) {
        // Fists have to step in after the guard.
        await b.walk(b.foes().find((m) => m.kind === 'brute'), 2.2);
        await b.page.keyboard.press('j');
        await wait(80);
      } else if (left > 3 && left <= 8) {
        last = b.frame.tick;
        await b.steer([]);
        await b.page.keyboard.press('j');
        await wait(300);
      } else await b.walk({ x: b.self.x, z: line + 1.4 }, 0.2);
      return false;
    },
    'the bridge was never solved',
    60000,
    7,
  );
  await until(() => b.arts().alternate.includes('body'), 'no variant');
  console.log(b.messages.slice(-2));
  await b.page.close();

  const c = await enter('Hỏa', dummy, wide, (h) => (h.journey.school.best[3] = 900));
  await c.open();
  await c.shoot('page');
  await c.fits();
  await c.tap('Tập cùng ông');
  await until(() => c.frame.practice?.scene?.bearer, 'nobody to help');
  await wait(900);
  await c.shoot('ferry');
  let shots = 0;
  await until(
    async () => {
      if (!c.frame.practice) return true;
      const man = [...c.slots.values()].find((m) => m.id === c.frame.practice.scene.bearer);
      if (man) await c.walk({ x: man.x + 1.3, z: man.z }, 0.45);
      const left = due(c);
      if (left > 20 && left < 40 && !shots++) await c.shoot('ferry-blow');
      if (left > 3 && left <= 8) {
        await c.page.keyboard.press('j');
        await wait(420);
      }
      return false;
    },
    'the ferryman was never helped',
    60000,
    7,
  );
  await until(() => c.arts().mercy === true, 'no answer');
  console.log(c.messages.slice(-2));
  await c.open();
  // The word of a swordsman for this height.
  await c.shoot('ferry-gone', 'Chiếu Tâm · Người lái đò');
  await c.page.close();

  const d = await enter('Kim', dummy, small, (h, b) => {
    h.journey.school.best[3] = 900;
    b.ways = [2];
    b.lanterns = { none: { ticks: 1100, hits: 1, home: true } };
  });
  await d.open('Mượn kiếm');
  await d.tap('Tam thức');
  await d.shoot('roads', 'Ghép ba thế theo ý bạn');
  await d.fits();
  await d.tap('Lên đường');
  await until(() => d.frame.practice?.scene, 'no road');
  await wait(900);
  await d.shoot('road');
  await until(
    async () => {
      if (!d.frame.practice) return true;
      const far = (m) => Math.hypot(m.x - d.self.x, m.z - d.self.z),
        prey = d.foes().sort((u, v) => far(u) - far(v))[0],
        goal = d.frame.practice.scene.marks.at(-1);
      const there = await d.walk(prey ?? goal, prey ? 1.6 : 0.5);
      const left = due(d);
      if (prey && ((left > 3 && left <= 8) || (there && left > 40))) await d.page.keyboard.press('j');
      if (prey) await d.ask('second');
      return false;
    },
    'the road has no end',
    90000,
    30,
  );
  await d.steer([]);
  // The last frame of the scene can be here before the answer of the database.
  await until(() => d.messages.length, 'the road was not answered', 8000);
  console.log(d.messages.slice(-2), d.arts().ways);
  assert.deepEqual(d.arts().ways, [2, 0]);
  await d.page.close();
  const e = await enter('Thổ', dummy, small, (h, b) => {
    Object.assign(b, { ways: [0, 2], lanterns: { none: { ticks: 1100, hits: 1, home: true } } });
    const beat = { guard: 1, dash: 1, far: 18, side: 0, cast: 11, cuts: [0, 0, 0] };
    h.journey.school.own = { 201: { ticks: 750, beat, answer: { peer: { id: 'x', name: 'An' }, ticks: 600, beat } } };
  });
  await e.open('Mượn kiếm');
  await e.tap('Tam thức');
  // Which form opens and which comes next. The third is what is left.
  const pick = (group, name) => e.page.getByRole('group', { name: group }).getByRole('button', { name }).tap();
  await pick('Thế mở đầu', 'Ba nhịp');
  await pick('Thế tiếp theo', 'Đón kiếm');
  await e.shoot('order', 'Ghép ba thế theo ý bạn');
  await e.fits();
  await e.shoot('own', /đáp lại/);
  await e.tap('Xem lại bản của bạn');
  await until(() => e.frame.practice?.demo && e.frame.practice.step === 2, 'not the own order');
  await wait(500);
  await e.shoot('own-shown');
  await e.page.close();

  // Where two ends of the bridge can be chosen, the second has a key and a button of its own.
  const pad = (page) =>
    page.addInitScript(() => {
      const buttons = Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }));
      window.pad = { index: 0, id: 'Xbox', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons };
      Object.defineProperty(navigator, 'getGamepads', { value: () => (window.usePad ? [window.pad] : []) });
    });
  const choices = [
    ['Mai', 'V', (page) => page.keyboard.press('KeyV')],
    ['Lan', 'pad', (page, four) => (four ? press(page, 1, 700) : press(page, 8))],
  ];
  const press = async (page, button, ms = 120) => {
    for (const on of [true, false]) {
      const state = { pressed: on, value: +on };
      await page.evaluate(([i, state]) => (window.pad.buttons[i] = state), [button, state]);
      await wait(ms);
    }
  };
  for (const [name, hint, choose] of choices) {
    const g = await enter(name, dummy, { ...wide, touch: false, prepare: pad }, (h) => (h.calling = h.worn = 'seal'));
    await g.page.keyboard.press('KeyV');
    await wait(200);
    assert.equal(await g.page.locator('.world-panel').count(), 0, 'The second key does something alone');
    await g.page.locator('.world-actions button').first().click();
    await g.button('Luyện sở trường').click();
    await g.button('Mượn bộ và lên cầu').click();
    await until(() => g.frame.practice?.scene?.acts?.length === 2, 'no pair is offered');
    // Where all four skills have a button, the second is the first one held.
    const four = (await g.page.locator('.world').getAttribute('data-keys')) !== null;
    if (hint === 'pad') {
      await g.page.evaluate(() => (window.usePad = true));
      await press(g.page, 12);
    }
    const second = g.page.locator('.world-actions button').nth(1);
    const says = hint !== 'pad' ? hint : four ? 'B' : 'View';
    await until(async () => (await second.innerText()).endsWith(says), 'The second choice does not say ' + says);
    const [, wanted] = g.frame.practice.scene.acts[1];
    assert.match(wanted, /Đầu nam$/);
    await g.shoot('second-' + hint.toLowerCase());
    await choose(g.page, four);
    await until(() => g.frame.ward, 'No mark was set by ' + hint, 4000);
    assert.equal(g.frame.ward.z, places.bridge.z + 4, 'Not the south end');
    console.log(hint, 'takes', wanted, g.frame.ward);
    await g.page.close();
  }
  console.log('One art through the realms OK');
} catch (e) {
  for (const p of players) {
    if (p.page.isClosed()) continue;
    console.log(p.messages.slice(-4), p.frame?.practice);
    await p.shot('depth-error-' + p.me).catch(() => {});
  }
  throw e;
} finally {
  await f.stop();
}
