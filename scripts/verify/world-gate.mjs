/** Two browser profiles. Cut the second socket between the grant commit and the page's message handler. */
import { strict as assert } from 'node:assert';
import { setTimeout as wait } from 'node:timers/promises';
import { writeFileSync } from 'node:fs';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
import { places, distance, origin } from '../../src/world/shore.ts';

const cutOnCommit = (page) =>
  page.addInitScript(() => {
    const Native = window.WebSocket;
    window.WebSocket = class extends Native {
      constructor(...args) {
        super(...args);
        if (!this.url.includes('/world/live')) return;
        this.addEventListener('message', (event) => {
          if (window.droppedReceipt || typeof event.data !== 'string') return;
          const payload = JSON.parse(event.data);
          if (payload.op === 'hero' && payload.hero.xp === 180) {
            event.stopImmediatePropagation();
            window.droppedReceipt = document.querySelector('.world .rank__power')?.innerText;
            this.close(3999, 'test transport interrupted');
          }
        });
      }
    };
  });

async function walk(p, goal, stop = 0.8) {
  const keyboard = p.page.keyboard;
  const held = new Set();
  const start = performance.now();
  try {
    while (distance(p.self, goal) > stop) {
      assert(performance.now() - start < 40000, 'Path blocked ' + JSON.stringify(p.self));
      const x = goal.x - p.self.x,
        z = goal.z - p.self.z;
      let desired = '';
      if (Math.abs(x) > 0.45 * Math.abs(z)) desired += x > 0 ? 'd' : 'a';
      if (Math.abs(z) > 0.45 * Math.abs(x)) desired += z > 0 ? 's' : 'w';
      for (const k of held)
        if (!desired.includes(k)) {
          await keyboard.up(k);
          held.delete(k);
        }
      for (const k of desired)
        if (!held.has(k)) {
          await keyboard.down(k);
          held.add(k);
        }
      await wait(65);
    }
  } finally {
    for (const k of held) await keyboard.up(k);
  }
}

const f = await launch();
const players = [];
const start = performance.now();
const seconds = () => Math.round((performance.now() - start) / 1000);
const log = [];
const record = (name, p) => {
  const data = {
    name,
    seconds: seconds(),
    account: p.hero.name,
    xp: p.hero.xp,
    ash: p.hero.ash,
    hp: p.self?.hp,
    phase: p.frame.gate.phase,
    layer: p.frame.gate.layer,
    gate: p.frame.gate.hp,
    marks: p.frame.gate.credit,
  };
  log.push(data);
  console.log(JSON.stringify(data));
};

