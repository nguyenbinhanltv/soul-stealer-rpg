// Local in-memory server. No scores sent to production.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { preview } from 'vite';
process.env.BOARD_FILE = ':memory:';
const server = await preview({ logLevel: 'error', preview: { host: '127.0.0.1', port: 4393 } });
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'] });
  const page = await browser.newPage({ viewport: { width: 740, height: 360 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||/GL_INVALID|GL_OUT_OF_MEMORY|shader error/i.test(m.text()))errors.push(m.text());});
  page.setDefaultTimeout(150000);
  await page.addInitScript(() => localStorage.setItem('hon-kiem.settings', JSON.stringify({ version: 1, chosen: { quality: 'low', autoSlash:false, looks: false, patterns: true, focusTarget: true } })));
  await page.goto(server.resolvedUrls.local[0] + '?automation');
  await page.waitForFunction(() => window.__HON_KIEM__?.app.complete);
  await page.evaluate(() => {
    const { app } = window.__HON_KIEM__;
    cancelAnimationFrame(app.raf);
    app.showSandbox(true);
  });
  await page.getByText('Enter school',{exact:true}).click();
  await page.evaluate(()=>{
    const {app,sim,hud}=window.__HON_KIEM__;
    if (!sim.state.school || !hud.get().practice.school) throw Error('Not in school');
    app.toggleDebug();
    app.frame(1/60);
  });
  await page.getByText('Combat windows',{exact:true}).click();
  await page.getByText('Hitboxes · cut/bolt/wave',{exact:true}).waitFor();
  assert.ok(await page.locator('.perf__windows').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  await page.screenshot({path:'artifacts/school-inspector.png'});
  const result=await page.evaluate(()=>{
    const {app,sim,hud}=window.__HON_KIEM__;
    const steps=n=>{ for(let i=0;i<n;i++)app.frame(1/60,false); };
    const {player}=sim.state;
    app.input.press('dash');
    steps(5);
    app.input.setSlash(true);
    steps(1);
    app.input.setSlash(false);
    steps(18);
    if(!sim.state.school.finishers || sim.takeTape())throw Error('Finisher or tape');
    app.frame(1/60);
    const marks=app.scene.getObjectByName('vfx.school');
    if(!marks?.visible || marks.geometry.instanceCount<1) throw Error('Missing debug volumes');
    if(sim.state.contact.tick<0)throw Error('Missing sword contact');
    const gl=app.renderer.getContext();
    if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error');
    const snapshot={hp:player.maxHp,action:player.action,finishers:sim.state.school.finishers};
    steps(180);
    app.pause();
    app.again();
    if (!sim.state.school || sim.state.school.finishers) throw Error('Retry retained counters');
    app.toTitle();
    if (sim.state.school) throw Error('School retained');
    app.toggleDebug();
    app.start();
    steps(30);
    if(hud.get().practice || sim.state.school || !sim.snapshotTape())throw Error('Ordinary run');
    app.toTitle();
    history.replaceState(null,'','?automation&school=off');
    app.showSandbox(true);
    return snapshot;
  });
  await page.getByText('Start Boss Rush',{exact:true}).waitFor();
  assert.equal(await page.getByText('Enter school',{exact:true}).count(),0);
  const memory=await page.evaluate(()=>{
    const {app}=window.__HON_KIEM__;
    app.dispose();
    return app.renderer.info.memory;
  });
  assert.equal(memory.geometries,0);
  assert.ok(memory.textures<=2);
  assert.deepEqual(errors,[]);
  console.log('School, F3, finisher, retry, normal run and kill switch',result,memory);
} finally {
  await browser?.close();
  await server.close();
}
