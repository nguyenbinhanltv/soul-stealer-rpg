/** Helpers for reproducing camera frames of an actual run in a production build.
 * The input source and animation driver are swapped only on an automation page. */
import {build} from 'vite';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

export async function loadTrace(dir='artifacts/map-enemy-loop/trace'){
  await build({configFile:false,publicDir:false,logLevel:'error',build:{
    ssr:true,outDir:dir,target:'node20',emptyOutDir:false,minify:false,
    rolldownOptions:{input:'scripts/verify/workshop-trace.ts',output:{entryFileNames:'trace.mjs'}}
  }});
  return import(pathToFileURL(resolve(dir,'trace.mjs')).href);
}

export async function setTrace(page,trace,stride=0){
  await page.evaluate(({start,controls,stride})=>{
    const {app,sim,hud}=window.__HON_KIEM__;
    app.framesEnabled=false;
    cancelAnimationFrame(app.raf);
    app.frozen=false;
    window.beginTrace?.();
    app.startWorkshop(start);
    let step=0;
    app.nextInput=()=>{
      const input=controls[step++];
      if(!input)throw Error('end of controls at tick '+sim.state.tick);
      return input;
    };
    app.frame(0);
    const ready=async()=>{
      const since=performance.now();
      while(app.held){
        if(performance.now()-since>60000)throw Error('asset timeout at '+sim.state.tick+' '+hud.get().error);
        await new Promise(done=>setTimeout(done,12));
        app.frame(0,false);
      }
    };
    window.seekTrace=async tick=>{
      let cycles=0;
      while(sim.state.tick<tick){
        await ready();
        const draw=stride>0&&cycles%stride===0;
        app.frame(1/60,draw);
        if(draw)window.traceMemory?.();
        if(++cycles>controls.length*4+500)throw Error('trace stalled at '+sim.state.tick);
        if(sim.state.phase!=='playing')throw Error('run stopped at '+sim.state.tick);
      }
      await ready();
      app.hudTimer=0;
      app.frame(0);
      return {step,complete:sim.state.workshop?.complete,kills:sim.state.stats.kills,hp:sim.state.player.hp};
    };
    window.assetsReady=ready;
    return ready();
  },{start:trace.start,controls:trace.controls,stride});
}
