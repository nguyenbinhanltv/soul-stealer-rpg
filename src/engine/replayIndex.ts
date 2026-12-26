import {openTape} from '../game/tape';
import type {createSim} from '../game/sim';
import type {Ledger} from './ledger';

export class ReplayIndex {
  private keys=new Map<number,()=>void>();
  private cursor:ReturnType<typeof openTape>;
  constructor(private sim:ReturnType<typeof createSim>,private bytes:Uint8Array,private seed:number,private ledger?:Ledger){
    this.cursor=openTape(sim,bytes,seed);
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
    else this.cursor=openTape(this.sim,this.bytes,this.seed);
    return true;
  }
}
