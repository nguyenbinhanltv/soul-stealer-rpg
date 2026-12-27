import { setTimeout as wait } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
const f = await launch({ features: 'all' });
const players = [];
try {
  const enter = async (name, width, height) => {
    const acc = await f.server.create(name, {}, ['warden', 'lake']);
    const p = await f.play(acc, { width, height, touch: true });
    p.page.setDefaultTimeout(5500);
    p.tap = (name) => p.page.getByRole('button', { name, exact: true }).tap();
    players.push(p);
    return p;
  };
  const a = await enter('Ngạn', 844, 390);
  const panel = async (p) => {
    await p.tap('Đồng hành');
    await p.tap('Tìm nhóm');
  };
  await panel(a);
  await a.shot('runs-menu');
  await a.tap('Vào một mình');
  await until(() => a.frame.run?.kind === 'kiln', 'no solo entry');
  await wait(650);
  await a.shot('runs-kiln');
  assert.equal(a.frame.online, 1);
  assert.equal(a.hero.journey.runs.tickets.kiln.step, 0);
  assert.ok([...a.slots.values()].every((p) => p.kind === 'ronin' || p.kind === 'brute'));
  await a.page.locator('.world-track').tap();
  await a.tap('Rời ải');
  await until(() => !a.frame.run, 'no return');
  await a.tap('Tìm người cùng ải');
  const b = await enter('Yên', 1200, 720);
  await panel(b);
  await b.tap('Tìm người cùng ải');
  await until(() => a.frame.lobby?.names.length === 2, 'matching');
  await a.tap('Chốt nhóm');
  await a.tap('Sẵn sàng');
  await b.shot('runs-ready');
  await b.tap('Sẵn sàng');
  await until(() => a.frame.run && b.frame.run && a.frame.online === 2, 'party');
  await wait(560);
  await b.shot('runs-party');
  assert.equal(a.hero.journey.runs.tickets.kiln.id, b.hero.journey.runs.tickets.kiln.id);
  assert.equal(a.hero.xp, 0);
  assert.ok([...a.slots.values()].some((u) => u.id === b.me));

  console.log('Solo, exit, public pair, ready and isolated room OK');
} catch (e) {
  for (const p of players) {
    console.log(p.messages.slice(-4), p.frame?.run?.hint);
    await p.shot('runs-error-' + p.me).catch(() => {});
  }
  throw e;
} finally {
  await f.stop();
}
