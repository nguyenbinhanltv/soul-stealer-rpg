import type {Texture} from 'three';
import {beatSpot} from '../../game/workshops/minds';
import {padRadius} from '../../game/workshops/route';
import type {RenderContext} from '../contracts';
import {Yard,brass,copper,stone,sampler,tau,finishYard,type Corner} from './yard';

const gold=0xe3ae60,bronze=0x967043,alloy=0x6a5743,deep=0x342e2b;
const rock=[0x5d655c,0x696456,0x86735c,0x71624f,0x646053,0x805e4c];
const ring=(g:Yard,r:number,w:number,y:number,tint:number,n=112)=>g.arc(brass,tint,0,0,r,r+w,0,tau,y,n);

/** The engraved sun has fourteen points. The game is played in eight
 * sectors, one brass socket on the rim for each possible answer. */
export function drumDeck(){
  const g=new Yard(), rand=sampler(8610);
  const stoneColor=()=>rock[Math.floor(rand()*rock.length)];
  const r=7.43;
  g.medallion(copper,0xfff9e9,0,0,r,.024,[.006,.006,.487,.487],0,128);
  for(const radius of [2.61,3.972,4.312,6.821,7.342]){
    ring(g,radius-.027,.099,.026,deep);
    ring(g,radius,.047,.029,gold);
  }
  for(let i=0;i<64;i++){
    const a=i*tau/64,b=(i+1)*tau/64;
    g.wedge(brass,i%2?alloy:bronze,0,0,7.39,7.617,a,b,.031,.86);
    const t=(a+b)*.5;
    if(i%2===1)g.pin(7.513*Math.cos(t),7.513*Math.sin(t),.043,.031);
    g.wedge(stone,stoneColor(),0,0,7.631,8.31+.08*rand(),a,b,.023+rand()*.004);
  }
  for(let i=0;i<8;i++){
    const a=(i+.5)*tau/8, p=beatSpot(i*tau/8);
    const x=Math.cos(a),z=Math.sin(a);
    // Thin chased rays lead into the stone apron. A player sees the exact
    // centre of an answer without mistaking a resting socket for a signal.
    for(let k=0;k<3;k++){
      const across=(k-1)*.047;
      g.slat(brass,k===1?0xb38345:deep,x*5.674-z*across,z*5.674+x*across,
        3.236,.042,a,.032);
    }
    for(let k=0;k<4;k++){
      const angle=tau*(k+.5)/4;
      g.arc(brass,deep,p.x,p.z,padRadius-.072,padRadius+.014,angle-.23,angle+.23,.033,8);
      g.arc(brass,gold,p.x,p.z,padRadius-.028,padRadius,angle-.166,angle+.166,.035,6);
    }
    // Narrow broken causeways and little fan-shaped landings outside the rim.
    for(let row=0;row<8;row++){
      const n=row%2===0?3:2;
      const inner=8.433+.694*row, outer=inner+.659;
      for(let k=0;k<n;k++){
        if(row>=6&&rand()<.41)continue;
        const t=i*tau/8;
        const half=(1.22-.05*row+(i%2?.13:.33))/inner;
        const start=t-half+2*k*half/n;
        g.wedge(stone,stoneColor(),0,0,inner,outer+rand()*.017,start,start+2*half/n,.02+rand()*.01,.91,.065);
      }
      if(row%2===0)for(const side of [-1,1]){
        const t=i*tau/8, d=(1.047-.05*row)*side;
        g.slat(brass,alloy,(inner+.15)*Math.cos(t)-d*Math.sin(t),
             (inner+.15)*Math.sin(t)+d*Math.cos(t),.285,.181,t,.034);
      }
    }
    for(let f=0;f<5;f++){
      const angle=a-.225+rand()*.42, r0=8.749+rand()*3.206;
      g.wedge(stone,stoneColor(),0,0,r0,r0+.272+.416*rand(),angle,angle+.026+.049*rand(),.017+rand()*.005,.73);
    }
  }
  g.medallion(copper,0x9a8b81,0,0,2.521,.032,[.51,.51,.48,.48],.12,84);
  ring(g,2.431,.072,.034,bronze);
  ring(g,.544,.096,.035,deep);
  ring(g,.552,.048,.037,gold);
  for(let k=0;k<14;k++){
    const a=k*tau/14;
    const at=(d:number,t:number,y:number):Corner=>[d*Math.sin(a+t),y,d*Math.cos(a+t)];
    const root=at(.428,0,.045),end=at(2.388,0,.035);
    for(const s of [-1,1]){
      g.quad(brass,s>0?gold:0xa66d38,[root,at(.71,.203*s,.036),at(1.49,.051*s,.034),end]);
      g.quad(brass,s<0?0xeac681:0xebb768,[root,at(.94,.043*s,.046),at(1.53,.013*s,.042),end],1.08);
    }
    g.arc(brass,gold,0,0,.647,.696,a+.191,a+.259,.043,4);
    const [x,,z]=at(1.091,Math.PI/14,.035);
    g.pin(x,z,.054,.034);
  }
  ring(g,.417,.077,.048,gold,48);
  ring(g,.198,.209,.045,bronze,42);
  return g;
}

export function drumYard(ctx:RenderContext,atlas:Texture){
  return finishYard(ctx,drumDeck(),atlas);
}
