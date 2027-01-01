/** Compare two production builds in the same browser. No writes to profiles or the public board.
 * node scripts/verify/workshop-gallery.mjs r1 medium --sites=paper,kiln
 * node scripts/verify/workshop-gallery.mjs r1 low --visits=5 --seconds=300
 * Use --dir=artifacts/map-enemy-loop/before/dist for an archived build.
 */
import { chromium } from 'playwright';
import { preview } from 'vite';
import { parseArgs } from 'node:util';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { BUDGET_WINDOW, MEMORY_BUDGET } from '../../src/render/gpuMemory.ts';

const { positionals: [name = 'current', quality = 'medium'], values } = parseArgs({
  allowPositionals: true,
  options: {
    sites: { type: 'string', default: 'paper,kiln,puppet,drum' },
    dir: { type: 'string', default: 'dist' },
    seconds: { type: 'string', default: '0' },
    visits: { type: 'string', default: '0' },
    season: { type: 'string', default: 'summer' },
    views: { type: 'string', default: 'quiet,fight,boss' },
    budget: { type: 'boolean' },
    pond: { type: 'boolean' },
    portraits: { type: 'boolean' },
    trace: { type: 'string' },
    stride: { type: 'string', default: '0' },
    phone: { type: 'boolean' },
    check: { type: 'boolean' },
    fixed: { type: 'boolean' },
    body: { type: 'string' },
    yellow: { type: 'boolean' },
    software: { type: 'boolean' },
  },
});
const sites = values.sites.split(','), seconds = Number(values.seconds), visits = Number(values.visits);
assert.ok(Object.hasOwn(BUDGET_WINDOW,quality),'quality should be low, medium or high');
assert.ok(!values.body||['male','female'].includes(values.body),'unknown body');
const [width,height,deviceScaleFactor] = values.phone ? [844,390,1] : values.budget ?
  BUDGET_WINDOW[quality] : [1280,720,1];
