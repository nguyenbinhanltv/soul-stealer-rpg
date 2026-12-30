// Local in-memory server. No scores sent to production.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';
process.env.BOARD_FILE = ':memory:';
const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port: 4397 } });
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(90000);
  await page.addInitScript(() => localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { quality: 'low', looks: false, patterns: true, focusTarget: true } })));
  await page.goto(server.resolvedUrls.local[0] + '?automation');
  await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
  const count = () => page.evaluate(async () => {
    const db = await new Promise((resolve,reject) => {
      const open = indexedDB.open('hon-kiem-saves');
      open.onsuccess = () => resolve(open.result);
      open.onerror = reject;
    });
    const request = db.transaction('records').objectStore('records').get('hon-kiem.history.v1');
    const raw = await new Promise((resolve,reject) => {request.onsuccess = () => resolve(request.result); request.onerror = reject;});
    db.close();
    return JSON.parse(raw).entries.length;
  });
  const before = await page.evaluate(() => {
    const { app, sim } = window.__HON_KIEM__;
    cancelAnimationFrame(app.raf);
    app.start();
    for (let i = 0; i < 120; i++) app.frame(1/60, false);
    const pos = [sim.state.player.x, sim.state.player.z, sim.state.tick];
    app.toTitle();
    app.openPage('records', 'runs');
    return pos;
  });
  await page.locator('summary').filter({ hasText: 'Floor ' }).first().click();
  await page.getByText('Watch replay', { exact: true }).first().click();
  const after = await page.evaluate(() => {
    const { app, sim } = window.__HON_KIEM__;
    app.speed(0);
    app.seek(90);
    for (let i = 0; i < 200 && sim.state.tick < 90; i++) app.frame(0,false);
    app.seek(20);
    for (let i = 0; i < 200 && sim.state.tick !== 20; i++) app.frame(0,false);
    if (sim.state.tick !== 20) throw Error('Cannot seek backwards');
    app.speed(1);
    for (let i = 0; i < 102; i++) app.frame(1/60,false);
    app.frame(0);
    const pos = [sim.state.player.x, sim.state.player.z, sim.state.tick];
    app.toTitle();

    return pos;
  });
  assert.deepEqual(after, before);
  assert.equal(await count(),1);
  await page.evaluate(() => window.__HON_KIEM__.app.openPage('records', 'runs'));
  await page.getByText('New offline run', { exact: true }).click();
  const saved = await page.evaluate(() => {
    const { app, sim } = window.__HON_KIEM__;
    app.input.stick.x = 0.72;
    for (let i = 0; i < 220; i++) app.frame(1/60, false);
    app.pause();
    const state = [sim.state.player.x, sim.state.player.z, sim.state.tick, sim.state.seed];
    app.toTitle();
    return state;
  });
  await page.waitForFunction(() => window.__HON_KIEM__.hud.get().screen === 'title');
  assert.equal(await count(),1);
  // Exercise the same download/import path as a player moving a V2 profile.
  await page.evaluate(() => window.__HON_KIEM__.app.openSettings());
  const download = page.waitForEvent('download');
  await page.getByText('Save backup',{exact:true}).click();
  const file = await (await download).path();
  const { readFile } = await import('node:fs/promises');
  const raw = await readFile(file,'utf8');
  const copy = JSON.parse(raw);
  assert.equal(copy.version,2);
  assert.equal(JSON.parse(copy.extra['hon-kiem.offline.v1']).ticks,saved[2]);
  assert.equal(JSON.parse(copy.extra['hon-kiem.history.v1']).entries.length,1);
  assert.equal(JSON.parse(copy.extra['hon-kiem.challenges.v1']).current.runs,1);
  // The DB still has the intact checkpoint. Importing a truncated tape
  // makes it the previous generation and exercises replay-time failover.
  const broken=JSON.parse(copy.extra['hon-kiem.offline.v1']);
  broken.tape=broken.tape.slice(0,4);
  copy.extra['hon-kiem.offline.v1']=JSON.stringify(broken);
  await page.evaluate(() => localStorage.removeItem('hon-kiem.challenges.v1'));
  page.once('dialog',dialog=>dialog.accept());
  await Promise.all([page.waitForEvent('load'),page.locator('input[type=file]').setInputFiles({name:'profile.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(copy))})]);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('hon-kiem.challenges.v1')).current.runs),1);
  await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
  await page.evaluate(() => window.__HON_KIEM__.app.openPage('records', 'runs'));
  // The calling stands before it, once there is a choice of them.
  await page.getByRole('button', { name: /Continue floor/ }).click();
  await page.waitForFunction(() => window.__HON_KIEM__.hud.get().screen === 'paused');
  const back = await page.evaluate(() => {
    const { app, sim, hud } = window.__HON_KIEM__;
    if (!hud.get().offline) throw Error('Invalid offline result');
    const state = [sim.state.player.x, sim.state.player.z, sim.state.tick, sim.state.seed];
    app.dispose();
    return state;
  });
  assert.deepEqual(back, saved);
  assert.equal(await count(),1);
  console.log('Restored offline checkpoint', back);
  assert.deepEqual(errors, []);
  console.log('Playback matched', before);
} finally {
  await browser?.close();
  await server.close();
}
