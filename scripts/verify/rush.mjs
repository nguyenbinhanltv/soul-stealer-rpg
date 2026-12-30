// Local in-memory server. No scores sent to production.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';
process.env.BOARD_FILE = ':memory:';
const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port: 4399 } });
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  const page = await browser.newPage({ viewport: { width: 740, height: 360 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(90000);
  await page.addInitScript(() => localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { quality: 'low', autoSlash:false, looks: false, patterns: true, focusTarget: true } })));
  await page.goto(server.resolvedUrls.local[0] + '?automation');
  await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
  await page.evaluate(() => {
    const { app } = window.__HON_KIEM__;
    cancelAnimationFrame(app.raf);
    app.showSandbox(true);
  });
  await page.getByText('Start Boss Rush',{exact:true}).click();
  // Drive the verdict boundary explicitly to cover all ten transitions without a combat bot.
  for(let gate=0; gate<10; gate++) {
    await page.evaluate(gate=>{
      const {app,hud,sim}=window.__HON_KIEM__;
      if (hud.get().rush.gate!==gate || sim.takeTape()) throw Error('Invalid gate');
      app.frame(1/60,false);
      const {player,duel}=sim.state;
      if (gate && player.hp !== Math.ceil(player.maxHp*0.6)) throw Error('Carryover health');
      player.hp=player.maxHp*0.4;
      duel.time=10;
      app.settle({unscathed:false});
    },gate);
    if (gate<9) {
      if (gate===0) await page.getByRole('button',{name:/^Next gate/}).click();
      else await page.evaluate(()=>window.__HON_KIEM__.app.nextGate());
    }
  }
  await page.getByText('Thập Quan complete',{exact:true}).waitFor();
  await page.getByRole('button',{name:/^Restart Boss Rush/}).click();
  const data=await page.evaluate(()=>{
    const {app,hud}=window.__HON_KIEM__;
    if (hud.get().rush.gate!==0) throw Error('Gate reset');
    for(let tick=0;tick<12000 && hud.get().screen==='playing';tick++) app.frame(1/60,false);
    if (hud.get().verdict?.marks.won !== false) throw Error('Missing loss');
    app.toTitle();
    return ['rush.v1','duels','record','challenges.v1'].map(k=>JSON.parse(localStorage.getItem('hon-kiem.'+k)));
  });
  assert.deepEqual(data,[{time:100,flawless:false},null,null,null]);
  assert.deepEqual(errors,[]);
  console.log('Ten gates, HP, clear, restart and defeat', data);
} finally {
  await browser?.close();
  await server.close();
}
