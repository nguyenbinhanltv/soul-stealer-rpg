/** Drive a fresh local workshop with the same controls as workshop-runs.ts.
 * Retain the inputs, scene cues and peak count for exact camera checks. */
import {botFor} from '../../tests/bot';
import {createSim} from '../../src/game/sim';
import {recorded} from '../../src/game/tape';
import type {PlayerInput} from '../../src/game/types';
import type {WorkshopStart} from '../../src/ui/store';

export function rehearse(start: WorkshopStart, limit=60*540, legacySeal=false){
  const {site,seed,calling,step,demo,biome}=start;
  const sim=recorded(createSim());
  const bot=botFor(calling,seed,{reaction:.1,awareness:1});
  const controls:PlayerInput[]=[];
  sim.startRun({seed,calling,biome,workshop:{site,step,demo,legacySeal}});
  const s=sim.state;
  const frames:Record<string,number>={quiet:17};
  const cues:unknown[]=[];
  let peak=-1,readability=-1;
  let previous='';
  while(s.phase==='playing'&&!s.workshop?.complete&&controls.length<limit){
    const input={...bot.decide(s)};
    controls.push(input);
    sim.step(input);
    const w=s.workshop!;
    const n=s.enemies.length;
    const visible=s.enemies.filter(e=>e.anim!=='spawn'&&e.hp>0);
    const fresh=w.casts.filter(c=>c.due-w.clock>9&&c.due-w.clock<61);
    // Only break ties between frames with the exact same population.
    const value=visible.length+visible.filter(e=>e.workshopRole).length*.15+Math.min(1,fresh.length)*.07;
    if(n>peak||n===peak&&value>readability){
      peak=n;
      readability=value;
      frames.crowd=s.tick;
    }
    const phase=s.boss?.phase;
    if(phase&&fresh.length)frames['boss'+phase]??=s.tick;
    if(s.wave.phase==='cleared')frames.cleared??=s.tick;
    if(w.effect)frames[w.effect.type]??=s.tick;
    const info=[s.wave.number,s.wave.phase,phase||0,w.successes,w.borrow,w.effect?.type??'',w.stamps.join(','),w.casts.map(c=>c.id+c.move+(c.locked?'!':'')+(c.fake?'?':'')+c.gaps).join(',')];
    const now=info.join('|');
    if(now!==previous){
      previous=now;
      cues.push([s.tick,...info,n,s.player.hp]);
    }
    sim.drainEvents();
  }
  if(frames.cleared)for(const [k,t] of [['rise',159],['bow',207],['return',257]] as const)frames[k]=frames.cleared+t;
  return {controls,frames,cues,peak,start,last:s.tick,complete:s.workshop?.complete,kills:s.stats.kills,hp:s.player.hp};
}
