import { expect, it, vi } from 'vitest';
import {readFileSync} from 'node:fs';
import { type Material, Scene, Texture, Vector3, SkinnedMesh } from 'three';
import {readSkins,WorkshopArt,type WorkshopPack} from '../src/render/workshops/art';
import {articulate} from '../src/render/workshops/motion';
import { createWorld } from '../src/game/world';
import { startWave } from '../src/game/waves';
import { openFloor } from '../src/game/workshops/route';
import { type Site,type Role, ROLES, SITES } from '../src/game/workshops/types';
import type { RenderContext } from '../src/render/contracts';
import { curtain } from '../src/render/workshops/curtain';
import { ZONE_PAUSE } from '../src/game/config';
import { Latecomer } from '../src/render/late';
import { createWorkshopActors } from '../src/render/workshops/actors';
import { createWorkshopSigns,drumTiming,flight,railTiming } from '../src/render/workshops/signs';
import {drumDeck} from '../src/render/workshops/drumYard';
import {settle} from '../src/render/workshops/yard';
import {puppetDeck} from '../src/render/workshops/puppetYard';
import {kilnDeck} from '../src/render/workshops/kilnYard';
import { paperDeck } from '../src/render/workshops/paperYard';

const bones:Record<Role,number>={marten:12,brush:11,painter:13,fan:10,beetle:10,potter:13,buffalo:11,jester:11,master:9,stork:6,strongman:11,keeper:12};
const frame={alpha:1,dt:1/60,simDt:1/60,time:5,foeAlpha:1,foeDt:1/60};

async function pack(site:Site):Promise<WorkshopPack>{
  const glb=readFileSync('src/render/workshops/models/'+site+'.glb');
  const atlas=new Texture();
  atlas.image={close:vi.fn()};
  return {site,atlas,skins:await readSkins(Uint8Array.from(glb).buffer,site)};
}

it('keeps each skin on the original pivots through the eight poses',async()=>{
  for(const site of SITES){
    const roles=ROLES[site];
    const loaded=await pack(site);
    for(const [i,role] of [...roles,roles[site==='paper'||site==='kiln'?1:0]].entries()){
      const pattern=articulate(role,i===3,loaded.skins.get(role+(i===3?'-elite':''))!), skin=pattern.bones(), g=pattern.geometry;
      expect(skin.length).toBe(bones[role]);
      const {position,normal,color,skinIndex,skinWeight}=g.attributes;
      expect(normal.count).toBe(position.count);
      expect(normal.normalized).toBe(true);
      expect(normal.array).toBeInstanceOf(Int8Array);
      expect(g.attributes.finish.array).toBeInstanceOf(Uint8Array);
      expect(color.count).toBe(position.count);
      expect(g.index?.array.every(i=>i<position.count)).toBe(true);
      expect(position.array.every(Number.isFinite)&&normal.array.every(Number.isFinite)).toBe(true);
      let bad=0;
      for(let v=0;v<position.count;v++){
        const len=Math.hypot(normal.getX(v),normal.getY(v),normal.getZ(v));
        if(Math.abs(1-len)>.007)bad++;
        const sum=skinWeight.getX(v)+skinWeight.getY(v)+skinWeight.getZ(v)+skinWeight.getW(v);
        if(skinIndex.getX(v)>=skin.length||skinIndex.getY(v)>=skin.length||Math.abs(sum-1)>.00001)bad++;
      }
      expect(bad).toBe(0);
      for(let i=0;i<8;i++){
        pattern.animate(skin,{age:i*.41,stride:Math.sin(i*.41),moving:i<3?1:0,ready:i===3?1:0,hit:i===4?1:0,weary:i===5?1:0,furious:i===6?1:0,down:i===7?1:0});
        skin[0].updateWorldMatrix(true,true);
        expect(skin.every(b=>b.matrixWorld.elements.every(Number.isFinite))).toBe(true);
      }
      g.dispose();
    }
  }
});

