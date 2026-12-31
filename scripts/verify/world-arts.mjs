/** The lessons of the three arts as a player meets them: the page, a borrowed set, a real answer to a real blow, the
 * ward at the forge and the lantern through the bamboo. Touch at the smallest sizes, the walk itself by keyboard. Then
 * the page, the line that counts the ward down and its ring at every approved size. HK_PARTS picks `lessons` or
 * `sizes`. */
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { approved, launch, watched } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { inspect } from './world-inspect.mjs';
import { places } from '../../src/world/shore.ts';

const f = await launch({ features: 'all', serverBundle: process.env.HK_WORLD_BUNDLE }),
  players = [];
const query = (...args) => f.db.connection.query(...args);
/** Each art belongs to one calling, which has its own words for the book and the page in it. */
const owners = {
  'Tá Lực': { calling: 'fist', words: ['Quyền phổ', 'Quyền kỹ'] },
  'Truy Ảnh': { calling: 'sword', words: ['Kiếm phổ', 'Kiếm kỹ'] },
  'Trấn Lộ': { calling: 'seal', words: ['Trận phổ', 'Phù kỹ'] },
};
/** With the sets he has, as if he had always been one of them. */
const be = (h, art) => (h.calling = h.worn = owners[art].calling);
/** Both parts share one connection to the database, and that takes one question at a time. */
let queue = Promise.resolve();
const inTurn = (job) => (queue = queue.then(job, job));
async function create(name, at, change) {
  const guest = await f.server.create(name, at, ['shrine', 'ferry']);
  const { hero } = (await query('SELECT hero FROM world_character WHERE id=$1', [guest.id])).rows[0];
  Object.assign(hero, { xp: 48000, linked: true, rootKnown: true });
  hero.journey.book.passed = 1;
  change(hero);
  await query('UPDATE world_character SET hero=$1 WHERE id=$2', [hero, guest.id]);
  return guest;
}
async function enter(name, at, size, change = () => {}) {
  const guest = await inTurn(() => create(name, at, change));
  const p = await f.play(guest, { touch: true, ...size });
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
        const small = e.tagName !== 'P' && r.height < 38;
        const wide = r.right > right + 1 && !e.closest('.hub-groups[data-beyond~="right"]');
        return wide || small ? [e.textContent.slice(0, 40) + ' ' + Math.round(r.height)] : [];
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
async function lessons() {
  const at = { x: places.dummy.x, z: places.dummy.z + 1.5 };
  const a = await enter('Thủy', at, { width: 568, height: 320 }, (h) => be(h, 'Tá Lực'));
  await a.open();
  await wait(400);
  await a.shot('arts-page-568');
  await a.fits();
  await a.tap('Mượn bộ và tập');
  await until(() => a.frame.practice?.scene, 'no scene');
  assert.equal(a.frame.practice.scene.title, 'Thủ thế');
  assert.equal(a.self.calling, 'fist');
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
    be(h, 'Trấn Lộ');
    h.mastery = { slash: 960, pierce: 960, crush: 240 };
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
  // What belongs to somebody else is not offered.
  assert.equal(b.self.calling, 'seal');
  for (const name of ['Tá Lực', 'Truy Ảnh'])
    assert.equal(await b.page.getByRole('button', { name, exact: true }).count(), 0, name);
  await b.page.close();

  const c = await enter('Hỏa', at, { width: 844, height: 390 }, (h) => {
    h.mastery.slash = 960;
    h.quests.push('test-slash', 'master-slash');
  });
  await c.open();
  await c.page.getByText('Trăng in bóng nước').waitFor();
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
      if (prey !== bearer) await c.ask('second');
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
}
/** Runs in the page. How much of the ring of the ward is really drawn, and what is wrong with it and with its line. An
 * array master sees hers on the ground, in the cold blue of a player. */
async function counted(ward) {
  const { world } = window.__HON_KIEM__,
    ground = world.canvas.domElement,
    copy = document.createElement('canvas'),
    bad = [];
  // The picture is only there to be read in the frame that drew it.
  await new Promise((r) =>
    requestAnimationFrame(() => {
      Object.assign(copy, { width: ground.width, height: ground.height });
      copy.getContext('2d').drawImage(ground, 0, 0);
      r();
    }),
  );
  const g = copy.getContext('2d'),
    scale = copy.width / innerWidth;
  const rim = Array.from({ length: 32 }, (_, i) => {
    const turn = (i / 32) * Math.PI * 2;
    return world.project({ x: ward.x + Math.sin(turn) * 0.55, z: ward.z + Math.cos(turn) * 0.55 }, 0.12);
  });
  const blue = rim.filter(([x, y]) => {
    const { data } = g.getImageData(Math.round(x * scale) - 3, Math.round(y * scale) - 3, 7, 7);
    // Bright, and far more blue than red, which the wet stone and the water around it are not.
    for (let i = 0; i < data.length; i += 4) if (data[i + 2] > 170 && data[i + 2] - data[i] > 40) return true;
    return false;
  }).length;
  if (blue < 28) bad.push('only ' + blue + ' of 32 points of the ring are drawn');
  const [xs, ys] = [0, 1].map((k) => rim.map((p) => p[k]));
  const ring = { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
  if (ring.right - ring.left < 24) bad.push('the ring is only ' + Math.round(ring.right - ring.left) + ' px wide');
  const line = document.querySelector('.world .rank__goal'),
    at = line.getBoundingClientRect(),
    text = document.createRange();
  text.selectNodeContents(line);
  const said = text.getBoundingClientRect();
  for (const [name, b] of [['the ring', ring], ['the line', said]])
    if (b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight)
      bad.push(name + ' leaves the screen');
  if (said.width > at.width + 1 || line.scrollWidth > line.clientWidth + 1) bad.push('the line is cut off');
  const parts = '.quick, .vitals, .hub-tools, .hub-team, .hub-keys, .hub-alert, .stick__base, .touch__buttons, .note, .world-actions button';
  const others = [...document.querySelectorAll('.world :is(' + parts + ')')].map((e) => [
    e.className,
    e.getBoundingClientRect(),
  ]);
  // The corner of the names is wider than what is written there, so only its words count.
  const words = document.createTreeWalker(document.querySelector('.world .hud__status'), NodeFilter.SHOW_TEXT);
  while (words.nextNode()) {
    text.selectNodeContents(words.currentNode);
    if (!line.contains(words.currentNode)) others.push([words.currentNode.data, text.getBoundingClientRect()]);
  }
  for (const [name, b] of others) {
    const over = (o) =>
      Math.min(b.right, o.right) - Math.max(b.left, o.left) > 2 &&
      Math.min(b.bottom, o.bottom) - Math.max(b.top, o.top) > 2;
    if (over(ring)) bad.push(name + ' covers the ring');
    if (over(said)) bad.push(name + ' covers the line');
  }
  return { bad, line: line.textContent, ring: Math.round(ring.right - ring.left), blue };
}
async function sizes() {
  const problems = [],
    table = [];
  const learned = { body: 3, breath: 5, ward: 3 };
  const states = {
    // Somebody who has one lesson left of each, and somebody who has everything there is.
    learning: { xp: 60000, passed: 1, arts: { lessons: { body: 2, breath: 4, ward: 2 } } },
    done: {
      ...{ xp: 219315, passed: 3 },
      arts: { lessons: learned, alternate: ['body', 'breath', 'ward'], bonds: ['slash'], situations: { body: 1 } },
    },
  };
  const settle = (p) =>
    p.page.evaluate(async () => {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const fades = document.getAnimations().filter((a) => a.effect.getComputedTiming().endTime <= 1000);
      await Promise.race([Promise.allSettled(fades.map((a) => a.finished)), new Promise((r) => setTimeout(r, 1200))]);
    });
  const look = async (name, state, touch, screens, i) => {
    const [width, height] = screens[0],
      [art, { words }] = Object.entries(owners)[i];
    const p = await enter(
      name,
      // Just too far from the dock, or the ward would go there. Whoever was there before stands on for a while.
      { x: places.forge.x - 0.3 - 1.1 * (2 - i), z: places.forge.z + 3.2 },
      { width, height, touch, prepare: watched },
      (h) => {
        const { passed, xp, arts } = states[state];
        be(h, art);
        Object.assign(h, { xp, ash: 4000, mastery: { slash: 960, pierce: 960, crush: 240 } });
        h.quests.push(...['slash', 'pierce', 'crush'].flatMap((k) => ['test-' + k, 'master-' + k]));
        h.journey.book.passed = passed;
        Object.assign(h.journey.arts, arts);
        if (state === 'done') Object.assign(h.journey.arts.kits[h.active], { art: 'ward', alternate: false });
      },
    );
    const { page } = p,
      panel = page.locator('.world-panel');
    const button = (name) => page.getByRole('button', { name, exact: true }).first();
    await page.evaluate(() => document.fullscreenElement && document.exitFullscreen());
    await button(words[0]).click();
    await panel.getByRole('button', { name: words[1], exact: true }).click();
    await panel.getByRole('button', { name: 'Sở trường', exact: true }).click();
    await panel.locator('.choice:visible').first().getByRole('button', { name: art, exact: true }).click();
    for (const [width, height] of screens) {
      await page.setViewportSize({ width, height });
      await settle(p);
      for (const issue of new Set(await page.evaluate(inspect, false)))
        problems.push([state, art, width + 'x' + height, issue].join(' · '));
      await p.shot('arts-' + state + '-' + (i + 1) + '-' + width);
    }
    while (await panel.isVisible()) {
      await page.keyboard.press('Escape');
      await wait(500);
    }
    if (state === 'learning' || art !== 'Trấn Lộ') return page.close();
    const set = async () => {
      if (!(await button('Đặt Trấn Lộ').isVisible())) await page.locator('.world-actions button').first().click();
      const { left = 0 } = p.frame.ward ?? {};
      await button('Đặt Trấn Lộ').click();
      await until(() => p.frame.ward?.left > left, 'No ward at the forge');
      while (await panel.isVisible()) await wait(100);
      // What he is told about it, and that he may turn the phone, is gone again after a few seconds.
      await until(async () => !(await page.locator('.world :is(.note, .rotate-tip)').count()), 'The note never ends');
    };
    for (const [width, height] of screens) {
      await page.setViewportSize({ width, height });
      if (!(p.frame.ward?.left > 60 * 12)) await set();
      await until(async () => !(await page.locator('.rotate-tip').count()), 'The hint to turn the phone never ends');
      await settle(p);
      const { bad, ...seen } = await page.evaluate(counted, p.frame.ward);
      const rest = await page.evaluate(inspect, true);
      for (const issue of [...bad, ...rest]) problems.push(['ward', width + 'x' + height, issue].join(' · '));
      if (!/^Trấn Lộ · \d+ giây · \d m$/.test(seen.line)) problems.push(width + 'x' + height + ' tells ' + seen.line);
      table.push({ size: width + 'x' + height, ...seen });
      await p.shot('arts-ring-' + width);
    }
    await page.close();
  };
  const wide = ([w]) => w > 1000;
  const [phones, desks] = [approved.filter((s) => !wide(s)), approved.filter(wide)];
  for (const state of Object.keys(states))
    for (const i of [0, 1, 2])
      await Promise.all([
        look('Thổ ' + state + i, state, true, phones, i),
        look('Kim ' + state + i, state, false, desks, i),
      ]);
  console.table(table);
  assert.equal(table.length, approved.length);
  assert.deepEqual(problems, []);
  console.log('Both states of the three arts, the line of the ward and its ring fit ' + approved.length + ' sizes');
}
const parts = { lessons, sizes };
try {
  await Promise.all((process.env.HK_PARTS?.split(',') ?? Object.keys(parts)).map((name) => parts[name]()));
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