const stride=Number(values.stride);
assert.ok(Number.isSafeInteger(stride)&&stride>=0&&(!stride||values.trace),'--stride needs a positive number of frames with --trace');
const folder = 'artifacts/map-enemy-loop/' + name + '/' + quality;
mkdirSync(folder, {recursive: true});
const dest = file => folder + '/' + file;
const save = (file, object) => writeFileSync(dest(file+'.json'), JSON.stringify(object, null, 2));
const issues=[];
const samples=[];
let measured;
process.env.BOARD_FILE=':memory:';
const server = await preview({ logLevel:'error', build:{outDir:values.dir}, preview:{host:'127.0.0.1',port:4423,strictPort:false,open:false} });
let browser;
try {
  browser=await chromium.launch({
    channel:'chromium', headless:true,
    args:values.software ? ['--use-angle=swiftshader','--enable-unsafe-swiftshader'] :
      ['--enable-gpu','--ignore-gpu-blocklist',...(process.platform==='win32'?['--use-angle=d3d11']:[])],
  });
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor,locale:'vi-VN',hasTouch:!!values.phone});
  page.on('response',r=>{if(r.status()>=400)console.warn(r.status(),r.url())});
  page.on('pageerror',e=>{issues.push(e.stack);console.error(e.stack)});
  page.on('console',m=>{
    if(m.type()==='error'||(m.type()==='warning'&&/shader|invalid|GL_|context lost/i.test(m.text()))){
      if(issues.length<8)console.error(m.text().slice(0,2000));
      issues.push(m.text());
    }
  });
  page.setDefaultTimeout(90000);
  await page.addInitScript(s=>localStorage.setItem('hon-kiem.settings',JSON.stringify({version:1,chosen:s})),{
    quality,language:'vi',sound:'off',...(values.fixed&&{adaptive:false}),...(values.yellow && {warning:'yellow',patterns:true}),
  });
  await page.goto(server.resolvedUrls.local[0]+'?automation');
  await page.waitForFunction(()=>window.__HON_KIEM__?.app.complete);
  const device=await page.evaluate(({quality,sites,season,body,monitor})=>{
    const {app,sim,hud}=window.__HON_KIEM__;
    if(body)app.setBody(body);
    const gl=app.renderer.getContext(), debug=gl.getExtension('WEBGL_debug_renderer_info');
    let peak;
    if(monitor){
      window.beginTrace=()=>{peak=undefined};
      window.traceMemory=()=>{
        const mem=app.memory.report();
        if(!peak||mem.total>peak.total)peak={...mem,tick:sim.state.tick};
      };
      const sample=()=>{
        window.traceMemory();
        window.watchMemory=requestAnimationFrame(sample);
      };
      sample();
    }
    window.readFrame=()=>{
      const s=sim.state, g=app.memory.report(), r=app.renderer.info;
      const names=[];
      app.scene.traverseVisible(o=>{if(o.name?.startsWith('workshop'))names.push(o.name)});
      return {site:s.workshop?.site,step:s.wave.number,calling:s.calling,tick:s.tick,foes:s.enemies.length,
        casts:s.workshop?.casts.map(c=>[c.move,c.due-s.workshop.clock,c.gaps]),
        quality:hud.get().settings.quality,body:hud.get().body,draws:r.render.calls,triangles:r.render.triangles,...r.memory,programs:r.programs?.length,
        gpu:g,peak,MiB:+(g.total/1048576).toFixed(2),names};
    };
    window.visit=(site,step,calling,invulnerable=false)=>{
      peak=undefined;
      app.frozen=false;
      if(site)app.startWorkshop({site,step,biome:season,calling,seed:321});
      else app.practice({wave:step,biome:season,safe:true,blade:'standard',seed:321});
      if(invulnerable)sim.debug.setInvulnerable(true);
    };
    return {renderer:debug&&gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),timerQuery:!!gl.getExtension('EXT_disjoint_timer_query_webgl2'),
      width:innerWidth,height:innerHeight,dpr:devicePixelRatio,quality,sites,season,body,adaptive:hud.get().settings.adaptive};
  },{quality,sites,season:values.season,body:values.body,monitor:!!visits||!!values.budget||!!stride});
  console.log(device);
  if(values.fixed)assert.equal(device.adaptive,false);
  const settle=async()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(window.readFrame())))));
  const visit=async(site,step,calling)=>{
    await page.evaluate(a=>window.visit(...a),[site,step,calling]);
    try {
      await page.waitForFunction(()=>!window.__HON_KIEM__.app.held&&window.__HON_KIEM__.sim.state.tick>=10);
    } catch(error) {
      console.error('Visit failed',site,step,calling,await page.evaluate(()=>{
        const {sim,hud,app}=window.__HON_KIEM__;
        return {held:app.held,phase:sim.state.phase,screen:hud.get().screen,freeze:app.frozen,...window.readFrame()};
      }));
      throw error;
    }
  };
  if(values.portraits){
    // Model review only. Use the actual pooled skins and pose frozen in play,
    // then restore the original camera and scene before resuming. Gameplay
    // samples above and below always keep the ordinary camera, UI and lights.
    const clips=[];
    for(const site of sites){
      const seen=new Set();
      for(const step of [3,4,5]){
        await visit(site,step,'sword');
        await page.waitForFunction(step=>{
          const {sim,app,hud}=window.__HON_KIEM__;
          const s=sim.state, roles=s.enemies.filter(e=>e.workshopRole&&e.anim!=='spawn'&&e.hp>0);
          if(app.held||s.tick<130||hud.get().entrance)return false;
          if(step===3&&new Set(roles.map(e=>e.workshopRole)).size<2&&s.tick<360)return false;
          if(step===4&&!roles.some(e=>e.workshopElite)&&s.tick<360)return false;
          app.frozen=true;return true;
        },step);
        const roles=await page.evaluate(()=>{
          const {sim,app}=window.__HON_KIEM__;
          const frames=app.scene.children.filter(o=>o.isSkinnedMesh&&o.name.startsWith('workshop-'));
          return frames.map(o=>{
            const enemies=sim.state.enemies.filter(e=>'workshop-'+e.workshopRole===o.name);
            const gap=e=>Math.hypot(o.position.x-e.x,o.position.z-e.z);
            const owner=enemies.sort((a,b)=>gap(a)-gap(b))[0];
            return {id:o.id,role:owner.workshopRole+(owner.workshopElite?'-elite':''),pose:owner.anim,faces:o.geometry.index.count/3,bones:o.skeleton.bones.length};
          });
        });
        for(const entry of roles){
          if(seen.has(entry.role))continue;
          seen.add(entry.role);
          for(const [angle,label] of [[.48,'front'],[-2.15,'back']]){
            await page.evaluate(({id,angle})=>{
              const {app}=window.__HON_KIEM__,{scene,post}=app;
              const skin=scene.getObjectById(id);
              const draw=post.render;
              const camera=app.camera.clone();
              skin.computeBoundingBox();
              const size=skin.boundingBox.getSize(skin.position.clone()).multiplyScalar(skin.scale.x);
              const center=skin.localToWorld(skin.boundingBox.getCenter(skin.position.clone()));
              const d=Math.max(size.y,size.x,size.z)*3.12;
              const yaw=skin.rotation.y+angle;
              camera.fov=30;camera.near=.02;
              camera.position.set(center.x+Math.sin(yaw)*d,center.y+.32*d,center.z+Math.cos(yaw)*d);
              camera.lookAt(center);camera.updateProjectionMatrix();camera.updateMatrixWorld();
              post.render=function(s,_,...rest){
                const hidden=s.children.filter(o=>o!==skin&&o.visible&&!o.isLight);
                const bg=s.background;
                for(const o of hidden)o.visible=false;
                s.background=skin.material.color.clone().setHex(0x323744);
                try{return draw.call(this,s,camera,...rest)}
                finally{for(const o of hidden)o.visible=true;s.background=bg}
              };
              window.restoreWorkshopView=()=>{post.render=draw};
            },{id:entry.id,angle});
            await settle();
            const side=Math.floor(height*.706);
            await page.screenshot({path:dest(entry.role+'-'+label+'.jpg'),clip:{x:Math.round((width-side)/2),y:Math.round((height-side)/2),width:side,height:side},quality:95});
            await page.evaluate(()=>window.restoreWorkshopView());
          }
          clips.push({site,...entry});
          console.log('skin',entry.role,entry.bones,entry.faces,entry.pose);
        }
      }
      save('skins',{device,clips,issues});
      assert.equal(seen.size,4,site+' should show two species, elite and lord');
    }
  }
  if(values.trace){
    const {loadTrace,setTrace}=await import('./workshop-camera.mjs');
    const {rehearse}=await loadTrace(dest('runner'));
    for(const site of sites)for(const calling of values.trace.split(',')){
      const trace=rehearse({site,step:1,calling,biome:values.season,seed:321});
      const {controls,...log}=trace;
      assert.ok(log.complete,site+' '+calling);
      save(site+'-'+calling+'-trace',log);
      await setTrace(page,trace,stride);
      const frames=values.views.split(',').map(key=>[key,log.frames[key]]).filter(([,tick])=>tick).sort((a,b)=>a[1]-b[1]);
      for(const [view,tick] of [...frames,['complete',trace.last]]){
        const end=await page.evaluate(t=>window.seekTrace(t),tick);
        const shot=await settle();
        assert.equal(shot.tick,tick);
        if(view==='crowd')assert.equal(shot.foes,trace.peak);
        if(['rise','bow','return'].includes(view))assert(shot.names.some(x=>x.startsWith('workshop.curtain.')));
        if(view==='complete'){
          assert.equal(end.complete,true);
          assert.equal(end.kills,trace.kills);
          assert.equal(end.hp,trace.hp);
          assert.equal(end.step,controls.length);
        }
        console.log(site,calling,view,shot.tick,shot.foes,shot.MiB,end.hp);
        samples.push({view,...shot});
        save('trace',{device,stride,samples,issues});
        await page.screenshot({path:dest(site+'-'+calling+'-'+view+'.jpg'),quality:96});
      }
    }
  }
  if(!visits&&!seconds&&!values.portraits&&!values.trace){
    for(const site of sites){
      for(const view of values.views.split(',')){
        const [step,calling,tick]={quiet:[1,'sword',17],fight:[4,'fist',145],boss:[5,'seal',55],edge:[1,'sword',26],side:[1,'sword',26],pair:[3,'seal',115],pan:[1,'sword',69],hold:[4,'fist',130],answer:[5,'sword',105],lock:[5,'fist',100],press:[1,'fist',130]}[view];
        await visit(site,step,calling);
        if(view==='edge'||view==='side')await page.keyboard.down(view==='edge'?'KeyW':'KeyD');
        await page.waitForFunction(({view,tick})=>{
          const {sim,app,hud}=window.__HON_KIEM__, s=sim.state;
          if(s.tick<tick||app.held)return false;
          if(view==='edge'&&s.player.z>-10&&s.tick<285)return false;
          if(view==='side'&&s.player.x<10&&s.tick<285)return false;
          if(['boss','answer','lock'].includes(view)&&hud.get().entrance)return false;
          if(view==='hold'&&!s.workshop.casts.some(c=>c.move==='beat'&&c.fake&&c.due-s.workshop.clock<58&&c.due-s.workshop.clock>39))return false;
          if(view==='answer'&&!s.workshop.casts.some(c=>c.move==='answer'&&c.locked&&c.due-s.workshop.clock<=58))return false;
          if(view==='lock'&&!s.workshop.casts.some(c=>c.move==='rail'&&c.locked&&!c.calf&&c.due-s.workshop.clock<32))return false;
          if(view==='press'&&!s.workshop.casts.some(c=>c.due-s.workshop.clock>5&&c.due-s.workshop.clock<15))return false;
          if(['boss','fight','pair'].includes(view)&&s.tick<650&&!s.workshop.casts.some(c=>c.due-s.workshop.clock>=9&&s.workshop.clock-c.born>=16))return false;
          app.frozen=true;
          return true;
        },{view,tick});
        if(view==='edge'||view==='side')await page.keyboard.up(view==='edge'?'KeyW':'KeyD');
        const result=await settle();
        assert.equal(result.site,site); assert.equal(result.step,step);assert.equal(result.calling,calling);
        console.log(view, JSON.stringify(result));
        // The preceding view may have been a boss. Its fading bar and advice belong to that floor only.
        const titles = await page.locator('.hud .boss__name').count();
        assert.equal(titles, step === 5 ? 1 : 0, site + ' ' + view + ' boss bar');
        samples.push({view,...result});
        await page.screenshot({path:dest(site+'-'+view+'.jpg'),quality:95});
        save('gallery',{device,samples,issues});
      }
    }
  }
  if(visits){
    // Return to the same pond and compare like with like. Keep the old pond's caches hot.
    for(let i=0;i<visits;i++){
      for(const site of [...sites,null]){
        for(const step of site?[3,4,5]:[1]){
          await visit(site,step,site?['sword','fist','seal'][step-3]:'sword');
          // Exercise the actual actor pools. At tick 100 the banners are still
          // moving aside, so a scene change alone would only test the floor.
          await page.waitForFunction(site=>{
            const s=window.__HON_KIEM__.sim.state;
            return s.tick>=155 && (!site || s.enemies.some(e=>e.workshopRole&&e.anim!=='spawn'));
          },site);
          const sample=await settle();
          if(!site)assert.deepEqual(sample.names,[]);
          else assert.ok(sample.names.some(name=>name.startsWith('workshop-')),site+' loaded an actor');
          samples.push({cycle:i,...sample});
          console.log(i,site,step,sample.MiB,sample.geometries,sample.textures,sample.programs,sample.names.length);
        }
      }
      save('visits',{device,samples,issues});
    }
  }
  if(seconds){
    await page.evaluate(site=>window.visit(site,1,'sword',true),values.pond?null:sites[0]);
    await page.waitForFunction(()=>window.__HON_KIEM__.sim.state.tick>=45);
    const report=await page.evaluate(async({sites,seconds,pond})=>{
      const draws=[], triangles=[], deltas=[], steady=[], transitions=[], checkpoints=[], stalls=[];
      // Include the first draw and load stalls in each destination's distribution.
      // The aggregate alone can hide a single expensive arena.
      const perSite = new Map();
      let peakBytes=0, transitionEnd=0;
      const next=()=>new Promise(requestAnimationFrame);
      const stats=a=>{
        if(!a.length)return null;
        a.sort((x,y)=>x-y);
        const percentile=p=>Math.round(a[Math.ceil(a.length*p)-1]*100)/100;
        return {p50:percentile(.5),p95:percentile(.95),p99:percentile(.99),max:percentile(1)};
      };
      const start=await next();
      let prev=start,change=0,last=-1;
      do {
        const t=await next(), elapsed=t-start;
        const ms=t-prev;
        const {app,sim}=window.__HON_KIEM__;
        if(app.held)transitionEnd=t+1000;
        const loading=prev<transitionEnd;
        deltas.push(ms);(loading?transitions:steady).push(ms);
        if(ms>=100)stalls.push({at:elapsed,ms,loading,site:sim.state.workshop?.site,tick:sim.state.tick});
        const bytes = app.memory.report().total;
        peakBytes=Math.max(peakBytes,bytes);
        prev=t;
        const {render}=window.__HON_KIEM__.app.renderer.info;
        draws.push(render.calls);
        triangles.push(render.triangles);
        const site = pond ? 'pond' : sites[change % sites.length];
        if (!perSite.has(site)) perSite.set(site, { frames: [], draws: [], triangles: [], peakBytes: 0, stalls: 0 });
        const sample = perSite.get(site);
        sample.frames.push(ms);
        sample.draws.push(render.calls);
        sample.triangles.push(render.triangles);
        sample.peakBytes = Math.max(sample.peakBytes, bytes);
        if (ms >= 100) sample.stalls++;
        if(elapsed>1000*(last+1)){
          last++;
          checkpoints.push(window.readFrame());
        }
        if(elapsed>=15000*(change+1)&&elapsed<seconds*1000){
          change++;
          transitionEnd=t+1000;
          window.visit(pond?null:sites[change%sites.length],1+(change%5),'sword',true);
        }
      }while(prev-start<seconds*1000);
      const bySite = Object.fromEntries(Array.from(perSite, ([site, s]) => [site, {
        frames: s.frames.length, frameMs: stats(s.frames), stalls: s.stalls,
        draws: stats(s.draws), triangles: stats(s.triangles), peakMiB: +(s.peakBytes / 1048576).toFixed(3),
      }]));
      return {seconds:(prev-start)/1000,frames:deltas.length,fps:deltas.length*1000/(prev-start),change,bySite,
        frameMs:stats(deltas),steadyMs:stats(steady),loadingMs:stats(transitions),stalls,draws:stats(draws),triangles:stats(triangles),
        peakMiB:+(peakBytes/1048576).toFixed(3),peakBytes,checkpoints};
    },{sites,seconds,pond:!!values.pond});
    const {checkpoints,stalls,...rest}=report;
    console.log(rest,'frames >=100 ms',stalls.length);
    measured=report;
    save(values.pond?'pond':'perf',{device,...report,issues});
  }
  const disposal=await page.evaluate(()=>{
    const {app}=window.__HON_KIEM__, {info}=app.renderer;
    if(window.watchMemory)cancelAnimationFrame(window.watchMemory);
    app.dispose();
    return { ...info.memory,programs:info.programs?.length,gpu:app.memory.report() };
  });
  console.log('disposed',disposal);
  save('end',{device,disposal,issues});
  assert.deepEqual(issues,[]);
  if(values.check){
    assert.equal(disposal.geometries,0);
    assert.equal(disposal.textures,0);
    assert.equal(disposal.gpu.total,0);
    const peak=Math.max(measured?.peakBytes??0,...samples.map(sample=>Math.max(sample.gpu.total,sample.peak?.total??0)));
    assert.ok(peak<=MEMORY_BUDGET[quality],`${peak} bytes exceed ${quality} budget`);
    if(values.fixed&&visits>=3){
      // After one warm-up lap the same pond, figure, weather and display
      // settings should request the same storage on every return.
      const pond=samples.filter(s=>!s.site).slice(1);
      for(const item of pond.slice(1)){
        assert.equal(item.geometries,pond[0].geometries);
        assert.equal(item.textures,pond[0].textures);
        assert.equal(item.programs,pond[0].programs);
        assert.deepEqual(item.gpu,pond[0].gpu);
      }
    }
    if(values.body)for(const item of samples)assert.equal(item.body,values.body);
    if (measured) {
      const limit = quality === 'low' ? 33.3 : 20;
      const groups = Object.entries(measured.bySite);
      assert.equal(groups.reduce((sum, [, s]) => sum + s.frames, 0), measured.frames);
      assert.equal(groups.reduce((sum, [, s]) => sum + s.stalls, 0), measured.stalls.length);
      if (quality !== 'high') {
        assert.ok(measured.frameMs.p95 <= limit, 'P95');
        for (const [site, s] of groups) assert.ok(s.frameMs.p95 <= limit, site + ' P95');
      }
    }
  }
}finally{
  await browser?.close();
  server.httpServer.close();
  server.httpServer.closeAllConnections();
}
