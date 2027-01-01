import {DynamicDrawUsage,InstancedMesh,MathUtils,Object3D,Vector2} from 'three';
import {ZONE_PAUSE} from '../../game/config';
import type {SimState} from '../../game/types';
import type {Site} from '../../game/workshops/types';
import {LAYER_REFLECT,type RenderContext} from '../contracts';
import type {WorkshopPack} from './art';
import {lacquerFinish} from './lacquer';

const end = {
  paper: ['crane',11], kiln: ['offering',1], puppet: ['greeter',5], drum: ['echo',1]
} as const;

const rotator = /* glsl */ `
  float ct = cos(hinge), st = sin(hinge);
  mat2 joint = mat2(ct,st,-st,ct);
`;

// The crease lies on the two edges of the folded body. Both the surface
// and its normals turn around it. Every bird keeps its own wing cadence.
const folds = /* glsl */ `
  float side = sign(position.x);
  float beat = uFinished.x*(5.2+.039*float(gl_InstanceID)) + float(gl_InstanceID)*2.31;
  float hinge = side * step(.0741,abs(position.x)) * (.45*sin(beat)-.19) * uFinished.y;
`;

// The belt carries the hinge. Keep the hem and the boat at rest while
// the upper body and the hanging tassels lean forward, then rise again.
const bow = /* glsl */ `
  float t = uFinished.x-.235*abs(float(gl_InstanceID)-2.);
  float shoulder = max(smoothstep(.468,.57,position.y),
                       step(.272,abs(position.x))*step(.28,position.y));
  float hinge = .89*shoulder*(smoothstep(.61,1.57,t)-smoothstep(2.48,3.74,t));
`;

function costume(ctx:RenderContext,site:Site,pack:WorkshopPack,time:Vector2) {
  const mat=lacquerFinish(ctx,new Vector2(),pack.atlas);
  mat.emissive.setHex(0x493216);
  if(site!=='paper'&&site!=='puppet')return mat;
  const shade=mat.onBeforeCompile;
  const key=mat.customProgramCacheKey();
  const crane=site==='paper';
  const axis=crane?'xy':'yz';
  const pivot=crane?'vec2(side*.074,.014)':'vec2(.51,0.)';
  mat.customProgramCacheKey=()=>key+'/curtain/'+site;
  mat.onBeforeCompile=(shader,renderer)=>{
    shade.call(mat,shader,renderer);
    shader.uniforms.uFinished={value:time};
    shader.vertexShader='uniform vec2 uFinished;\n'+shader.vertexShader.replace(
      '#include <beginnormal_vertex>',`#include <beginnormal_vertex>
        ${crane?folds:bow}
        ${rotator}
        objectNormal.${axis}=joint*objectNormal.${axis};`
    ).replace('#include <begin_vertex>',`#include <begin_vertex>
        vec2 bearing=${pivot};
        transformed.${axis}=bearing+joint*(position.${axis}-bearing);`);
  };
  return mat;
}

// Select the audience-facing side once. A swordsman's orbit can occupy
// four metres between him and the camera even after the last blow.
const stages:Record<Site,number>={paper:6.85,kiln:5.68,puppet:5.79,drum:0};
export function footlights(site:Site,{player,enemies}:Pick<SimState,'player'|'enemies'>){
  if(site==='drum')return 0;
  const lord=enemies.find(e=>e.workshopRole);
  const occupied=(p:{x:number;z:number})=>Math.abs(p.x)<4?p.z+3.81:0;
  return Math.min(10.1, Math.max(stages[site],occupied(player),lord?occupied(lord):0));
}

/** One batch during the existing intermission. Its clock is the pause that
 * already belongs to the simulation, so a seek, freeze or slow frame is safe. */
export function curtain(ctx:RenderContext,pack:WorkshopPack){
  const {site}=pack;
  const [key,count]=end[site];
  const time=new Vector2();
  const material=costume(ctx,site,pack,time);
  const pieces=new InstancedMesh(pack.skins.get('prop-'+key)!,material,count);
  pieces.name='workshop.curtain.'+key;
  pieces.frustumCulled=false;
  pieces.visible=false;
  pieces.layers.enable(LAYER_REFLECT);
  pieces.instanceMatrix.setUsage(DynamicDrawUsage);
  const pose=new Object3D();
  const ease=MathUtils.smootherstep;
  return {pieces,
    update(state:Readonly<SimState>,calm:boolean){
      const {wave}=state;
      if(wave.phase!=='cleared'||wave.number%5!==0||wave.timer<=0){
        if(ctx.curtain===pieces.position)delete ctx.curtain;
        pieces.visible=false;
        return;
      }
      const t=Math.max(0,ZONE_PAUSE-wave.timer-1.42);
      if(!pieces.visible){
        pieces.position.set(0,.082,footlights(site,state));
        ctx.curtain=pieces.position;
        pieces.visible=true;
      }
      time.set(t,calm?.29:1);
      const fade=ease(wave.timer,0,.83);
      material.emissiveIntensity=calm?.37:.68+.55*(1-ease(t,.6,1.91));
      for(let i=0;i<count;i++){
        const age=Math.max(0,t-(site==='paper'?i*.154:site==='puppet'?.132*Math.abs(2-i):0));
        const reveal=Math.max(.0001,fade*ease(age,0,site==='paper'?.32:.77));
        pose.scale.setScalar(reveal);
        if(site==='paper'){
          const flight=calm?Math.min(age,1.84):age;
          const wing=Math.sin(i*2.32);
          pose.position.set(wing*(.55+flight*1.24),.24+flight*1.15+.22*Math.cos(i*1.8),-flight*(1.09+Math.cos(i)*.49));
          pose.rotation.set(-.22,Math.PI-.86*wing,calm?0:.16*Math.sin(i*2+flight*3.14));
        }else if(site==='kiln'){
          pose.scale.multiplyScalar(1.31);
          pose.position.set(0,.08+.48*ease(age,0,1.38),0);
          pose.rotation.set(.087,calm?.17:.25*t,0);
        }else if(site==='puppet'){
          pose.position.set((i-2)*1.36,.15+(calm?0:.044*Math.sin(t*3+i)),-.29*Math.abs(i-2));
          pose.rotation.set(0,.23*(2-i),calm?0:Math.sin(t*3+i)*.034);
          pose.scale.multiplyScalar(i===2?1.39:1.13);
        }else{
          const opening=ease(t,0,2.4);
          pose.scale.set(reveal*(1.96+2.13*opening),reveal*1.26,reveal*(1.96+2.13*opening));
          pose.position.set(0,.064+.27*opening,0);
          pose.rotation.set(0,calm?0:-.46*t,0);
        }
        pose.updateMatrix();
        pieces.setMatrixAt(i,pose.matrix);
      }
      pieces.instanceMatrix.needsUpdate=true;
    },
    dispose(){
      if(ctx.curtain===pieces.position)delete ctx.curtain;
      pieces.removeFromParent();
      pieces.dispose();
      material.dispose();
    }
  };
}
