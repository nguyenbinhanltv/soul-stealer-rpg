/** One ground pass for impressions, parry cues and optional combat geometry. */
import { PlaneGeometry } from 'three';
import { PARRY, PLAYER } from '../../game/config';
import type { SceneSystem } from '../contracts';
import { LiveBatch } from './batch';
import type { Kit } from './kit';
import { effectMaterial, ORDER } from './shading';

const VERTEX = /* glsl */ `
attribute vec4 aPlace; // XZ, facing, radius
attribute vec4 aStyle; // shape, opacity, halfAngle, halfWidth
varying vec2 vPoint;
varying vec4 vStyle;
void main() {
  vPoint = position.xy * 2.1;
  vStyle = aStyle;
  float c=cos(aPlace.z), s=sin(aPlace.z);
  vec2 p=mat2(c,-s,s,c)*vPoint*aPlace.w + aPlace.xy;
  gl_Position=projectionMatrix*viewMatrix*vec4(p.x,.048,p.y,1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform float uSet;
varying vec2 vPoint;
varying vec4 vStyle;
void main() {
  vec2 p=vPoint;
  float d=length(p);
  float shape=vStyle.x;
  vec3 pigment=vec3(.1,.84,.98);
  float coverage=1.0-smoothstep(.02,.055,abs(d-.96));
  if(shape<.5) {
    // A tapered dry stroke. Reuse the existing noise map.
    float fibre=texture2D(uNoise,vec2(p.x*1.4,p.y*.2)).r;
    float width=.03+.19*(1.0-smoothstep(.05,1.,abs(p.y)));
    float edge=abs(p.x+.09*p.y*p.y)/width + (fibre-.5)*1.7;
    coverage=(1.0-smoothstep(.62,1.,edge))*(1.0-smoothstep(.6,1.,d));
    vec3 rim=uSet<.5 ? vec3(1.28,.66,.18) : (uSet<1.5 ? vec3(1.5,.26,.08) : vec3(.16,1.12,1.34));
    pigment=mix(vec3(.012,.024,.04),rim,smoothstep(.55,.94,edge));
  } else if(shape<2.5) {
    pigment=shape<1.5 ? vec3(1.1,.32,.08) : vec3(.98,.85,.34);
    coverage *= .75+.25*cos(atan(p.y,p.x+.00001)*12.);
  } else if(shape<3.5) {
    float sides=vStyle.w>0. ? max(abs(p.x)-vStyle.w,-p.y) :
      abs(atan(p.x,p.y+.00001))-vStyle.z;
    float field=max(d-1.,sides);
    coverage=(1.-smoothstep(-.015,.015,field))*(.18+.82*smoothstep(-.07,0.,field));
  } else if(shape<4.5) {
    pigment=vec3(1.,.16,.32);
  }
  float alpha=coverage*vStyle.y;
  paint(pigment*alpha,alpha);
}
`;

const SLOTS = 24;
const LIFE = 42;
export function createSchoolMarks({ ctx, uniforms }: Kit): SceneSystem {
  const marks = new Float32Array(SLOTS*5);
  const uSet={value:0};
  let head=0;
  let batch: LiveBatch | undefined;
  function prepare() {
    const material=effectMaterial('school', { uNoise:uniforms.uNoise, uSet },VERTEX,FRAGMENT);
    material.forceSinglePass=true;
    return new LiveBatch(ctx.scene,{
      name:'school', shape:new PlaneGeometry(1,1), material,
      layout:{ aPlace:4, aStyle:4 }, capacity:160, order:ORDER.ink,
    });
  }
  function draw(x:number,z:number,a:number,r:number,shape:number,alpha:number,angle=0,width=0) {
    const b=batch!;
    const data=b.data;
    let i=b.next();
    data[i++]=x;
    data[i++]=z;
    data[i++]=a;
    data[i++]=r;
    data[i++]=shape;
    data[i++]=alpha;
    data[i++]=angle;
    data[i]=width;
  }
  return {
    name:'vfx.school',
    onEvent(event,sim) {
      if (event.type==='runStart') {
        head=0;
        marks.fill(0);
        return;
      }
      if (!sim.school?.effects) return;
      let x,z,angle;
      if (event.type==='hit' && event.technique && !event.warded) {
        x=event.x; z=event.z; angle=Math.atan2(event.dirX,event.dirZ);
      } else if ((event.type==='parry' || event.type==='boltTurned') && event.perfect) {
        x=event.x; z=event.z; angle=event.facing;
      } else return;
      let i=head*5;
      head=(head+1)%SLOTS;
      marks[i++]=x;
      marks[i++]=z;
      marks[i++]=angle;
      marks[i++]=sim.tick+LIFE;
      marks[i]=event.type==='hit'?1.15:.78;
    },
    update(_,sim) {
      const debug=ctx.env.drawVolumes;
      const { player:p, tick, school, contact }=sim;
      if (sim.phase!=='playing' || (!school?.effects && !debug)) {
        if (batch) {
          batch.mesh.visible=false;
          if (sim.phase==='title') { batch.dispose(); batch=undefined; }
        }
        return;
      }
      batch ??= prepare();
      if (school?.effects) {
        uSet.value=school.stats.resonance==='Dawn' ? 1 : school.stats.resonance==='Mist' ? 2 : 0;
        if (p.threatId) {
          const t=Math.max(0,p.threatIn);
          draw(p.x,p.z,0,.70+t, t<=PARRY.notice?2:1,.84);
        }
        for (let i=0;i<marks.length;i+=5) {
          const left=marks[i+3]-tick;
          if (left>0) draw(marks[i],marks[i+1],marks[i+2],marks[i+4],0,left/LIFE);
        }
      }
      if (debug) {
        // Retain the last true contact shape for six ticks so it can be read at 30 Hz.
        const age=tick-contact.tick;
        if (age>=0 && age<6) draw(contact.x,contact.z,contact.facing,contact.range,3,
          age===0?1:.42,contact.halfAngle,contact.halfWidth/contact.range);
        draw(p.x,p.z,0,PLAYER.radius,5,p.invulnLeft>0?.4:1);
        for (const b of sim.projectiles) draw(b.x,b.z,0,b.radius,4,1);
        for (const e of sim.enemies) if (e.anim!=='death') draw(e.x,e.z,0,e.radius,4,.7);
      }
      batch.flush();
    },
    dispose() { batch?.dispose(); batch=undefined; },
  };
}
