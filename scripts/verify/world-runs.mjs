import { randomUUID } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { launch } from './world-browser.mjs';
import { until } from './world-fixture.mjs';
const f = await launch({ features: 'all', serverBundle: process.env.HK_WORLD_BUNDLE });
const players = [];
try {
  const enter = async (name, width, height, known) => {
    const acc = known ?? (await f.server.create(name, {}, ['warden', 'lake']));
    const p = await f.play(acc, { width, height, touch: true });
    p.page.setDefaultTimeout(5500);
    p.tap = (name) => p.page.getByRole('button', { name, exact: true }).tap();
    players.push(p);
    return p;
  };
  // Somebody who has won the first stage on the hard difficulty in an earlier session.
  const late = await f.server.create('Trầm', {}, ['warden', 'lake']);
  const { rows } = await f.db.connection.query('select hero from world_character where id=$1', [late.id]);
  rows[0].hero.journey.runs.tickets.kiln = {
    ...{ id: randomUUID(), v: 1, kind: 'kiln', hard: true, step: 1, seed: 1 },
    ...{ members: [late.id], expires: Date.now() + 3600000 },
  };
  await f.db.connection.query('update world_character set hero=$1 where id=$2', [rows[0].hero, late.id]);
  const a = await enter('Ngạn', 844, 390);
  const panel = async (p) => {
    await p.tap('Đồng hành');
    await p.tap('Tìm nhóm');
  };
  // The first tap only asks, and the start of a fight takes the question back.
  const leave = async (p) => {
    await p.page.locator('.world-track').tap();
    for (let i = 0; i < 4 && p.frame.run; i++) {
      await p.tap('Rời ải').catch(() => {});
      await p.page
        .getByRole('button', { name: 'Xác nhận rời ải', exact: true })
        .tap({ timeout: 1500 })
        .catch(() => {});
      await wait(400);
    }
  };
  await panel(a);
  // The page fades in, and a picture of half of it shows nothing.
  await wait(700);
  await a.shot('runs-menu');
  await a.tap('Vào một mình');
  await until(() => a.frame.run?.kind === 'kiln', 'no solo entry');
  await wait(650);
  await a.shot('runs-kiln');
  assert.equal(a.frame.online, 1);
  assert.equal(a.hero.journey.runs.tickets.kiln.step, 0);
  assert.ok([...a.slots.values()].every((p) => p.kind === 'ronin' || p.kind === 'brute'));
  // The question names what is lost, and "no" goes back to the fight.
  await a.page.locator('.world-track').tap();
  await a.tap('Rời ải');
  await a.page.getByText('Bỏ trận với Thợ giữ than').waitFor();
  await wait(700);
  await a.shot('runs-leave');
  await a.tap('Đánh tiếp');
  assert.ok(a.frame.run);
  await a.page.keyboard.press('Escape');
  await leave(a);
  await until(() => !a.frame.run, 'no return');
  // Nothing was won behind that door, so it binds nobody to its difficulty.
  await a.tap('Hiểm');
  await a.tap('Vào một mình');
  await until(() => a.frame.run && a.hero.journey.runs.tickets.kiln.hard, 'no hard entry');
  await leave(a);
  await until(() => !a.frame.run, 'no return from the hard run');
  await a.tap('Truyện');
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
  assert.equal(a.hero.journey.runs.tickets.kiln.hard, false);
  assert.ok([...a.slots.values()].some((u) => u.id === b.me));

  const c = await enter('Trầm', 844, 390, late);
  await panel(c);
  await c.page.getByText('Điểm lưu bản Hiểm').waitFor();
  await c.tap('Bỏ điểm lưu');
  await c.page.getByText('Mất 1 ải đã vượt').waitFor();
  await c.shot('runs-drop');
  await c.tap('Giữ lại');
  assert.equal(c.hero.journey.runs.tickets.kiln.step, 1);
  await c.tap('Bỏ điểm lưu');
  await c.page.getByText('Mất 1 ải đã vượt').waitFor();
  await c.tap('Bỏ điểm lưu');
  await until(() => !c.hero.journey.runs.tickets.kiln, 'checkpoint kept');
  await c.page.getByRole('group', { name: 'Độ khó' }).waitFor();

  // On the smallest phone: what the floor does stands on the page, and the fight below it stays readable.
  const small = await f.server.create('Trầm Hai', {}, ['warden', 'lake', 'kiln']);
  const d = await enter('Trầm Hai', 568, 320, small);
  await panel(d);
  await d.page.getByText('Nước chảy theo mũi tên').waitFor();
  await wait(700);
  await d.shot('runs-small-menu');
  await d.tap('Vào một mình');
  await until(() => d.frame.run?.ground?.length === 2, 'no lanes on the floor');
  await wait(900);
  await d.shot('runs-small-lanes');
  await d.page.locator('.world-track').tap();
  await d.tap('Rời ải');
  await wait(700);
  await d.shot('runs-small-leave');

  console.log('Solo, asked exit, both difficulties, public pair, ready, isolated room and dropped checkpoint OK');
} catch (e) {
  for (const p of players) {
    console.log(p.messages.slice(-4), p.frame?.run?.hint);
    await p.shot('runs-error-' + p.me).catch(() => {});
  }
  throw e;
} finally {
  await f.stop();
}
