import { channelWidth, paperX } from '../../game/workshops/route';
import type { RenderContext } from '../contracts';
import { paperPrint } from './prints';
import { brass, fibre, finishYard, sampler, timber, Yard, type Corner } from './yard';

const wood=[0x714130,0x573127,0x764d38,0x51362e,0x915634,0x794a36];
const straw=[0x917549,0x9e8349,0xaa8857,0x736743,0xb79359];

/** A boardwalk laid crosswise over two long beams. The ribs of the screens
 * stop at the exact limits of the two channels used by inChannel(). */
export function paperDeck(){
  const g=new Yard(),rand=sampler(7497), pick=(palette:number[])=>palette[Math.floor(rand()*palette.length)];
  const mid=paperX[1]-channelWidth;
  g.slat(timber,0x241a1a,0,0,24.1,mid*2,Math.PI/2,.016);
  for(let i=0;i<57;i++){
    const z=(i-28)*.42, x=rand()*.07-.035;
    const len=mid*2-.06-rand()*.09;
    g.slat(timber,pick(wood),x,z,len,.398,rand()*.005-.0025,.024+rand()*.003,.025);
    if(i%2===0)for(const s of [-1,1])g.pin(s*1.89,z,.038,.026,i%4?0x665141:0xc19759);
  }
  for(const s of [-1,1]){
    for(const end of [-1,1]){
      g.slat(timber,0x512d23,s*2.14,5.3*end,10.6,.14,Math.PI/2,.032);
      g.slat(brass,0xaa8153,s*2.15,5.3*end,10.57,.027,Math.PI/2,.037);
    }
    // The screen is pinned down by bamboo rods, knotted in threes.
    for(let i=0;i<6;i++){
      const z=(i-2.5)*3.48;
      g.slat(timber,pick(straw),s*1.77,z,3.47,.114,Math.PI/2,.037);
      for(const j of [-1,0,1])g.slat(timber,j===0?0x42302a:0xa38154,s*1.77,z+1.62+.046*j,.16,.043,0,.046,.01);
    }
    for(const edge of [-1,1]){
      const z=edge*10.03;
      for(let i=0;i<4;i++)g.slat(timber,pick(straw),s*4,z+.113*edge*i,3.64,.106,0,.024);
      for(let i=-4;i<=4;i++)g.slat(timber,0x483027,s*4+i*.381,z+.17*edge,.51,.072,Math.PI/2,.032);
      for(let j=0;j<3;j++)g.slat(timber,pick(wood),0,edge*(12.3+j*.52),4.4-j*.6,.46,-.02*edge,.018);
    }
  }
  // The panels share one continuous woodcut, down to its frayed outer edges.
  const sheet=(t:number,side:number):Corner=>[side*(1.699+.014*Math.sin(93*t))+.017*Math.cos(t*61),.034+.003*Math.sin(t*81),21*t-10.5];
  for(let i=0;i<50;i++){
    const a=i/50,b=(i+1)/50;
    g.quad(fibre,0xffffff,[sheet(a,-1),sheet(a,1),sheet(b,1),sheet(b,-1)],1,[[0,1-a],[1,1-a],[1,1-b],[0,1-b]]);
  }

  for(const s of [-1,1]){
    const outer=paperX[1]+channelWidth;
    g.slat(timber,0x392522,s*(outer+.09),0,20.31,.19,Math.PI/2,.031);
    g.slat(timber,0xb2834d,s*(outer+.04),0,20.21,.053,Math.PI/2,.038);
    for(let i=-6;i<=6;i++){
      const z=1.48*i;
      for(const x of [outer+.03,mid-.02]){
        g.slat(timber,0x492d26,s*x,z,.41,.23,.08,.04);
        for(const j of [-1,1])g.slat(timber,0xb79664,s*x,z+.059*j,.39,.051,-.08,.045,.01);
      }
    }
    // Asymmetrical drying rafts. Broken reeds, dark lashings, two loose prints.
    for(let group=0;group<3;group++){
      const z=[-7.18,-2.79,5.72][group]+.49*s;
      const count=group===1?8:14;
      const length=group===2?7.2:group===1?3.7:4.6;
      const x=s*(outer+.27+count*.078);
      for(let i=0;i<count;i++){
        const bx=s*(outer+.267+i*.156);
        const drift=rand()*.36;
        const len=length-rand()*(i===count-1?1.5:.58);
        g.slat(timber,pick(straw),bx,z+drift,len,.147,Math.PI/2,.025,.042,.82);
        for(let j=-1;j<=1;j++){
          const offset=j*1.19+.35*rand();
          g.slat(timber,0x60412d,bx,z+offset,.144,.055,.04,.031,.015);
        }
      }
      for(const side of [-1,1]){
        const dz=length*.33*side;
        g.slat(timber,pick(wood),x,z+dz,count*.16+.08,.176,-.04,.033,.023);
        for(let k=0;k<count;k+=2){
          g.slat(timber,0xcba770,x+(k-count*.5)*.154,z+dz,.34,.063,Math.PI*.38,.042,.011,.73);
        }
      }
      if(group!==1){
        const angle=s*(group===2?.16:-.12),a=Math.sin(angle),b=Math.cos(angle);
        const at=(u:number,v:number):Corner=>[x+b*u-a*v,.037,z+a*u+b*v];
        const top=group===2?(s>0?.64:.84):(s<0?.985:.54);
        g.quad(fibre,0xd6c6b0,[at(-.72,-1.03),at(.72,-1.03),at(.72,1.03),at(-.72,1.03)],1,[[0,top],[1,top],[1,top-.21],[0,top-.21]]);
        for(const y of [-1,1])g.slat(timber,0x855637,x-y*a,z+y*b,1.62,.092,angle,.045,.025);
      }
    }
  }
  return g;
}
export function paperYard(ctx:RenderContext){
  return finishYard(ctx,paperDeck(),paperPrint(ctx.quality.level==='low'));
}
