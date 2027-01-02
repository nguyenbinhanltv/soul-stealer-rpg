/** A single dynamic batch for all actionable ground marks, on every quality tier. */
import { BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Mesh, MeshBasicMaterial, Uint8BufferAttribute, Int16BufferAttribute } from 'three';
import { flags } from '../../flags';
import { freeSpot } from '../../game/arena';
import { PLAYER } from '../../game/config';
import type { SimState } from '../../game/types';
import { beatRadius, beatSpot, firstLesson, lockLead, railPivot } from '../../game/workshops/minds';
import { channelWidth, padRadius, paperX } from '../../game/workshops/route';
import type { Cast, Point, Workshop } from '../../game/workshops/types';
import type { RenderContext, SceneSystem } from '../contracts';
import { HOSTILE_COLOR } from '../palette';

const jade = new Color('#95ffc0'),
  ivory = new Color('#fff1ca'),
  clay = new Color('#b2775a');
const ink = new Color('#120e23'),
  gold = new Color('#ffd36a'),
  red = HOSTILE_COLOR;
const tau = Math.PI * 2;
const mix = (a: Point, b: Point, t: number) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
const offset = (p: Point, a: number, r: number) => ({ x: p.x + Math.sin(a) * r, z: p.z + Math.cos(a) * r });
const flat = 0.052;
const cap = 24576;

/** Flight is capped by the life of a shard and the 16 m removal circle.
 * A cracked screen blocks only the remaining members of its own salvo. */
export function flight(c:Cast,angle:number,tables:Workshop['tables']){
  const ux=Math.sin(angle),uz=Math.cos(angle);
  const along=c.x*ux+c.z*uz;
  let distance=Math.min(.21*154,Math.sqrt(Math.max(0,256-c.x*c.x-c.z*c.z+along*along))-along);
  let stopped=false;
  for(const table of tables){
    if(table.phase!=='shield'&&!(table.phase==='cracked'&&table.group===c.id))continue;
    const x=table.x-c.x,z=table.z-c.z;
    const h=x*ux+z*uz,side=x*uz-z*ux;
    if(Math.abs(side)>1.8)continue;
    const margin=Math.sqrt(Math.max(0,1.8**2-side**2));
    if(h+margin<0||h-margin>=distance)continue;
    distance=Math.max(0,h-margin);
    stopped=true;
  }
  return {end:offset(c,angle,Math.max(0,distance)),stopped};
}

/** Crushing is resolved for both segments on the same tick. The moving
 * chevron signals the order and time, the complete hurt area never disappears. */
export function railTiming(c:Cast,clock:number){
  const entry=Math.hypot(c.x-railPivot.x,c.z-railPivot.z);
  const exit=Math.hypot(c.tx-railPivot.x,c.tz-railPivot.z);
  const duration=Math.max(1,c.due-c.born);
  const remaining=Math.min(duration,Math.max(c.due-clock,0));
  const travelled=(entry+exit)*(1-remaining/duration);
  const approach=entry>0?Math.min(1,travelled/entry):1;
  const leave=exit>0?Math.max(0,(travelled-entry)/exit):0;
  const open=!c.locked&&!c.calf?Math.min(1,Math.max(0,(remaining-lockLead)/Math.max(1,duration-lockLead))):0;
  return {approach,leave,open};
}

/** The stork holds its first strike for thirty ticks. Answers always
 * have their own 124 ticks. In phase two the lock adds exactly one sector. */
export function drumTiming(c:Cast,clock:number){
  const total=Math.max(1,c.due-c.born);
  const elapsed=Math.min(total,Math.max(0,clock-c.born));
  const rest=c.move==='beat'&&c.fake?Math.min(30,total-1):0;
  const middle=(total-rest)*.5;
  const pause=Math.max(0,Math.min(rest,elapsed-middle));
  const t=(elapsed-pause)/(total-rest);
  const turn=c.move==='answer'&&!c.locked?c.turn??0:0;
  const remaining=Math.max(0,c.due-clock);
  return {t,holding:rest>0&&elapsed>=middle&&elapsed<middle+rest,
    left:turn?Math.min(1,Math.max(0,(remaining-94)/Math.max(1,total-94))):0,
    aim:c.angle+turn,turn};
}

