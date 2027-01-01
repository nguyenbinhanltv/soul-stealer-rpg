/** Exercise resume on a real, multi-site tape. No previous game or profile required.
 * node scripts/verify/workshop-climb.mjs [--dir=dist] [--out=artifacts/tu-nghe]
 * Add --before=<archived dist> to transfer a real local checkpoint across builds.
 */
import {strict as assert} from 'node:assert';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseArgs} from 'node:util';
import { launchTowerBrowser } from './tower-browser.mjs';
import {preview} from 'vite';
import {loadTrace,setTrace} from './workshop-camera.mjs';

const {values:{dir,out,before:oldDir}}=parseArgs({options:{before:{type:'string'},dir:{type:'string',default:'dist'},out:{type:'string',default:'artifacts/tu-nghe'}}});
mkdirSync(out,{recursive:true});
const {rehearse}=await loadTrace(out+'/climb');
const start={site:null,step:1,seed:321,calling:'seal',biome:'summer',demo:false};
const target=44211;
const savedRules=createHash('sha256').update(readFileSync((oldDir??dir)+'/rules.js')).digest('hex').slice(0,16);
const legacy=savedRules==='7a7915834d36fda6';
const trace=rehearse(start,target+1000,legacy);
assert.ok(trace.last>=target,'seed no longer reaches the saved floor');

process.env.BOARD_FILE=':memory:';
const serve=(outDir)=>preview({logLevel:'error',build:{outDir},preview:{host:'127.0.0.1',port:4424,strictPort:false,open:false}});
const server=await serve(dir);
let previous;
let browser;
try {
  browser=await launchTowerBrowser();
  const page=await browser.newPage({viewport:{width:1280,height:720},locale:'vi-VN'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  page.setDefaultTimeout(90000);
  await page.addInitScript(()=>localStorage.setItem('hon-kiem.settings',JSON.stringify({version:1,chosen:{language:'vi',quality:'medium',adaptive:false,sound:'off'}})));
  if(oldDir)previous=await serve(oldDir);
  await page.goto((previous||server).resolvedUrls.local[0]+'?automation');
  const ready=()=>page.waitForFunction(()=>window.__HON_KIEM__?.app.complete);
  const state=()=>page.evaluate(()=>{
    const {sim,hud,app}=window.__HON_KIEM__,s=sim.state,h=hud.get();
    const batch=app.scene.getObjectByName('vfx.telegraphs');
    return {
      snapshot:{tick:s.tick,seed:s.seed,calling:s.calling,hp:s.player.hp,kills:s.stats.kills,wave:s.wave.number,
        points:s.rank.points,marks:s.workshop.stamps,book:h.workshopStamps,screen:h.screen,site:s.workshop.site,
        season:s.biome,omen:s.omen?.id,signs:s.telegraphs.map(t=>t.id),casts:s.workshop.casts.map(c=>c.id),
        course:h.course},
      visible:batch.visible?batch.geometry.instanceCount:0,partial:window.partialUpdates,shown:h.workshop.site,
      rules:JSON.parse(localStorage.getItem('hon-kiem.workshops.local.v1')||'null')?.rules,
      legacy:!!s.workshop.options.legacySeal
    };
  });
  await ready();
  await setTrace(page,trace);
  for(let t=0;t<target;){
    t=Math.min(target,t+2600);
    await page.evaluate(t=>window.seekTrace(t),t);
  }
  await page.evaluate(()=>{
    const {app}=window.__HON_KIEM__;
    app.pause();
    app.frame(0);
  });
  const before=await state();
  assert.equal(before.snapshot.tick,target);
  assert.equal(before.snapshot.wave,16);
  assert.equal(before.snapshot.screen,'paused');
  if(previous){
    const stored=await page.evaluate(()=>Object.entries(localStorage).filter(([k])=>k.startsWith('hon-kiem.workshops.')));
    assert.ok(stored.some(([key])=>key==='hon-kiem.workshops.local.v1'));
    await page.addInitScript(entries=>{for(const [key,value] of entries)localStorage.setItem(key,value)},stored);
    await page.goto(server.resolvedUrls.local[0]+'?automation');
  }else await page.reload();
  await ready();
  const requests=[];
  page.on('request',req=>{const path=new URL(req.url()).pathname;if(path.endsWith('.glb'))requests.push(path)});
  await page.evaluate(()=>{
    const {app}=window.__HON_KIEM__;
    const layer=app.systems.find(s=>s.name==='vfx.telegraphs');
    const draw=layer.update.bind(layer);
    window.partialUpdates=0;
    layer.update=(frame,s)=>{
      if(app.restoring)window.partialUpdates++;
      draw(frame,s);
    };
    app.resumeWorkshop();
  });
  await page.waitForFunction(()=>{const {app,hud}=window.__HON_KIEM__;return !app.held&&hud.get().screen==='paused'});
  const after=await state();
  await page.screenshot({path:out+'/climb-resumed.jpg',quality:93});
  await page.keyboard.press('g');
  const route=page.locator('.atelier__route');
  await route.waitFor({timeout:8000});
  const map=await route.innerText();
  await page.screenshot({path:out+'/climb-route.jpg',quality:93});
  writeFileSync(out+'/climb.json',JSON.stringify({before,after,requests,map,errors},null,2));
  console.log('resume',after.snapshot.tick,'floor',after.snapshot.wave,'site',after.shown,'signs',after.snapshot.signs.length,'visible',after.visible,'partial',after.partial,'models',requests.length);
  assert.deepEqual(errors,[]);
  assert.equal(after.visible,after.snapshot.signs.length,'stray warnings on paused floor');
  assert.equal(after.partial,0,'rendered an intermediate tape position');
  assert.deepEqual(after.snapshot,before.snapshot);
  assert.ok(!requests.some(path=>/\/drum-[^/]+\.glb$/.test(path)),'downloaded models from an earlier site');
  assert.equal(after.shown,after.snapshot.site);
  assert.equal(before.rules,savedRules);
  assert.equal(after.legacy,legacy);
  assert.equal(after.rules,before.rules,'resume must not retag an old tape');
  assert.ok(['Lôi Vũ','Huyết Nguyệt','Giao Long'].every(label=>map.includes(label)),map);
  await page.evaluate(()=>window.__HON_KIEM__.app.dispose());
}finally{
  await browser?.close();
  for(const active of [server,previous]){
    active?.httpServer.close();
    active?.httpServer.closeAllConnections();
  }
}