it.each([{name:'paper',deck:paperDeck},{name:'kiln',deck:kilnDeck},{name:'puppet',deck:puppetDeck},{name:'drum',deck:drumDeck}])('keeps $name below ground warnings and deterministic across visits',({deck})=>{
  const a=settle(deck().geometry()),b=settle(deck().geometry());
  const p=a.getAttribute('position');
  let max=-Infinity;
  for(let i=0;i<p.count;i++)max=Math.max(max,p.getY(i));
  // Those of ordinary foes lie at .03, see telegraphs.ts. What a fight leaves on the ground is at .032.
  expect(max).toBeLessThan(.028);
  const v0=new Vector3(),v1=new Vector3(),v2=new Vector3();
  const indices=a.getIndex()!.array;
  let minimum=Infinity;
  for(let i=0;i<indices.length;i+=3){
    v0.fromBufferAttribute(p,indices[i]);
    v1.fromBufferAttribute(p,indices[i+1]).sub(v0);
    v2.fromBufferAttribute(p,indices[i+2]).sub(v0);
    minimum=Math.min(minimum,v1.cross(v2).lengthSq());
  }
  expect(minimum).toBeGreaterThan(0);
  expect(p.array.every((x,i)=>x===b.attributes.position.array[i])).toBe(true);
  a.dispose();b.dispose();
});

function fight(){
  const w=createWorld(),s=w.state;
  s.phase='playing';
  s.wave.number=5;
  s.workshop=openFloor({site:'paper',step:5},321,5);
  startWave(w);
  const scene=new Scene();
  const ctx={scene,anchors:{},env:{glareScale:1}} as unknown as RenderContext;
  return {s,scene,ctx};
}

it.each(SITES)('binds the %s finale to the existing intermission and keeps shared art alive',async site=>{
  const {ctx,s}=fight();
  const source=await pack(site);
  const view=curtain(ctx,source);
  const release=vi.spyOn(view.pieces.geometry,'dispose');
  view.update(s,false);
  expect(view.pieces.visible).toBe(false);
  s.wave.phase='cleared';
  s.wave.timer=ZONE_PAUSE-2;
  view.update(s,false);
  const positions=view.pieces.instanceMatrix.array;
  expect(view.pieces.visible).toBe(true);
  expect(ctx.curtain).toBe(view.pieces.position);
  expect(positions.every(Number.isFinite)).toBe(true);
  const still=positions.slice();
  view.update(s,false);
  expect(positions).toEqual(still);
  s.wave.timer-=.63;
  view.update(s,false);
  expect(positions).not.toEqual(still);
  s.wave.timer=0;
  view.update(s,false);
  expect(view.pieces.visible).toBe(false);
  view.dispose();
  expect(ctx.curtain).toBeUndefined();
  expect(release).not.toHaveBeenCalled();
  for(const g of source.skins.values())g.dispose();
  expect(release).toHaveBeenCalledOnce();
  source.atlas.dispose();
});

it('releases only inactive welded buffers and keeps a shared silhouette alive for the next lesson',()=>{
  const {ctx,s}=fight();
  const mesh=new SkinnedMesh(), other=new SkinnedMesh(mesh.geometry,mesh.material);
  const release=vi.spyOn(mesh.geometry,'dispose');
  const renderer=new Latecomer(ctx,'other calling',({scene})=>{
    scene.add(mesh,other);
    return {name:'figure',update(){},dispose(){}};
  },state=>state.calling==='sword');
  renderer.open();
  s.calling='sword';
  renderer.parkSkins(s);
  expect(release).not.toHaveBeenCalled();
  s.calling='seal';
  renderer.update(frame,s);
  renderer.parkSkins(s);
  expect(release).toHaveBeenCalledTimes(1);
  s.calling='sword';
  renderer.update(frame,s);
  expect(mesh.parent?.visible).toBe(true);
  expect(mesh.geometry).toBe(other.geometry);
  renderer.dispose();
});

