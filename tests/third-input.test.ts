import {it,expect,vi,afterEach} from 'vitest';
import {InputController,type InputHandlers} from '../src/engine/input';
import {createSim} from '../src/game/sim';
import {playTape,recorded} from '../src/game/tape';

function controls(){
 vi.stubGlobal('window',new EventTarget());
 const c=new InputController(new EventTarget() as HTMLElement,{} as InputHandlers);
 c.precise=c.enabled=true;
 return c;
}
afterEach(()=>vi.unstubAllGlobals());
it('holding slash across a formation change does not invent a release',()=>{
 const c=controls();
 c.setSlash(true);
 expect(c.sample().slash).toBe(true);
 c.press('formation');
 expect(c.sample()).toMatchObject({slash:true,formation:true});
 expect(c.sample().slash).toBe(true);
 c.dispose();
});
it('keeps the queued heading through cooldown and replay',()=>{
 const c=controls();
 const sim=recorded(createSim());
 sim.startRun({seed:321});
 c.setStick(1,0);
 c.press('dash');
 sim.step(c.sample());
 while(sim.state.player.dashCooldownLeft>0.06)sim.step(c.sample());
 c.press('dash');sim.step(c.sample());c.setStick(-1,0);
 for(let i=0;i<5;i++)sim.step(c.sample());
 expect(sim.state.player).toMatchObject({action:'dash',dashX:1});
 const copy=createSim();
 playTape(copy,sim.takeTape()!,321,()=>copy.drainEvents());
 expect(copy.state).toEqual(sim.state);
 c.dispose();
});

it('resets every edge in a reused tick sample without mutating standalone samples',()=>{
  const controlsForRun=controls();
  const out=controlsForRun.sample();
  controlsForRun.press('dash');
  expect(controlsForRun.sample(out)).toBe(out);
  expect(out.preciseDash).toBe(true);
  const previous={...out};
  controlsForRun.release();
  const idle=controlsForRun.sample();
  expect(out).toEqual(previous);
  expect(controlsForRun.sample(out)).toEqual(idle);
  controlsForRun.dispose();
});
