// Local in-memory server. No scores sent to production.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';
process.env.BOARD_FILE = ':memory:';
const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port: 4398 } });
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(90000);
  await page.addInitScript(() => localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { quality: 'low', autoSlash:false, looks: false, patterns: true, focusTarget: true } })));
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
  const info = await page.evaluate(() => {
    const { app, sim, hud } = window.__HON_KIEM__;
    cancelAnimationFrame(app.raf);
    app.start();
    const states = [];
    for (let i=0; i<15000 && hud.get().screen==='playing'; i++) {
      app.frame(1/60,false);
      states[sim.state.tick] = sim.state.player.hp;
    }
    if (!hud.get().rewindReady) throw Error('No recorded defeat at tick ' + sim.state.tick);
    const tick = sim.state.tick - 180;
    return [tick,states[tick],sim.state.seed];
  });
  await page.getByText('Rewind 3s',{exact:true}).click();
  const replay = await page.evaluate(() => {
    const { app, sim, hud } = window.__HON_KIEM__;
    for (let i=0;i<500 && app.restoring;i++) app.frame(0,false);
    if (hud.get().screen!=='paused' || !hud.get().drill) throw Error('Cannot take over');
    const counted=app.ledger.suffered.reduce((total,[,damage])=>total+damage,0);
    if(counted!==sim.state.stats.damageTaken)throw Error('Stale damage ledger');
    const state = [sim.state.tick,sim.state.player.hp,sim.state.seed];
    app.resume();
    app.input.stick.x=0.8;
    for (let i=0;i<15;i++) app.frame(1/60,false);
    if (sim.state.tick <= state[0] || sim.takeTape()) throw Error('Invalid drill');
    app.pause();
    app.again();
    for (let i=0;i<500 && app.restoring;i++) app.frame(0,false);
    if (sim.state.tick!==state[0]) throw Error('Cannot repeat');
    app.toTitle();
    return state;
  });
  assert.deepEqual(info,replay);
  assert.equal(await count(),1);
  assert.deepEqual(errors,[]);
  console.log('Rewind, takeover and repeat matched',info);
} finally {
  await browser?.close();
  await server.close();
}