/** The pond precompiles even hidden meshes. Allocate one shared batch on entry
 * to a workshop and retire it when the run returns to the pond. */
export function createWorkshopSigns(ctx: RenderContext): SceneSystem {
  let batch: ReturnType<typeof createMarks> | undefined;
  const dispose = () => {
    batch?.dispose();
    batch = undefined;
  };
  return {
    name: 'workshop.signals',
    update(_frame, state) {
      const shop = state.workshop;
      if (!shop?.site) {
        if (batch) dispose();
        return;
      }
      batch ??= createMarks(ctx);
      batch.update(shop, state);
    },
    dispose,
  };
}

function createMarks(ctx: RenderContext) {
  const geometry = new BufferGeometry();
  const xyz = new Float32BufferAttribute(new Float32Array(cap * 3), 3).setUsage(DynamicDrawUsage);
  const rgba = new Uint8BufferAttribute(new Uint8Array(cap * 4), 4, true).setUsage(DynamicDrawUsage);
  geometry.setAttribute('position', xyz);
  geometry.setAttribute('color', rgba);
  const washes=new Uint8BufferAttribute(new Uint8Array(cap),1).setUsage(DynamicDrawUsage);
  geometry.setAttribute('wash',washes);
  // Longitudinal position, signed side and travel, only on the ink underpainting.
  const fibres=new Int16BufferAttribute(new Int16Array(cap*3),3,true).setUsage(DynamicDrawUsage);
  geometry.setAttribute('fibres',fibres);
  let washing=0;
  const mat = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false });
  // A diagonal stroke crosses a channel at different points on its two edges.
  // Trim per fragment in world coordinates, including the half-width of the hero.
  // One byte per vertex, 0 for ordinary marks and gaps + 1 for the whole stroke.
  mat.customProgramCacheKey=()=> 'workshop.wash';
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float wash; attribute vec3 fibres; varying vec3 vStroke; varying vec3 vWash;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvWash=vec3(position.xz,wash);vStroke=fibres;');
    shader.fragmentShader='varying vec3 vStroke; varying vec3 vWash;\n'+shader.fragmentShader.replace('#include <color_fragment>',/* glsl */ `
      #include <color_fragment>
      if(vStroke.z > .0){
        // Broken, tapered tracks are inside the true silhouette. The solid
        // boundary below stays motionless, even on the delayed diagonal echo.
        float x=vStroke.x, y=vStroke.y;
        float p=vStroke.z*2.-1.;
        float bristle=y*23.+sin(y*11.+x*8.)*.66+sin(y*9.-x*22.)*.23;
        float residue=fract(sin(floor(bristle)*31.23)*4125.355);
        float track=sin(bristle*3.14159)*.5+.5;
        float wet=1.-smoothstep(p-.025-residue*.1,p+.003,x);
        float tail=1.-smoothstep(.45,.96,abs(y)+x*.1-.055*sin(x*38.+y*28.));
        float edge=smoothstep(.48,.9,abs(y));
        float paint=clamp(.15+tail*.77+residue*.18+track*.12,0.,1.);
        diffuseColor.rgb=mix(vec3(.008,.005,.014),diffuseColor.rgb,
            clamp(.04+.083*track+wet*(.22*edge+.065*residue)+.52*pow(track,6.)*step(.79,residue),0.,1.));
        diffuseColor.a=min(.94,.18+paint*(.21+.54*wet)+.11*p);
      }
      if(vWash.z > 1.5){
        bool leftBank = vWash.z < 2.5 || vWash.z > 3.5;
        bool rightBank = vWash.z > 2.5;
        float dx = min(leftBank ? abs(vWash.x - (${paperX[0].toFixed(4)})) : 100.,
                       rightBank ? abs(vWash.x - ${paperX[1].toFixed(4)}) : 100.);
        float safe = min(${(channelWidth-PLAYER.radius).toFixed(4)}-dx,${(10-PLAYER.radius).toFixed(4)}-abs(vWash.y));
        if(safe>=0.){
          diffuseColor.rgb = mix(vec3(.27,.82,.69),vec3(.72,1.,.91),smoothstep(.0,.10,safe));
          diffuseColor.a = safe < .062 ? .94 : .18;
        }
      }
    `);
  };
  mat.forceSinglePass = true;
  const marks = new Mesh(geometry, mat);
  marks.name = 'workshop.signals';
  marks.frustumCulled = false;
  marks.renderOrder = 24;
  marks.visible = false;
  ctx.scene.add(marks);
  let count = 0;
  function vertex(p: Point, color: Color, alpha: number, y: number) {
    fibres.setXYZ(count,0,0,0);
    washes.setX(count,washing);
    xyz.setXYZ(count, p.x, y, p.z);
    rgba.setXYZW(count++, color.r, color.g, color.b, Math.min(1,Math.max(0,alpha)));
  }
  function quad(a: Point, b: Point, c: Point, d: Point, color: Color, alpha: number, y = flat) {
    if (count + 6 > cap) return;
    vertex(a, color, alpha, y);
    vertex(b, color, alpha, y);
    vertex(c, color, alpha, y);
    vertex(c, color, alpha, y);
    vertex(d, color, alpha, y);
    vertex(a, color, alpha, y);
  }
  function line(a: Point, b: Point, width: number, color: Color, alpha = 1, y = flat) {
    const t = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2;
    quad(offset(a, t, width), offset(b, t, width), offset(b, t, -width), offset(a, t, -width), color, alpha, y);
  }
  function arc(p: Point, r: number, width: number, color: Color, alpha = 1, start = 0, angle = tau, n = 32, y = flat) {
    for (let i = 0; i < n; i++) {
      const a = start + (angle * i) / n,
        b = start + (angle * (i + 1)) / n;
      quad(offset(p, a, r - width), offset(p, a, r), offset(p, b, r), offset(p, b, r - width), color, alpha, y);
    }
  }
  function flower(p:Point, color:Color, ready:boolean, paper:boolean) {
    // A lily opens over the wash. The theatre uses a split paddle instead.
    arc(p,padRadius,padRadius,ink,ready?.39:.24);
    arc(p,padRadius,.083,ink,.9);
    arc(p,padRadius-.014,.044,color,ready?.96:.68);
    const petals=paper?7:4;
    for(let i=0;i<petals;i++){
      const a=tau*i/petals;
      arc(p,1.15,.028,color,.7,a-.28,.56,6);
      if(paper){
        const l=offset(p,a-.34,.51),r=offset(p,a+.34,.51);
        const tip=offset(p,a,ready?.98:.57),base=offset(p,a,.17);
        quad(base,l,tip,r,color,.38);
        for(const side of [l,r]){
          line(base,side,.018,color,.96);
          line(side,tip,.021,color,.96);
        }
      }else{
        const stem=offset(p,a,.53);
        line(p,stem,.039,color,.81);
        quad(offset(stem,a-.94,.1),offset(stem,a-.64,.45),offset(stem,a+.64,.45),offset(stem,a+.94,.1),color,ready?.83:.31);
      }
    }
    arc(p,.22,.08,ivory,.94,0,tau,14);
    arc(p,.094,.094,color,.87,0,tau,10);
    if(!ready){
      line(offset(p,.78,.83),offset(p,.78,-.83),.08,ink);
      line(offset(p,.78,.83),offset(p,.78,-.83),.032,ivory);
    }
  }
  function path(a: Point, b: Point, w: number, progress: number) {
    const t = Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2;
    line(a, b, w, red, 0.21);
    for (const side of [-w, w]) line(offset(a, t, side), offset(b, t, side), 0.05, red);
    for (let i = 0; i < 8; i++) {
      const f = ((i + progress) % 8) / 8;
      const side = (i % 2 ? 1 : -1) * w * 0.38;
      arc(offset(mix(a, b, f), t, side), 0.26, 0.085, ivory, 0.86, t + 0.6, 4.8, 9);
    }
    line(a, mix(a, b, progress), 0.075, ivory);
  }
  function puppetCharge(c:Cast,end:Point,s:Workshop) {
    const {approach,leave,open}=railTiming(c,s.clock);
    const w=c.width,calf=!!c.calf,second=calf&&s.casts.some(z=>z.move==='rail'&&!z.calf&&z.owner===c.owner);
    const paint=second?.48:1;
    const segment=(a:Point,b:Point,t:number)=>{
      const len=Math.hypot(b.x-a.x,b.z-a.z);
      if(len<1e-5)return;
      const angle=Math.atan2(b.x-a.x,b.z-a.z);
      const cross=angle+Math.PI*.5;
      // Once the calf is all that still comes, its way is as red as any.
      line(a,b,w,red,paint*(calf?(second||!flags.savage?.16:.38):.23));
      // The thin outside ticks include the player's contact radius. The
      // strong edge marks the physical width of the moving frame.
      for(const side of [-1,1]){
        const u=offset(a,cross,side*w), v=offset(b,cross,side*w);
        line(u,v,.086,ink,paint*.91);
        if(!calf)line(u,v,.045,red,paint);
        const runs=Math.max(1,Math.ceil(len/(calf?.88:1.39)));
        for(let i=0;i<runs;i++){
          const base=mix(a,b,i/runs), tip=mix(a,b,(i+.54)/runs);
          if(calf)line(mix(u,v,i/runs),mix(u,v,(i+.57)/runs),.049,red,paint);
          if(!second){
            const r=(w+PLAYER.radius)*side;
            line(offset(base,cross,r),offset(tip,cross,r),.022,red,.85);
          }
          if(!second&&ctx.env.patterns)line(offset(base,cross,w*.27*side),offset(tip,cross,w*.78*side),.023,ivory,.61);
        }
      }
      if(t>0){
        const lead=mix(a,b,t);
        line(a,lead,calf?.044:.062,ink,.91*paint);
        line(a,lead,calf?.023:.029,ivory,.89*paint);
      }
      if(t<1&&t>0){
        const nose=mix(a,b,t);
        for(const side of [-1,1]){
          const fin=offset(nose,angle+side*2.25,.69*w);
          line(fin,nose,.109,ink,paint*.96);
          line(fin,nose,.059,ivory,paint*.99);
        }
      }
      const n=Math.min(8,Math.floor(len/(calf?1.08:1.52)));
      for(let i=0;i<n;i++){
        const side=i%2?-1:1;
        const foot=offset(mix(a,b,(i+.45)/n),cross,side*w*.39);
        arc(foot,.196*w,.062,ivory,((i+.45)/n<=t?.92:.49)*paint,angle-2.23,4.46,8);
      }
    };
    segment(c,railPivot,approach);
    segment(railPivot,end,leave);
    const angle=Math.atan2(c.tx-railPivot.x,c.tz-railPivot.z);
    const entry=Math.atan2(railPivot.x-c.x,railPivot.z-c.z);
    for(const [p,a] of [[c,entry+Math.PI*.5],[end,angle-Math.PI*.5]] as const){
      arc(p,w,w,red,paint*.23,a,Math.PI,16);
      arc(p,w+.04,.114,ink,.94*paint,a,Math.PI,16);
      arc(p,w,.057,red,paint,a,Math.PI,16);
    }
    // Multiple prongs belong to the narrower, irrevocable calf route.
    if(!second){
      arc(railPivot,w,w,red,.18,0,tau,18);
      for(let k=0;k<(calf?2:1);k++){
        const p=offset(end,angle,-.142-.466*k);
        for(const side of [-1,1])line(p,offset(p,angle+side*2.327,.74*w),.053,ivory,.89);
      }
    }
    if(calf)return;
    if(!c.locked){
      arc(railPivot,1.507,.164,ink,.98,0,tau,48);
      if(open>0)arc(railPivot,1.483,.098,gold,1,Math.PI,tau*open,48);
    }else{
      // Two brass jaws meet. The same snap tick closes both switches.
      for(const a of [angle,angle+Math.PI]){
        arc(railPivot,1.509,.148,ink,.91,a-.67,1.34,15);
        arc(railPivot,1.487,.081,ivory,.96,a-.64,1.28,15);
      }
      for(const d of [-1,1]){
        const p=offset(railPivot,angle+Math.PI*.5,d*.791);
        line(offset(p,angle,-.21),offset(p,angle,.21),.074,gold);
      }
    }
  }

  function stroke(c:Cast,end:Point,t:number) {
    washing=1+c.gaps;
    const axis=Math.atan2(end.x-c.x,end.z-c.z), normal=axis+Math.PI/2;
    const warning=.66+.34*t;
    const start=count;
    line(c,end,c.width,red,.58);
    if(count>start){
      const mark=(i:number,x:number,y:number)=>fibres.setXYZ(start+i,x,y,.5+.5*t);
      mark(0,0,1);mark(1,1,1);mark(2,1,-1);mark(3,1,-1);mark(4,0,-1);mark(5,0,1);
    }
    const tip=mix(c,end,t);
    // Short, broken fibres behind the moving nib. A second pale thread
    // identifies the painter's echo even with colour warnings disabled.
    for(const sign of [-1,1]){
      const from=offset(c,normal,sign*c.width),to=offset(end,normal,sign*c.width);
      line(from,to,.061,ink,.78);
      line(from,to,.034,red,warning);
      line(from,mix(from,to,t),.018,ivory,.94);
      if(c.imprint||ctx.env.patterns)
        line(offset(from,normal,-sign*.145),offset(to,normal,-sign*.145),.018,ivory,.73);
      const lead=offset(tip,normal,sign*c.width*.82);
      line(lead,offset(tip,axis,.29),.042,red,.93);
      line(lead,offset(tip,axis,.21),.02,ivory,.92);
    }
    for(let k=0;k<5;k++){
      const side=Math.sin(k*3.82)*c.width*.62;
      const at=offset(mix(c,tip,1-.022*(k%4)),normal,side);
      const r=.044+(k%3)*.015;
      arc(at,r,r,ivory,.57,0,tau,6);
    }
    for(const [p,a] of [[c,axis+Math.PI/2],[end,axis-Math.PI/2]] as const){
      arc(p,c.width,c.width,ink,.4,a,Math.PI,12);
      arc(p,c.width,.056,red,warning,a,Math.PI,12);
    }
    washing=0;
  }
  function salvo(c:Cast,s:Workshop,t:number){
    const later=s.casts.some(o=>o!==c&&o.owner===c.owner&&o.move==='salvo'&&o.due<c.due);
    const glow=later?.39:.77+.23*t;
    for(const d of [-.66,-.44,-.22,.22,.44,.66]){
      const a=c.angle+d;
      const {end,stopped}=flight(c,a,s.tables);
      const lead=mix(c,end,t);
      line(c,end,.56,red,.052*glow);
      line(c,end,.077,ink,.78*glow);
      line(c,end,.039,red,.88*glow);
      line(c,lead,.021,ivory,glow);
      if(ctx.env.patterns||later)for(let i=1;i<12;i+=2)
        line(mix(c,end,i/12),mix(c,end,(i+.5)/12),.052,ivory,.65*glow);
      for(const side of [-1,1]){
        const shoulder=offset(lead,a+Math.PI+side*.55,.36);
        line(shoulder,lead,.066,ink,glow);
        line(shoulder,lead,.033,ivory,glow);
      }
      if(stopped){
        arc(end,.23,.21,ink,.9,Math.PI/4,tau,4);
        arc(end,.194,.118,jade,1,Math.PI/4,tau,4);
      }
    }
  }
  function fire(c:Cast,s:Workshop,t:number){
    // A pale hot front closes on the hard red border. Small ticks show
    // exactly which unfired wheels would be glazed by this particular cone.
    const start=c.angle-c.width,span=2*c.width;
    const hot=c.reach*t;
    arc(c,c.reach,c.reach,red,.151+t*.093,start,span);
    arc(c,c.reach,.152,ink,.95,start,span);
    arc(c,c.reach-.023,.081,red,1,start,span);
    for(const side of [start,start+span]){
      const end=offset(c,side,c.reach);
      line(c,end,.106,ink,.84);
      line(c,end,.064,red);
      line(c,mix(c,end,t),.021,ivory,.99);
    }
    for(let i=0;i<11;i++){
      const a=start+span*(i+.5)/11;
      const tip=offset(c,a,hot),base=offset(c,a,Math.max(0,hot-.76));
      const spread=Math.min(.22,hot*span/27);
      quad(base,offset(base,a-1.57,spread),tip,offset(base,a+1.57,spread),gold,.89);
      if(ctx.env.patterns||i%2)line(c,offset(c,a,c.reach),.024,ivory,ctx.env.patterns?.38:.13);
    }
    if(hot>.14)arc(c,hot,.084,ivory,.95,start,span);
    for(const table of s.tables){
      if(table.phase!=='wet')continue;
      const dx=table.x-c.x,dz=table.z-c.z;
      const d=Math.hypot(dx,dz);
      if(d>c.reach||dx*Math.sin(c.angle)+dz*Math.cos(c.angle)<d*Math.cos(c.width))continue;
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2;
        const tip=offset(table,a,1.46);
        for(const side of [-1,1]){
          const tail=offset(table,a+side*.135,1.84);
          line(tail,tip,.084,ink,.96);line(tail,tip,.04,ivory,1);
        }
      }
    }
  }
  function drumCue(c:Cast,s:Workshop,state:Readonly<SimState>){
    const {t,holding,turn,aim,left}=drumTiming(c,s.clock);
    const echo=c.move==='answer';
    // Keep the pulse distinct from the playable socket on the opposite rim.
    const target=echo?beatSpot(aim):offset(c,aim,beatRadius*.67);
    const safe=!!c.friendly, now=state.player;
    const onMark=Math.hypot(now.x-target.x,now.z-target.z)<=padRadius;
    const color=safe?jade:red;
    const a=aim-c.width,span=c.width*2;
    const wave=c.reach*t;
    // Widen with radius, so the cast is visible near the hand as well as at
    // the rim. The sector matches the simulation's dot-product test.
    arc(c,c.reach,c.reach,color,safe?.13:.159+t*.086,a,span,28);
    if(!safe)arc(c,c.reach,.151,ink,.88,a,span);
    arc(c,c.reach,.081,color,1,a,span);
    for(const side of [a,a+span]){
      const end=offset(c,side,c.reach);
      line(c,end,.101,ink,.91);
      line(c,end,.055,color);
      line(c,offset(c,side,wave),.023,ivory,.93);
    }
    if(wave>.08){
      arc(c,wave,.107,ink,.93,a,span,22);
      arc(c,wave-.014,.059,holding?gold:ivory,1,a,span,22);
      if(wave>.45)arc(c,wave-.27,.042,color,.92,a,span,20);
    }
    for(let i=1;i<=6;i++){
      const r=c.reach*i/7;
      if(ctx.env.patterns)arc(c,r,.037,ivory,.46,a,span,16);
      else for(const side of [-1,1]){
        const b=aim+side*c.width;
        const p=offset(c,b,r);
        line(p,offset(p,b-side*Math.PI*.5,.19),.034,ivory,.88);
      }
    }
    if(echo){
      if(turn){
        // Ghost the previous stop and run an arrow along the true arc to the
        // next socket. Only the destination may be used when the beat lands.
        const start=beatSpot(c.angle);
        arc(start,padRadius,.092,ink,.83);
        for(let i=0;i<8;i++)arc(start,padRadius-.02,.049,gold,.97,i*tau/8,.46,6);
        arc(c,beatRadius+.069,.148,ink,.9,c.angle,turn,22);
        arc(c,beatRadius+.017,.061,gold,1,c.angle,turn,22);
        const angle=c.angle+turn*(1-left),point=beatSpot(angle);
        for(const d of [-1,1])line(point,offset(point,angle-Math.PI*.5+d*.59,.509),.068,ivory,.95);
      }
      arc(target,padRadius+.068,padRadius+.068,ink,.87);
      const active=safe||onMark;
      if(active)arc(target,padRadius,padRadius,jade,.34);
      arc(target,padRadius,.098,jade,.99);
      const ring=padRadius+1.45*(1-t);
      arc(target,ring+.032,.126,ink,.83);
      arc(target,ring,.067,ivory,.96);
      // At the correct radius the striking bars become a tick. Green alone
      // does not distinguish standing on the plate from merely approaching.
      for(let i=0;i<4;i++){
        const angle=aim+Math.PI*.25+i*tau/4;
        arc(target,padRadius-.196,.036,active?ivory:jade,.9,angle-.413,.826,7);
      }
      if(active){
        const mid={x:target.x-.12,z:target.z+.39};
        line({x:target.x-.59,z:target.z-.013},mid,.074,ivory);
        line(mid,{x:target.x+.611,z:target.z-.527},.074,ivory);
      }else{
        for(const d of [-1,1]){
          const top=offset(target,aim+d*.81,.735);
          line(offset(target,aim+d*.81,-.505),top,.061,jade);
          arc(top,.171,.149,ivory,1,0,tau,10);
        }
      }
    }else{
      const r=1.412*(1-t)+.367;
      arc(target,r+.04,.136,ink,.94,0,tau,24);
      arc(target,r,.071,holding?gold:ivory,1,0,tau,24);
      if(c.fake){
        for(const side of [-1,1]){
          const bar=offset(target,Math.PI/2,side*.151);
          line(offset(bar,0,-.274),offset(bar,0,.274),.085,holding?gold:ivory,holding?1:.64);
        }
      }
    }
  }

  function warning(s: Workshop, c: Cast, state:Readonly<SimState>) {
    const t = Math.max(0, Math.min(1, (s.clock - c.born) / Math.max(1,c.due - c.born)));
    const end = { x: c.tx, z: c.tz };
    switch (c.move) {
      case 'ink':
        stroke(c, end, t);
        break;
      case 'rail':
        puppetCharge(c,end,s);
        break;
      case 'skitter': {
        const owner=state.enemies.find(e=>e.id===c.owner);
        const land=owner?freeSpot(c.tx,c.tz,owner.radius):end;
        if(firstLesson(state.wave.number)){
          line(c,land,.026,jade,.67);
          arc(land,c.width,.042,jade,.87);
        }else path(c,land,c.width,t);
        break;
      }
      case 'salvo':
        salvo(c,s,t);
        break;
      case 'flame':
        fire(c,s,t);
        break;
      case 'slam':
      case 'peg': {
        const p = c.move === 'peg' ? end : c;
        arc(p, c.reach, c.reach, red, .17+.13*t);
        arc(p, c.reach+.037, .16, ink,.9);
        arc(p, c.reach, .085, red);
        arc(p, Math.max(.085,c.reach*(1-t)), .065, ivory, .95);
        if(c.move==='peg'){
          // Sight line from the mallet ends at the rim. Only the pad is hit.
          const a=Math.atan2(c.x-p.x,c.z-p.z);
          const d=Math.hypot(c.x-p.x,c.z-p.z)-c.reach-.27;
          for(let k=0;k<d;k+=.64)line(offset(c,a,-k),offset(c,a,-k-.26),.027,gold,.88);
          for(let i=0;i<4;i++){
            const b=tau*i/4;
            line(offset(p,b,1.698),offset(p,b,1.735+.425*(1-t)),.075,ivory);
          }
        }else{
          for(let i=0;i<8;i++){
            const a=tau*(i+.5)/8;
            const tip=offset(p,a,c.reach*(.96-t*.3));
            for(const side of [-1,1])line(tip,offset(tip,a+.87*side,.456),.04,ivory,.92);
          }
        }
        break;
      }
      case 'beat':
      case 'answer':
        drumCue(c,s,state);
        break;
      case 'sweep': {
        const a=c.angle-c.width,span=2*c.width;
        arc(c,c.reach,c.reach,red,.214,a,span);
        arc(c,c.reach,.13,ink,.96,a,span);
        arc(c,c.reach-.009,.077,red,1,a,span);
        arc(c,c.reach*t,.082,ivory,.92,a,span);
        for(const side of [a,a+span]){
          const end=offset(c,side,c.reach);
          line(c,end,.091,ink,.92);
          line(c,end,.047,red,.97);
        }
        if(ctx.env.patterns)for(let i=1;i<6;i++)arc(c,c.reach*i/6,.04,ivory,.47,a,span,18);
      }
    }
  }
  function draw(s: Workshop,state:Readonly<SimState>) {
    if (s.site === 'paper' || s.site === 'puppet')
      for (let i = 0; i < 2; i++) {
        const x = paperX[i],
          paper = s.site === 'paper';
        const pad = { x, z: paper ? 4 : 3 },
          age = s.clock - s.water[i];
        const ready = paper ? age >= 126 : s.blocked !== i + 1 && !s.casts.some((c) => c.move === 'rail' && c.locked && !c.calf);
        flower(pad, ready ? (s.branch === Math.sign(x) ? gold : jade) : clay, ready, paper);
        if (paper && age >= 0 && age < 126) {
          arc(pad, 1.5, 0.12, ivory, 0.9, 0, (tau * age) / 126);
          if (age < 44) line({ x, z: 4 }, { x, z: 4 - 14 * Math.min(1, age / 18) }, channelWidth, ivory, 0.64 * (1 - age / 44));
        }
      }
    for (const d of s.dots) {
      arc(d, 0.67, 0.67, ink, 0.96);
      arc(offset(d, 1, 0.7), 0.26, 0.26, ink, 0.91);
      arc(offset(d, 2, 0.81), 0.11, 0.11, ink, 0.92);
    }
    if (s.site === 'kiln')
      for (const table of s.tables) {
        const whole = table.phase === 'shield',
          wet = table.phase === 'wet';
        if (whole || table.phase === 'cracked') {
          const col = whole ? jade : clay;
          arc(table,1.8,.091,ink,.94);
          arc(table,1.8,.052,col,.99);
          // The ten gold flecks disappear after the first absorbed shard.
          if(whole)for(let i=0;i<10;i++){
            const a=(i*tau)/10;
            arc(table,1.81,.069,ivory,1,a,.23,4);
          }
        } else {
          arc(table,1.38,.086,ink,.92);
          arc(table,1.366,.05,wet?gold:clay,.96,0,tau*(wet?1:1-(table.reset-s.clock)/155),36);
          if(wet)for(let i=0;i<6;i++){
            const a=i*tau/6+s.clock*.009;
            arc(table,1.209,.075,ivory,.91,a,.42,5);
          }
        }
      }
    for (const c of s.casts) warning(s, c, state);
    // They burn: `vfx/bolts.ts`.
    if (!flags.savage) for (const b of s.shards) {
      line(b, { x: b.x - b.vx * 3, z: b.z - b.vz * 3 }, 0.14, red, 0.9, 0.59);
      const angle=Math.atan2(b.vx,b.vz);
      arc(b,.26,.26,ink,1,angle,tau,4,.61);
      arc(b, .183, .183, ivory, 1, angle, tau, 4, .63);
      arc(b, 0.27, 0.09, red, 1, 0, tau, 10);
    }
    if (s.seal) {
      const p = s.seal;
      arc(p, 1.08, 1.08, ink, 0.8);
      arc(p, 1.1, 0.11, gold, 1, 0, tau, 4);
      arc(p, 0.8, 0.12, ivory, 1, Math.PI / 4, tau, 4);
      arc(p, 0.45, 0.27, gold, 1, 0, tau, 4);
      arc(p, 1.26, 0.09, gold, 1, 0, (tau * (p.until - s.clock)) / 240);
    }
    if (s.effect) {
      const f = (s.effect.until - s.clock) / 24;
      arc(s.effect, 2.5 - 2 * f, 0.15, s.effect.type === 'hit' ? red : ivory, f);
    }
  }
  return {
    update(shop: Workshop, state: Readonly<SimState>) {
      count = 0;
      if (state.phase === 'playing' && state.wave.phase !== 'cleared') draw(shop, state);
      marks.visible = count > 0;
      if (!count) return;
      geometry.setDrawRange(0, count);
      for (const a of [xyz, rgba, washes, fibres]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, count * a.itemSize);
        a.needsUpdate = true;
      }
    },
    dispose() {
      marks.visible = false;
      marks.removeFromParent();
      geometry.dispose();
      mat.dispose();
    },
  };
}