it('reuses a pooled skin, holds it through hit-stop, then disposes its owners exactly once',async()=>{
  const {s,scene,ctx}=fight();
  const contents=await pack('paper');
  const art=new WorkshopArt(vi.fn(),async()=>contents);
  art.select('paper');
  await Promise.resolve();
  expect(art.waiting('paper')).toBe(false);
  const actors=createWorkshopActors(ctx,art);
  actors.update(frame,s);
  const mesh=scene.children[0] as SkinnedMesh;
  const {skeleton,geometry}=mesh;
  const freeBone=vi.spyOn(skeleton,'dispose'),freeGeo=vi.spyOn(geometry,'dispose');
  mesh.updateMatrixWorld();
  const old=skeleton.bones.map(b=>b.matrixWorld.toArray());
  actors.update({...frame,foeDt:0,simDt:0},s);
  mesh.updateMatrixWorld();
  expect(skeleton.bones.map(b=>b.matrixWorld.toArray())).toEqual(old);
  const e=s.enemies.splice(0,1)[0];
  actors.update(frame,s);
  expect(scene.children).toHaveLength(0);
  s.enemies.push(e);actors.update(frame,s);
  expect(scene.children[0]===mesh).toBe(true);
  s.enemies.length=0;s.workshop=undefined;
  art.select(null);
  actors.update(frame,s);actors.dispose();art.dispose();
  expect((contents.atlas.image as ImageBitmap).close).toHaveBeenCalledTimes(1);
  expect(freeBone).toHaveBeenCalledTimes(1);
  expect(freeGeo).toHaveBeenCalledTimes(1);
  expect(scene.children).toHaveLength(0);
});

it('drops a superseded decode and never reuses a closed image on re-entry',async()=>{
  let done!:(p:WorkshopPack)=>void;
  const pending=new Promise<WorkshopPack>(resolve=>done=resolve);
  const first=await pack('paper'), second=await pack('paper');
  const fail=vi.fn();
  const fetch=vi.fn().mockReturnValueOnce(pending).mockResolvedValueOnce(second);
  const art=new WorkshopArt(fail,fetch);
  art.select('paper');
  expect(art.waiting('paper')).toBe(true);
  art.select(null);
  art.select('paper');
  art.select('paper');
  done(first);
  await pending;
  expect(art.pack===second).toBe(true);
  expect((first.atlas.image as ImageBitmap).close).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fail).not.toHaveBeenCalled();
  art.dispose();
  expect((second.atlas.image as ImageBitmap).close).toHaveBeenCalledTimes(1);
});

it('draws the real shard path to the far side of the arena or the first intact stop',()=>{
  const c={id:3,owner:5,kind:'warden' as const,move:'salvo' as const,x:0,z:-14,tx:0,tz:0,angle:0,width:.7,reach:26,born:0,due:72,damage:8,gaps:0};
  const stop={x:0,z:-5,phase:'shield' as const,reset:0,group:0};
  expect(flight(c,0,[]).end.z).toBe(16);
  expect(flight(c,0,[stop]).end.z).toBeCloseTo(-6.8);
  expect(flight(c,0,[{...stop,x:1.81}]).stopped).toBe(false);
  expect(flight(c,0,[{...stop,phase:'cracked',group:3}]).stopped).toBe(true);
  expect(flight(c,0,[{...stop,phase:'cracked',group:2}]).stopped).toBe(false);
});

it('keeps the workshop shader out of the pond and reuses its batch until the visit ends', () => {
  const { s, scene, ctx } = fight();
  const workshop = s.workshop;
  s.workshop = undefined;
  const signs = createWorkshopSigns(ctx);
  expect(scene.children).toHaveLength(0);
  signs.update(frame, s);
  expect(scene.children).toHaveLength(0);
  s.workshop = workshop;
  signs.update(frame, s);
  const mesh = scene.getObjectByName('workshop.signals') as SkinnedMesh;
  const geometry = vi.spyOn(mesh.geometry, 'dispose');
  const material = vi.spyOn(mesh.material as Material, 'dispose');
  signs.update(frame, s);
  expect(scene.children).toHaveLength(1);
  expect(scene.children[0]).toBe(mesh);
  s.workshop = undefined;
  signs.update(frame, s);
  expect(scene.children).toHaveLength(0);
  expect(geometry).toHaveBeenCalledTimes(1);
  expect(material).toHaveBeenCalledTimes(1);
  s.workshop = workshop;
  signs.update(frame, s);
  expect(scene.getObjectByName('workshop.signals')).toBeDefined();
  expect(scene.children[0]).not.toBe(mesh);
  signs.dispose();
  expect(geometry).toHaveBeenCalledTimes(1);
  expect(material).toHaveBeenCalledTimes(1);
  expect(scene.children).toHaveLength(0);
});

