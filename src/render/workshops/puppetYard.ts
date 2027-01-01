import type { Texture } from 'three';
import { railPath, railPivot } from '../../game/workshops/minds';
import { paperX, padRadius } from '../../game/workshops/route';
import type { Cast } from '../../game/workshops/types';
import type { RenderContext } from '../contracts';
import { brass, enamel, fibre, finishYard, sampler, tau, timber, Yard, type Corner } from './yard';

const cherry=[0x804637,0x764331,0x803a30,0x573437,0x5d4032,0x855438];
const joint=0x352320,brassEdge=0xc29550,ink=0x392a28;
const at=(x:number,z:number,a:number,r:number,y:number):Corner=>[x+r*Math.cos(a),y,z+r*Math.sin(a)];

/** The eight leaves of the floating deck are built over the existing stone
 * dais. Keep the bowl and the three free ends of the guide rods in pond water. */
export function puppetDeck(){
  const g=new Yard(), rand=sampler(78239832);
  const wood=()=>cherry[Math.floor(rand()*cherry.length)];
  for(let i=0;i<8;i++){
    const a=tau*(i-.5)/8,b=a+tau/8;
    g.arc(timber,ink,0,0,.793,6.348,a,b,.0135,8);
    // Trapezoid planks follow a fan. Random cuts are made in the joinery only.
    const edge=(r:number,t:number,y:number)=>at(0,0,t,r/Math.cos(t-(a+b)*.5),y);
    for(let k=0;k<12;k++){
      const r=1.071+k*.392, y=.019+rand()*.003;
      const mid=a+(.21+rand()*.54)*(b-a);
      const board=(l:number,h:number)=>{
        const row=(d:number,y:number):[Corner,Corner,Corner,Corner]=>[
          edge(r+d,l+d/r,y),edge(r+.378-d,l+d/r,y),
          edge(r+.378-d,h-d/r,y),edge(r+d,h-d/r,y)];
        // Run the grain around the circumference. The short axis of the
        // wood texture must point along the radial depth of a single plank.
        const [p,q,v,w]=row(.021,y);
        const [a0,a1,a2,a3]=row(0,.009);
        g.bevel(timber,wood(),[q,v,w,p],[a1,a2,a3,a0]);
      };
      if(k>=6&&k%2===1){board(a,mid-.002);board(mid+.002,b);}
      else board(a,b);
    }
    g.slat(timber,joint,3.68*Math.cos(a),3.68*Math.sin(a),5.06,.136,a,.024);
    g.slat(brass,0xb08442,3.68*Math.cos(a),3.68*Math.sin(a),5.04,.046,a,.027);
    for(let k=0;k<6;k++){
      const t=a+k*(b-a)/6;
      g.wedge(timber,wood(),0,0,5.75,6.31,t,t+tau/48,.027);
      const [x,,z]=at(0,0,t+tau/96,6.025,.029);
      g.pin(x,z,.052,.028);
    }
  }
  for(const r of [5.752,6.246])g.arc(brass,brassEdge,0,0,r,r+.046,0,tau,.03,96);
  // Two outriggers. Keep a broken waterline between the set and the rear walk.
  for(const s of [-1,1]){
    for(let i=0;i<23;i++){
      const x=(6.104+rand()*.104)*s,z=(i-11)*.465;
      const w=1.58+rand()*.12;
      const mid=s*(1.14+.078*Math.abs(i))*1.04;
      if(Math.abs(z)>1.53)g.slat(timber,wood(),x+mid-.43*s,z,w,.445,0,.023);
      else g.slat(timber,wood(),x+mid-.7*s,z,1.47,.445,.013,.019);
    }
    for(let k=0;k<2;k++){
      for(const dir of [-1,1]){
        g.slat(timber,joint,s*(6.853+k*1.03),dir*3.51,3.77,.091,-s*dir*1.345,.026);
      }
    }
    // Long gilded strips with a transparent gap separating them from the apron.
    for(let k=0;k<15;k++){
      const z=-14.5+k*.494;
      const len=2.18+.31*rand()+.32*Math.sin(k*.628);
      g.slat(timber,wood(),s*4.87,z,len,.462,.021*rand(),.023);
      if(k%2===0)g.pin(s*4.012,z,.05,.024);
    }
    for(const x of [4,5.756])g.slat(timber,joint,x*s,-11.04,7.67,.117,Math.PI/2,.03);
    for(let k=0;k<9;k++){
      const x=(8.39+.155*k)*s;
      g.slat(timber,0xd2a567,x,4.6,5.83-rand()*.56,.146,1.472*s,.024,.041);
    }
    for(const z of [2.45,4.35,6.61]){
      g.slat(timber,0x423028,(9.01+.1*(z-4.6))*s,z,1.573,.166,.016,.034);
      for(const d of [-1,1])g.slat(brass,brassEdge,(9.01+.1*(z-4.6))*s,z+d*.076,1.573,.033,.016,.036);
    }
  }
  // The ends come from the same rules as the attack preview. Bamboo poles ride
  // on sleepers, tied down in pairs every third joint.
  for(const branch of [-1,0,1]){
    const end={ } as Cast;
    railPath(end,branch);
    const angle=Math.atan2(end.tz-railPivot.z,end.tx-railPivot.x);
    const endR=Math.hypot(end.tx-railPivot.x,end.tz-railPivot.z);
    const point=(u:number,v:number)=>[railPivot.x+u*Math.cos(angle)-v*Math.sin(angle),railPivot.z+u*Math.sin(angle)+v*Math.cos(angle)] as const;
    for(let i=0;i<17;i++){
      const r=1.329+i*.593;
      g.slat(timber,i%3?joint:0x9a3921,...point(r,0),.996,.186,angle+Math.PI*.5,.033);
      if(!(i%3))for(const side of [-1,1])g.pin(...point(r,side*.421),.042,.034);
    }
    for(const side of [-1,1]){
      const p=.264*side,xz=point((endR+1.253)*.5,p);
      g.slat(timber,0x553321,...xz,endR-1.24,.183,angle,.035);
      g.slat(timber,0xe8b56f,...xz,endR-1.25,.118,angle,.041,.041);
      g.slat(brass,0xd9a962,...point((endR+1.253)*.5,p+.017),endR-1.29,.025,angle,.043);
      for(let i=0;i<11;i++){
        const r=1.34+i*.896;
        for(const d of [-1,1])g.slat(timber,d>0?0x815730:0xb17126,...point(r+.031*d,p),.195,.05,angle+Math.PI*.5,.044);
      }
    }
    g.arc(brass,0xd49759,end.tx,end.tz,.447,.533,0,tau,.037,22);
  }
  // Woven waves, carp and revolving brass central pivot.
  g.medallion(fibre,0x89bfbe,0,0,1.934,.046,[.012,.512,.476,.476]);
  g.medallion(enamel,0xf1d3ae,0,0,1.194,.048,[.512,.012,.476,.476],-.43);
  for(const r of [.228,1.173,1.239,1.857])g.arc(brass,brassEdge,0,0,r,r+.052,0,tau,.05,64);
  for(let k=0;k<16;k++){
    const a=k*tau/16;
    g.quad(brass,brassEdge,[at(0,0,a,1.328,.049),at(0,0,a-.044,1.581,.049),
          at(0,0,a,1.805,.049),at(0,0,a+.044,1.581,.049)]);
  }
  for(const x of paperX){
    g.medallion(enamel,0x8ab6af,x,3,padRadius,.043,[.024,.524,.449,.449]);
    for(let i=0;i<12;i++){
      const a=i*tau/12;
      g.wedge(timber,0x9c4028,x,3,padRadius,padRadius+.243,a,a+tau/12,.045);
      g.arc(brass,brassEdge,x,3,padRadius+.146,padRadius+.179,a+.022,tau/12+a-.022,.047,5);
    }
  }
  return g;
}
export function puppetYard(ctx:RenderContext,atlas:Texture){
  return finishYard(ctx,puppetDeck(),atlas);
}
