import {Bone, Vector3, type BufferGeometry} from 'three';
import type {Role} from '../../game/workshops/types';
import pivots from './pivots.json';

export const tau=Math.PI*2;
const sides=[-1,1] as const;
/** Who turns a tool over in the hand: behind every arm of theirs comes its wrist, see strikes.ts. */
export const TOOLS:readonly Role[]=['brush','painter','jester','strongman','keeper'];
export interface Pose {
  age: number;
  stride: number;
  moving: number;
  ready: number;
  hit: number;
  weary: number;
  furious: number;
  down: number;
}

/** Blender and the game use the same rest points. Channels use the original
 * simulation clock, including its hit-stop, recoil, stagger and kneeling. */
export function articulate(role: Role, elite: boolean, geometry:BufferGeometry){
  const {height,joints}=pivots[role];
  return {height,geometry,
    bones(){
      const list=joints.map(()=>new Bone());
      joints.forEach(([parent,x,y,z],i)=>{
        const child=list[i];
        child.name=role+'_'+String(i).padStart(2,'0');
        child.position.set(x,y,z);
        if(parent<0)return;
        child.position.sub(new Vector3().fromArray(joints[parent],1));
        list[parent].add(child);
      });
      return list;
    },
    animate(b:Bone[],p:Pose){
      switch(role){
        case 'buffalo':
        case 'marten': paws(b,p,role==='buffalo'); break;
        case 'stork': stork(b,p); break;
        case 'beetle': beetle(b,p); break;
        default: artisan(b,p,role,elite);
      }
    },
  };
}

function paws(b:Bone[],p:Pose,ox:boolean){
  const back=b[1],head=b[10];
  let id=2;
  for(const s of sides)for(const fore of sides){
    const sign=(ox?s:1)*fore;
    b[id++].rotation.x=sign*p.stride*p.moving*.57+.15*p.ready;
    b[id++].rotation.x=Math.max(0,sign*p.stride)*p.moving*.56;
  }
  if(ox){
    back.rotation.z=p.moving*p.stride*.1+p.weary*.55;
    back.rotation.x=.18*p.ready-p.hit*.15;
    head.rotation.set(.6*p.ready-.55*p.hit,Math.sin(5*p.age)*.09,0);
  }else{
    back.rotation.set(.18*p.stride*p.moving-.18*p.ready,.15*p.moving*p.stride,0);
    back.position.y=.46+.095*p.stride**2*p.moving;
    head.rotation.x=.4*p.hit;
    head.rotation.y=.3*Math.sin(p.age*4)-1.15*p.weary;
    b[11].rotation.set(.18*Math.sin(6*p.age)+.42*p.ready,.6*Math.sin(4*p.age),-.8*p.weary);
  }
}

function beetle(b:Bone[],p:Pose){
  b[1].rotation.set(-.28*p.ready+.26*p.hit,0,Math.sin(7*p.age)*.06+p.weary*.3);
  b[1].scale.setScalar(1+.11*p.ready);
  let id=2;
  for(const s of sides){
    for(let i=-1;i<=1;i++){
      const step=p.moving*p.stride*(i===0?-s:s);
      b[id++].rotation.set(.42*step,0,s*.24*Math.max(0,step));
    }
    b[id++].rotation.z=-s*(.09+.54*p.ready-.06*p.hit);
  }
}

function stork(b:Bone[],p:Pose){
  let id=1;
  for(const s of sides){
    b[id++].rotation.x=.45*s*p.moving*p.stride-(s>0?p.ready*1.28:0);
    b[id++].rotation.set(-.12*p.hit,-s*(.03+.92*p.ready),s*(Math.sin(6*p.age)*.08+.4*p.ready));
  }
  b[5].rotation.x=-.55*p.ready+p.hit*1.4+.71*p.weary+Math.sin(5*p.age)*.099;
}

function artisan(b:Bone[],p:Pose,role:Role,elite:boolean){
  let id=1;
  for(const s of sides){
    b[id++].rotation.x=s*p.moving*p.stride*.57+(role==='jester'&&s<0?-.48:0);
    b[id++].rotation.x=Math.max(0,s*p.stride)*p.moving*.77;
  }
  const chest=b[5],weight=role==='strongman'||role==='keeper'?1.48:1;
  chest.rotation.set(.025*Math.sin(p.age*4)+weight*(.16*p.moving-.14*p.ready+.28*p.hit)+.26*p.weary+.74*p.down,
    .18*p.moving*p.stride-.53*p.ready+.58*p.hit,.076*p.moving*p.stride);
  chest.position.y=.84+.041*p.moving*p.stride**2;
  b[6].rotation.set(.11*Math.sin(3*p.age)+.43*p.weary-.19*p.ready,.13*Math.sin(2*p.age),role==='jester'?.25*p.stride:0);
  id=7;
  if(role==='potter'){
    for(const s of sides)for(let i=-1;i<=1;i++){
      const arm=b[id++],loose=i===-1&&p.furious;
      arm.rotation.z=s*(loose?-.67:.12*Math.sin(p.age*3-i)+.23*p.ready-.4*p.hit);
      arm.rotation.y=-s*(.8*p.hit+.18*p.ready);
    }
    return;
  }
  if(role==='keeper'){
    const disc=b[id++];
    disc.rotation.z=.1*Math.sin(1.5*p.age)+.38*p.ready;
    disc.rotation.x=-.28;
  }else if(role==='painter'){
    for(const s of sides)b[id++].rotation.set(.16*Math.sin(3*p.age+s)+p.ready*.43,0,s*.16);
  }
  for(const s of sides){
    const offhand=s<0&&!elite;
    const sleeve=role==='painter'&&offhand;
    const raise=offhand&&!sleeve?.58:1;
    const power=.84*p.ready-.98*p.hit;
    b[id++].rotation.set(-raise*power+.16*s*p.moving*p.stride+.09*Math.sin(p.age*3+s),
      s*(.32*p.ready-.7*p.hit),s*(.15+p.ready*(sleeve?.9:.4)-.21*p.weary));
    if(TOOLS.includes(role))id++;
  }
  if(role==='fan'){
    b[id].rotation.y=-.47+.65*p.ready;
    b[id].scale.x=.4+.6*p.ready;
  }
}