it('keeps washed channels on their own stroke and clears a warning immediately on cancellation',()=>{
  const {s,scene,ctx}=fight();
  const signs=createWorkshopSigns(ctx),w=s.workshop!;
  const a={id:1,owner:s.enemies[0].id,kind:s.enemies[0].kind,move:'ink' as const,x:-11,z:-5,tx:11,tz:5,angle:0,width:.78,reach:14,born:0,due:72,damage:8,gaps:1};
  w.clock=40;
  w.casts.push(a,{...a,id:2,gaps:2,imprint:true,due:116});
  signs.update(frame,s);
  const mesh=scene.children[0] as SkinnedMesh;
  const codes=mesh.geometry.attributes.wash.array.slice(0,mesh.geometry.drawRange.count);
  expect(new Set(codes)).toEqual(new Set([0,2,3]));
  w.casts.length=0; signs.update(frame,s);
  expect(mesh.geometry.attributes.wash.array.slice(0,mesh.geometry.drawRange.count).every(v=>v===0)).toBe(true);
  s.workshop=undefined;signs.update(frame,s);expect(mesh.visible).toBe(false);
  signs.dispose();expect(scene.children).toHaveLength(0);
});

it('keeps one continuous travel cue through the puppet pivot and closes the controls 42 ticks early',()=>{
  const c={id:12,owner:41,kind:'warden' as const,move:'rail' as const,x:0,z:-11,tx:0,tz:11,
    born:8,due:152,angle:0,width:1.12,reach:0,damage:12,gaps:0};
  expect(railTiming(c,c.born)).toEqual({approach:0,leave:0,open:1});
  const half=railTiming(c,80);
  expect(half.approach).toBe(1);expect(half.leave).toBe(0);
  expect(railTiming(c,109).open).toBeCloseTo(1/102);
  expect(railTiming(c,110).open).toBe(0);
  expect(railTiming({...c,calf:true},8).open).toBe(0);
  expect(railTiming({...c,x:0,z:0,tx:-10,tz:-5},80)).toEqual({approach:1,leave:.5,open:half.open});
  expect(railTiming(c,c.due)).toEqual({approach:1,leave:1,open:0});
});

it('distinguishes the false rest from the unbroken answer and applies a rotation only once',()=>{
  const beat={id:1,owner:4,kind:'husk' as const,move:'beat' as const,x:0,z:0,tx:0,tz:0,
            angle:0,width:.38,reach:14.8,born:0,due:102,damage:4,gaps:0,fake:true};
  for(let clock=36;clock<66;clock++){
    expect(drumTiming(beat,clock)).toMatchObject({t:.5,holding:true});
  }
  expect(drumTiming(beat,67).t).toBeGreaterThan(.5);
  expect(drumTiming(beat,102)).toMatchObject({t:1,holding:false});
  const answer={...beat,move:'answer' as const,angle:Math.PI,turn:Math.PI/4,born:102,due:226};
  const locked={...answer,angle:answer.angle+answer.turn,locked:true};
  expect(drumTiming(answer,117)).toMatchObject({aim:locked.angle,left:.5});
  expect(drumTiming(locked,132)).toMatchObject({aim:locked.angle,turn:0,left:0});
  expect(drumTiming(locked,164)).toMatchObject({t:.5,holding:false});
});