try {
  const guests = [];
  for (const [n, name] of ['An', 'Bình'].entries()) {
    const guest = await f.server.create(name, { x: places.gate.x + (n ? 0.9 : -0.9), z: places.gate.z - 1.7 }, [
      'shrine',
      'bridge',
      'bamboo',
    ]);
    await f.db.connection.query(
      `UPDATE world_character SET hero=hero||'{"xp":120,"ash":24,"rootKnown":true}'::jsonb WHERE id=$1`,
      [guest.id],
    );
    guests.push(guest);
  }
  const [a, b] = await Promise.all(
    guests.map((g, i) => f.play(g, { width: 1100, height: 680, prepare: i ? cutOnCommit : undefined })),
  );
  players.push(a, b);
  const button = (p, name) => p.page.getByRole('button', { name, exact: true });
  record('enter', a);
  await a.page.keyboard.press('x');
  await button(a, 'Mời').click();
  await b.page.keyboard.press('x');
  await button(b, 'Đồng ý').click();
  await until(() => a.team?.members.length === 2 && b.team?.members.length === 2, 'Form party');
  await button(a, 'Trao quyền').click();
  await until(() => b.team?.members[0]?.id === b.me, 'Leadership not transferred', 6000);
  await button(b, 'Đến đây').click();
  await a.page.keyboard.press('Escape');
  await b.page.keyboard.press('Escape');
  await a.page.keyboard.press('r');
  await a.page
    .locator('.world-panel')
    .getByText(/Bình · Đến đây/)
    .waitFor({ timeout: 4000 });
  await wait(400);
  await a.shot('group-map');
  await a.page.keyboard.press('Escape');
  await until(() => a.frame.gate.phase === 'fight', 'Gate did not open', 22000);
  let last = 0,
    marks = [0, 0],
    phase = 0;
  const battle = performance.now();
  const fight = async (p, i) => {
    if (!p.self || p.frame.dead) return;
    marks[i] = Math.max(marks[i], p.frame.gate.credit);
    const danger = [...p.slots.values()].some((m) => m.kind === 'husk' && m.warn >= p.frame.tick && m.warn - p.frame.tick < 13);
    if (danger || p.frame.cast > 0) await p.page.keyboard.press('j', { delay: 38 });
    else await p.page.keyboard.press('e', { delay: 38 });
  };
  while (a.frame.gate.phase === 'fight' && performance.now() - battle < 245000) {
    if (a.frame.gate.layer !== phase) {
      phase = a.frame.gate.layer;
      await a.shot('group-layer-' + phase);
    }
    if (seconds() - last > 10) {
      record('fight', a);
      record('fight', b);
      last = seconds();
    }
    await Promise.all(players.map(fight));
    await wait(95);
  }
  await until(() => a.hero.xp === 180 && b.epochs >= 2 && b.self, 'Missing win or reconnect', 15000);
  record('win', a);
  record('resumed', b);
  assert.match(await b.page.evaluate(() => window.droppedReceipt), /24 tro/);
  assert(marks.every((k) => k >= 3));
  for (const p of players) {
    await p.page
      .locator('.world .rank__power')
      .getByText(/36 tro/)
      .or(p.page.locator('.world .rank__power').filter({ hasText: /36 tro/ }))
      .first()
      .waitFor({ timeout: 5000 });
    assert.equal(p.hero.xp, 180);
    assert.equal(p.hero.ash, 36);
    assert.equal(p.hero.version, 1);
    assert(p.hero.quests.includes('gate'));
    assert.equal(p.hero.bag.pouch.length, 1);
    assert.equal(p.hero.seals + p.hero.misses, 1);
    assert.equal(await p.page.evaluate(() => localStorage.getItem('hon-kiem.school')), null);
  }
  const result = await f.db.connection.query(`SELECT source,revision,xp,ash FROM world_receipt ORDER BY character_id`);
  assert.equal(result.rows.length, 2);
  assert.equal(result.rows[0].source, result.rows[1].source);
  assert.match(result.rows[0].source, /gate/);
  await b.shot('group-reconnected');
  await b.page.goto('about:blank');
  await b.context.close();
  await walk(a, { x: places.gate.x, z: origin.z }, 1);
  await walk(a, origin, 1);
  await until(() => !a.frame.combat);
  await a.page.keyboard.press('q');
  await button(a, '36 tro').click();
  await until(() => a.hero.owned.includes('link'));
  assert.equal(a.hero.ash, 0);
  record('forged', a);
  await a.shot('group-riposte');
  await a.page.keyboard.press('Escape');
  await walk(a, { x: places.dummy.x - 0.5, z: places.dummy.z + 1.2 });
  await a.page.keyboard.press('c', { delay: 80 });
  await until(() => a.frame.held && a.self.hp === 90, 'Dummy not activated', 3000);
  record('training', a);
  let lastGuard = 0;
  await until(
    async () => {
      const dummy = [...a.slots.values()].find((m) => m.kind === 'dummy');
      const due = dummy?.warn - a.frame.tick;
      if (due > 0 && due <= 7 && dummy.warn !== lastGuard) {
        lastGuard = dummy.warn;
        await a.page.keyboard.press('j', { delay: 40 });
      }
      return a.self.hp >= 92;
    },
    'Riposte missed',
    28000,
    14,
  );
  record('healed', a);
  await a.shot('group-healed');
  assert.equal(a.hero.xp, 180);
  assert.equal(a.hero.version, 2);
  writeFileSync('artifacts/world-play/gate-trip.json', JSON.stringify({ marks, log, interrupted: true }, null, 2));
} catch (e) {
  for (const p of players) {
    if (p.page.isClosed()) continue;
    console.log(p.messages.slice(-4), p.self, p.frame.gate);
    await p.shot('group-failed-' + players.indexOf(p)).catch(() => {});
  }
  throw e;
} finally {
  await f.stop();
}
