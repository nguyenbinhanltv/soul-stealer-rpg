import { openTape, type LocalRoute } from '../game/tape';
import type {createSim} from '../game/sim';
import type {Ledger} from './ledger';
import {isStopped} from './stopped';

import type { Bane,GameEvent,PlayerInput } from '../game/types';
const actions = ['dash','slash','volley','wheel','myriad','formation','toggleAuto','cycleTarget','thrust','chain'] as const;
/** What happened, for the page to put into words. */
type Happened =
  | { category:'Input'; act:typeof actions[number] }
  | { category:'Technique'; act:'still'|'parry'|'dash'|'ward' }
  | { category:'Damage'; damage:number; by:Bane };
export type Marker = { tick:number } & Happened;
export class ReplayIndex {
  marks:Marker[]=[];
  private through=-1;
  private held=0;
  private mark(tick:number,happened:Happened) {
    this.marks=[...this.marks.slice(-255),{tick,...happened}];
  }
  private read=(input:Readonly<PlayerInput>)=>{
    const tick=this.sim.state.tick;
    let bits=0;
    for(let i=0;i<actions.length;i++)if(input[actions[i]]){
      bits |= 1<<i;
      if(tick>this.through && !(this.held & (1<<i))) this.mark(tick,{category:'Input',act:actions[i]});
    }
    if(tick>this.through)this.held=bits;
  };
  events(events:readonly GameEvent[]){
    const tick=this.sim.state.tick;
    if(tick<=this.through)return;
    this.through=tick;
    for(const e of events){
      if(e.type==='playerHit')this.mark(tick,{category:'Damage',damage:e.damage,by:e.by});
      const act=e.type==='still'||e.type==='dash'||e.type==='parry'?e.type:isStopped(e)?'ward':null;
      if(act)this.mark(tick,{category:'Technique',act});
    }
  }
  private keys=new Map<number,()=>void>();
  private cursor:ReturnType<typeof openTape>;
  constructor(
    private sim: ReturnType<typeof createSim>,
    private bytes: Uint8Array,
    private seed: number,
    private ledger?: Ledger,
    private route?: LocalRoute,
  ) {
    this.cursor = this.open();
  }
  private open() {
    return openTape(this.sim, this.bytes, this.seed, this.ledger ? undefined : this.read, this.route);
  }
  next=()=>this.cursor();
  remember(){
    const tick=this.sim.state.tick;
    if(!tick || tick%300 || this.keys.has(tick))return;
    const world=this.sim.capture(), cursor=this.cursor, pos=cursor.bookmark(), ledger=this.ledger?.capture();
    this.keys.set(tick,()=>{world();this.cursor=cursor;pos();ledger?.();});
    if(this.keys.size>12)this.keys.delete(this.keys.keys().next().value!);
  }
  seek(target:number,force=false){
    let best=0;
    for(const tick of this.keys.keys())if(tick<=target && tick>best)best=tick;
    const now=this.sim.state.tick;
    if(!force && now<=target && best<=now)return false;
    if(best) this.keys.get(best)!();
    else this.cursor = this.open();
    return true;
  }
}
