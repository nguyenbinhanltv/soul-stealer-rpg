// Local in-memory server. No scores sent to production.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';
process.env.BOARD_FILE = ':memory:';
const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port: 4491 } });
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  const page = await browser.newPage({ viewport: { width: 740, height: 360 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(150000);
  await page.addInitScript(() => localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { quality: 'low', autoSlash:false, looks: false, patterns: true, focusTarget: true } })));
  await page.goto(server.resolvedUrls.local[0] + '?automation');
  await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
  await page.evaluate(() => {
    const { app } = window.__HON_KIEM__;
    cancelAnimationFrame(app.raf);
    app.showSandbox(true);
  });
  await page.getByText('Make code',{exact:true}).click();
  const code=await page.getByLabel('Challenge code').inputValue();
  assert.match(code,/^hk1-/);
  await page.getByText('Join code',{exact:true}).click();
  const result=await page.evaluate(()=>{
    const {app,hud,sim}=window.__HON_KIEM__;
    const step=n=>{for(let i=0;i<n;i++)app.frame(1/60,false);};
    const check=(ok,text)=>{if(!ok)throw Error(text);};
    const seed=sim.state.seed;
    check(hud.get().practice.seed===seed,'Code seed');
    app.again();
    check(sim.state.seed===seed,'Retry seed');
    app.toTitle();
    app.practice({wave:1,blade:'standard',safe:true,biome:'spring',arts:true});
    app.changeStance();
    check(sim.state.stance==='Guard' && hud.get().stance==='Guard','Guard stance');
    app.changeStance();
    check(sim.state.stance==='Edge','Edge stance');
    step(5);
    check(!sim.takeTape(),'Practice recording');
    app.toTitle();
    app.practice({wave:3,blade:'standard',safe:true,biome:'spring',benchmark:true});
    for(let i=0;i<800 && sim.state.tick<1800;i++)app.frame(.083,false);
    check(sim.state.tick===1800,'Benchmark length');
    app.toTitle();
    app.startRush('glass');
    step(5);
    const half=sim.state.player.maxHp;
    app.startRush('attrition');
    check(half===Math.ceil(sim.state.player.maxHp/2),'Glass cap');
    app.toTitle();
    app.startRush('expedition');
    const seasons=['spring','summer','autumn','winter'];
    const foes=['warden','dragon','spider','rival'];
    for(let i=0;i<4;i++){
      step(2);
      const {duel,player,blessings,biome}=sim.state;
      check(duel.kind===foes[i] && biome===seasons[i],'Season '+i+' '+biome+' '+duel.kind);
      if(i)check(blessings.gale===1,'Persistent gift');
      if(i===2)check(player.hp===Math.ceil(player.maxHp*.75),'Shrine');
      player.hp=player.maxHp*.4;
      duel.time=10;
      app.settle({unscathed:false});
      if(i<3)app.nextGate(i===1?0:1);
    }
    check(hud.get().rush.best.time===40,'Expedition clear');
    check(!localStorage.getItem('hon-kiem.rush.v1'),'Rush record');
    app.toTitle();
    app.start();
    step(180);
    check(!sim.state.stance,'Stance reset');
    app.toTitle();
    app.openPage('records','runs');
    return {seed,half};
  });
  await page.getByText(/Race Ghost ·/).first().click();
  await page.evaluate(()=>{
    const {app,sim}=window.__HON_KIEM__;
    for(let i=0;i<60;i++)app.frame(1/60,false);
    if(!app.env.ghost || sim.state.tick!==app.ghost.sim.state.tick || sim.takeTape())throw Error('Ghost sync');
    app.again();
    if(!app.ghost || app.ghost.sim.state.tick!==0)throw Error('Ghost restart');
    app.toTitle();
    if(app.env.ghost || app.ghost)throw Error('Ghost cleanup');
  });
  assert.deepEqual(errors,[]);
  console.log('Codes, stances, Rush variants, expedition, ghost passed',result);
} finally {
  await browser?.close();
  await server.close();
}
