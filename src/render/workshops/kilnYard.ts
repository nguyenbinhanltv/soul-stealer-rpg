import {Color,type Texture} from 'three';
import {flags} from '../../flags';
import {LANTERNS} from '../../game/config';
import {kilnMouths,wheels} from '../../game/workshops/route';
import type {RenderContext} from '../contracts';
import {brass,ceramic,enamel,finishYard,sampler,stone,tau,Yard} from './yard';

const clay=[0x985238,0xaa6242,0x8a4938,0xac6c4c,0x9c5c46,0x794035];
/** What comes out of the three mouths settles on the bricks. Warnings are red: in CIE Lab they are 29 away from
 * bare clay and 45 from this, in the other yards it is 44 to 61. */
const ash=new Color(0x5a5852), lies=0.62;
const dusted=clay.map(c=>new Color(c).lerp(ash,lies).getHex());
const patina=0x694c43, soot=0x392930, trim=0xdca45d, blue=0x2c4365;

/** Radial courses of terracotta, scarred at the mouths and cooler around the
 * lotus. The game still owns each wheel and its 1.8 m interception radius. */
export function kilnDeck(){
  const bricks=flags.ashen?dusted:clay;
  const g=new Yard(),rand=sampler(0xb474a);
  g.arc(stone,soot,0,0,0,13.86,0,tau,.015,104);
  let r=3.2;
  for(let row=0;row<15;row++){
    const edge=r+.585+rand()*.243;
    const count=Math.round(tau*(r+.33)/(row%4===0?.72:1.21));
    const span=tau/count;
    const phase=span*rand();
    let a=phase;
    for(let i=0;i<count;i++){
      const b=phase+span*(i+1+(i===count-1?0:.09*(rand()-.5))),mid=(a+b)*.5;
      const outer=row===14?Math.max(r+.24,edge-.35*rand()-.32*Math.sin(4*mid+.45)):edge;
      const x=Math.cos(mid)*r,z=Math.sin(mid)*r;
      const scald=kilnMouths.some(m=>Math.hypot(m.x-x,m.z-z)<3.41);
      const collar=row===0||row===5||row===12;
      const tint=scald?soot:collar?(i%4===1?blue:patina):bricks[Math.floor(rand()*bricks.length)];
      g.wedge(collar?stone:ceramic,tint,0,0,r+.009,outer-.012,a+.008/r,b-.012/r,.026+.006*rand(),.73+.36*rand(),.041+rand()*.02);
      if(collar&&i%4===1)g.pin(x*.5*(1+edge/r),z*.5*(1+edge/r),.064,.032,trim);
      a=b;
    }
    if(row===0||row===5||row===12)g.arc(brass,trim,0,0,r-.029,r+.042,0,tau,.035,104);
    r=edge;
  }
  // Cobalt blue edging and the only complete flower in the yard.
  g.medallion(enamel,0xe4ded5,0,0,2.468,.035,[.012,.012,.476,.476]);
  g.arc(brass,trim,0,0,2.432,2.505,0,tau,.039,72);
  for(let i=0;i<32;i++){
    const a=i*tau/32,b=(i+1)*tau/32;
    g.wedge(ceramic,i%2?blue:0xc2ae8c,0,0,2.49,3.159,a+.004,b-.004,.037,1,.024);
    const mid=(a+b)/2;
    g.slat(brass,trim,Math.cos(mid)*2.81,Math.sin(mid)*2.81,.34,.06,mid+(i%2?.64:-.64),.046,.011);
  }
  // Channels are fired into the paving, with small vents pointing upstream.
  for(const m of kilnMouths){
    const axis=Math.atan2(m.z,m.x);
    for(const side of [-1,1]){
      const at=(d:number,w:number)=>[Math.cos(axis)*d-Math.sin(axis)*side*w,Math.sin(axis)*d+Math.cos(axis)*side*w] as const;
      for(let i=0;i<6;i++){
        const p=at(7.298+i*1.108,.418+.036*i);
        g.slat(stone,soot,...p,1.042,.3,axis,.035,.032);
        g.slat(brass,0xcb7143,...p,.951,.051,axis,.038,.017);
        for(let k=0;k<5;k++){
          const v=at(6.904+i*1.108+k*.187,.418+.036*i);
          g.slat(brass,0x84614e,...v,.28,.057,axis+1.112*side,.043,.018);
        }
      }
    }
  }
  for(const {x,z} of wheels){
    g.arc(stone,soot,x,z,0,1.795,0,tau,.037,36);
    for(let i=0;i<20;i++){
      const a=i*tau/20,b=(i+1)*tau/20;
      g.wedge(ceramic,i%5?patina:blue,x,z,.91,1.72,a+.009,b-.009,.044,1.1,.036);
    }
    g.arc(brass,trim,x,z,1.529,1.575,0,tau,.046,46);
    g.arc(ceramic,0xe6c999,x,z,.897,.953,0,tau,.047,36);
  }
  // Tiny chips of broken ceramic accumulate only near an existing plinth.
  for(const post of LANTERNS){
    const angle=Math.atan2(post.z,post.x);
    for(let i=0;i<17;i++){
      const a=angle+(rand()-.5)*2.88,r=.53+rand()**2*1.36;
      const x=post.x+r*Math.cos(a),z=post.z+r*Math.sin(a);
      const w=.046+rand()*.119;
      g.slat(ceramic,[patina,0x304156,0xbcaa8b,0x603327][i%4],
        x,z,w,w*(.28+rand()*.6),a+rand()*.92,.038+rand()*.006,.019);
    }
  }
  return g;
}

export function kilnYard(ctx:RenderContext,atlas:Texture){
  const mesh=finishYard(ctx,kilnDeck(),atlas);
  const mat=mesh.material,shade=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  const heat={value:0};
  mat.userData.coals=heat;
  mat.customProgramCacheKey=()=>key+'/kiln';
  mat.onBeforeCompile=(shader,renderer)=>{
    shade.call(mat,shader,renderer);
    shader.uniforms.uFiring=heat;
    shader.fragmentShader='uniform float uFiring;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',/* glsl */ `
        #include <emissivemap_fragment>
        float warmth=0.;
        ${kilnMouths.map(m=>`{
          vec2 toFire=yardXZ-vec2(${m.x.toFixed(1)},${m.z.toFixed(1)});
          warmth+=1./(1.+.47*dot(toFire,toFire));
        }`).join('\n')}
        float contact=1.;
        ${wheels.map(p=>`contact*=smoothstep(.68,1.49,distance(yardXZ,vec2(${p.x.toFixed(1)},${p.z.toFixed(1)})));`).join('\n')}
        diffuseColor.rgb*=mix(.28,1.,contact);
        totalEmissiveRadiance+=vec3(1.,.207,.032)*warmth*uFiring*(.41+yardPore.g);
      `);
  };
  return mesh;
}
