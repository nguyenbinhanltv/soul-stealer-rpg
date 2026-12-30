/** End-to-end run against a fresh database, never the player's save. HK_FEATURES: with these switches of the server instead of none. */
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { setTimeout as wait } from 'node:timers/promises';
import { mkdirSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { chromium } from 'playwright';
import pg from 'pg';
import { WebSocket } from 'ws';
import { keyOf } from './world-browser.mjs';

const secret = randomBytes(32).toString('hex');
const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const tmp = docker('run', '--rm', '-d', '-p', '127.0.0.1::5432', '-e', 'POSTGRES_PASSWORD=' + secret, 'postgres:18-alpine');
const db = 'postgresql://postgres:' + secret + '@127.0.0.1:' + docker('port', tmp, '5432/tcp').split(':').at(-1) + '/postgres';
const control = new pg.Client({ connectionString: db });
const origin = 'http://127.0.0.1:5191',
  api = 'http://127.0.0.1:8095';
const env = {
  ...process.env,
  BOARD_FILE: ':memory:',
  WORLD_WEB_PORT: '5191',
  WORLD_PORT: '8095',
  WORLD_DB: db,
  WORLD_TEST_DB: db,
  WORLD_INVITE: '',
  WORLD_LIMIT: '30',
};
let child, browser;
const run = async (cmd, args) => {
  const p = spawn(cmd, args, { env, stdio: 'inherit' });
  const [code] = await once(p, 'exit');
  assert.equal(code, 0);
};
async function boot() {
  child = spawn(process.execPath, ['scripts/world.mjs'], { env: { ...env, WORLD_FEATURES: process.env.HK_FEATURES ?? '' }, stdio: ['inherit', 'inherit', 'inherit', 'ipc'] });
  for (let i = 0; i < 300; i++) {
    if (child.exitCode !== null || child.signalCode !== null) throw Error('world unavailable');
    try {
      if ((await fetch(api + '/healthz')).ok && (await fetch(origin + '/world/session')).ok) return;
    } catch {}
    await wait(250);
  }
  throw Error('world start timeout');
}
async function stop() {
  const current = child;
  child = undefined;
  if (!current) return;
  if (current.exitCode === null && current.signalCode === null) {
    const end = once(current, 'exit');
    if (current.connected) current.disconnect();
    await end;
  }
  assert.equal(current.exitCode, 0, 'World did not shut down cleanly');
  // The sole writer holds this lock through both final region checkpoints. Never race pg_dump against it.
  const { rows } = await control.query('SELECT pg_try_advisory_xact_lock(812091, 1) AS free');
  assert(rows[0].free, 'World writer is still connected');
}
const metrics = async () => await (await fetch(api + '/metrics')).json();
async function load(count, duration, site) {
  const sockets = [],
    bytes = new Array(count).fill(0);
  const active = [];
  try {
    for (let i = 0; i < count; i++) {
      const r = await fetch(api + '/world/session', {
        method: 'POST',
        headers: { origin, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: site + ' ' + i }),
      });
      assert.equal(r.status, 200);
      if (site === 'gate') {
        await control.query(
          "UPDATE world_character SET place=place || jsonb_build_object('x',$1::float,'z',$2::float) WHERE hero->>'name'=$3",
          [83 + Math.sin(i) * 2, -40 + Math.cos(i) * 2, site + ' ' + i],
        );
      }
      const headers = { origin, cookie: r.headers.get('set-cookie').split(';')[0] },
        { v } = await (await fetch(api + '/world/session', { headers })).json();
      const ws = new WebSocket('ws://127.0.0.1:8095/world/live?v=' + v, { headers });
      sockets.push(ws);
      let epoch,
        seq = 0;
      const send = (data) => {
        if (epoch && ws.readyState === 1) ws.send(JSON.stringify({ epoch, seq: ++seq, ...data }));
      };
      ws.on('message', (raw, binary) => {
        bytes[i] += raw.length;
        if (binary) return;
        const m = JSON.parse(raw);
        if (m.op === 'welcome') {
          epoch = m.epoch;
          active[i] = true;
        }
        if (m.op === 'ping') send({ op: 'pong', nonce: m.nonce });
      });
      await once(ws, 'open');
      const loop = setInterval(
        () => send({ op: 'input', data: { x: Math.sin(seq / 10 + i), z: Math.cos(seq / 10 + i), keys: seq % 24 === 0 ? 2 : 0 } }),
        50,
      );
      ws.once('close', () => clearInterval(loop));
    }
    bytes.fill(0);
    await wait(duration * 1000);
    const m = await metrics();
    const peak = Math.max(...bytes) / duration;
    console.log('Load test at ' + site, { count, seconds: duration, peakDownBytesPerSecond: Math.round(peak), ...m });
    assert.equal(active.filter(Boolean).length, count);
    assert.equal(m.population, count);
    assert(sockets.every((s) => s.readyState === 1));
  } finally {
    for (const s of sockets) s.close();
  }
}
try {
  for (let n = 0; n < 50; n++) {
    try {
      docker('exec', tmp, 'pg_isready', '-h', '127.0.0.1', '-U', 'postgres');
      break;
    } catch {
      await wait(300);
    }
  }
  await control.connect();
  // Temporary schemas share one database and the World owner advisory lock.
  await run('pnpm', ['exec', 'vitest', 'run', '--no-file-parallelism', '--testTimeout=30000', 'tests/world']);
  await boot();
  mkdirSync('artifacts/world-check', { recursive: true });
  const args = process.env.HK_SOFTWARE
    ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
    : ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])];
  browser = await chromium.launch({ args });
  const issues = [];
  const device = async (mobile) => {
    const context = await browser.newContext({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1100, height: 680 },
      locale: 'vi-VN',
      hasTouch: mobile,
      deviceScaleFactor: process.env.HK_SOFTWARE ? 0.6 : 1,
    });
    // SwiftShader draws two live clients and a takeover tab on the same CPU.
    // Keep CSS viewports and touch targets intact and lower the offscreen pixel count.
    if (process.env.HK_SOFTWARE)
      await context.addInitScript(() =>
        localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { quality: 'low' } })),
      );
    context.setDefaultTimeout(90000);
    return context.newPage();
  };
  const make = async (name, mobile = false) => {
    const page = await device(mobile);
    page.on('pageerror', (e) => issues.push(String(e)));
    page.on('request', (r) => {
      if (r.url().includes('/api/')) issues.push(r.url());
    });
    await page.goto(origin + '/?world');
    // Where there are callings he says first what he wants to be, and then who.
    const calling = page.getByRole('button', { name: 'Chọn lớp' });
    await page
      .locator('input[name=name]')
      .or(calling)
      .waitFor()
      .catch(async (error) => {
        await page.screenshot({ path: 'artifacts/world-check/entry-failure.jpg', timeout: 5000 }).catch(() => {});
        console.error('Entry failed', mobile ? 'mobile' : 'desktop', issues);
        throw error;
      });
    await wait(850);
    await page.screenshot({ path: 'artifacts/world-check/' + (mobile ? 'mobile-entry' : 'entry') + '.jpg' });
    if (await calling.isVisible()) {
      await calling.click();
      await page.getByRole('button', { name: /^Kiếm Sĩ/ }).click();
      await page.getByRole('button', { name: 'Làm Kiếm Sĩ' }).click();
    }
    await page.locator('input[name=name]').fill(name);
    await page.locator('form .button--primary').click();
    await page.locator('.world .vitals').waitFor();
    return page;
  };
  // Headless Chromium treats every tab as visible. On a CPU renderer, simulate
  // switching away while another tab loads. WorldApp suspends drawing, while
  // the real socket, heartbeats and session revocation keep running.
  const background = async (page, hidden) => {
    if (!process.env.HK_SOFTWARE) return;
    await page.evaluate((away) => {
      if (away) Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      else delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  };
  let a = await make('Trúc');
  await background(a, true);
  const b = await make('Lam', true);
  await background(a, false);
  await a.getByText(/2 người/).waitFor();
  await wait(1000);
  await a.screenshot({ path: 'artifacts/world-check/shore.jpg' });
  await b.screenshot({ path: 'artifacts/world-check/touch.jpg' });
  const ask = async (command) => a.keyboard.press(await keyOf(a, command));
  await ask('party');
  await a.getByRole('button', { name: 'Mời', exact: true }).click();
  await b.getByRole('button', { name: 'Đồng hành', exact: true }).click();
  await b.getByRole('button', { name: 'Đồng ý' }).click();
  await a.getByText('Thành viên · 2/4').waitFor();
  await wait(500);
  await b.screenshot({ path: 'artifacts/world-check/party.jpg' });
  await a.keyboard.press('Escape');
  await b.getByRole('button', { name: 'Đóng' }).click();
  await background(b, true);
  await ask('map');
  await wait(600);
  await a.screenshot({ path: 'artifacts/world-check/map.jpg' });
  await a
    .locator('.world-panel')
    .getByText(/Quỷ Môn · [0-9]+ m/)
    .click();
  await a
    .locator('.world-track')
    .getByText(/Quỷ Môn/)
    .waitFor();
  await a.keyboard.down('w');
  await wait(500);
  await a.keyboard.up('w');
  await a.keyboard.press('Space');
  await ask('second');
  await ask('book');
  await a.getByText('Chọn đường tu luyện').waitFor();
  await wait(500);
  await a.screenshot({ path: 'artifacts/world-check/forge.jpg' });
  await a.keyboard.press('Escape');
  await background(a, true);
  const another = await a.context().newPage();
  another.setDefaultTimeout(90000);
  another.on('pageerror', (e) => issues.push(String(e)));
  await another.goto(origin + '/?world');
  await another.locator('form .button--primary').click({ timeout: 90000 });
  await another.getByText('Nhân vật đang chơi ở tab khác.').waitFor({ timeout: 90000 });
  await another.getByRole('button', { name: 'Tiếp quản phiên' }).click();
  await a.getByRole('status').filter({ hasText: 'Phiên đã chuyển sang tab khác.' }).waitFor();
  await another.getByText(/2 người/).waitFor();
  await another.locator('.world .hud:not([inert]) .vitals').waitFor();
  await background(a, false);
  await ask('book');
  assert.equal(await a.getByRole('dialog').count(), 0);
  await a.close();
  a = another;
  assert.equal(await a.evaluate(() => localStorage.getItem('hon-kiem.school')), null);
  await a.getByRole('button', { name: 'Nhân vật · Trúc' }).click();
  await a.getByText('Đã lưu ở bến').waitFor();
  await a.getByRole('button', { name: 'Khôi phục', exact: true }).click();
  await a.getByRole('button', { name: 'Tạo mã khôi phục' }).click();
  const code = await a.getByLabel('Mã khôi phục', { exact: true }).inputValue();
  assert.equal(code.length, 39);
  await background(a, true);
  const otherDevice = await device(true);
  otherDevice.on('pageerror', (e) => issues.push(String(e)));
  await otherDevice.goto(origin + '/?world');
  await otherDevice.getByRole('button', { name: 'Dùng mã khôi phục' }).click();
  await otherDevice.locator('input[name=code]').fill(code);
  await otherDevice.getByRole('button', { name: 'Khôi phục', exact: true }).click();
  await otherDevice.getByRole('button', { name: 'Nhân vật · Trúc' }).waitFor();
  await a.getByText('Phiên trên thiết bị này đã kết thúc.').waitFor();
  assert.equal((await (await a.request.get(origin + '/world/session')).json()).name, null);
  const replay = await a.request.post(origin + '/world/session', {
    headers: { Origin: origin },
    data: { action: 'restore', code },
  });
  assert.equal(replay.status(), 403);
  await otherDevice.getByRole('button', { name: 'Nhân vật · Trúc' }).click();
  await otherDevice.getByRole('button', { name: 'Khôi phục', exact: true }).click();
  await otherDevice.getByRole('button', { name: 'Tạo mã khôi phục' }).waitFor();
  await wait(450);
  await otherDevice.screenshot({ path: 'artifacts/world-check/recovery.jpg' });
  await browser.close();
  browser = null;
  assert.deepEqual(issues, []);
  await stop();
  const { rows } = await control.query("SELECT hero->>'name' name FROM world_character ORDER BY created");
  assert.deepEqual(
    rows.map((r) => r.name),
    ['Trúc', 'Lam'],
  );
  const duration = Number(process.env.HK_LOAD_SECONDS || 12);
  assert(Number.isFinite(duration) && duration >= 0, 'Invalid HK_LOAD_SECONDS');
  if (duration > 0) {
    await boot();
    await load(20, duration, 'dock');
    await stop();
    await boot();
    await load(20, Math.max(30, duration), 'gate');
    await stop();
  }
  docker('exec', tmp, 'pg_dump', '-U', 'postgres', '-Fc', '-f', '/tmp/check.dump', 'postgres');
  docker('exec', tmp, 'createdb', '-U', 'postgres', 'restore_test');
  docker('exec', tmp, 'pg_restore', '-U', 'postgres', '-d', 'restore_test', '--exit-on-error', '/tmp/check.dump');
  const tables = docker(
    'exec',
    tmp,
    'psql',
    '-U',
    'postgres',
    '-Atc',
    "SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename LIKE 'world_%' ORDER BY 1",
  ).split('\n');
  // Every table, so a new one cannot be left out of a restore unnoticed.
  for (const table of ['world_character', 'world_receipt', 'world_hall', 'world_hall_log', 'world_identity'])
    assert(tables.includes(table), 'Missing ' + table);
  for (const table of tables) {
    const sql = 'SELECT md5(string_agg(row_to_json(t)::text, chr(10) ORDER BY row_to_json(t)::text)) FROM ' + table + ' t';
    const checksum = (name) => docker('exec', tmp, 'psql', '-U', 'postgres', '-Atc', sql, name);
    assert.equal(checksum('postgres'), checksum('restore_test'), 'Restore changed ' + table);
  }
  console.log('Backup and restore verified for ' + tables.length + ' tables');
  console.log('World browser and storage checks passed');
} finally {
  try {
    await browser?.close();
  } finally {
    try {
      await stop();
    } finally {
      await control.end().catch(() => {});
      docker('stop', '-t', '1', tmp);
    }
  }
}
