import {Group, InstancedMesh, Object3D, Vector2} from 'three';
import {LANTERNS} from '../../game/config';
import {kilnMouths,wheels} from '../../game/workshops/route';
import type {SimState} from '../../game/types';
import {LAYER_REFLECT,type RenderContext} from '../contracts';
import {sampler,tau} from './yard';
import {lacquerFinish} from './lacquer';
import type {WorkshopPack} from './art';

type Placement={x:number;y:number;z:number;angle:number;scale:number};

/** All repeated pottery, statuary and bronze stands share the site's texture.
 * The library owns the vertex data. Each visit owns only the instance buffers. */
export function fixtures(ctx:RenderContext,pack:WorkshopPack){
  const root=new Group();
  root.name='workshop.tools';
  const power=new Vector2();
  const material=lacquerFinish(ctx,power,pack.atlas);
  const batches:InstancedMesh[]=[];
  const pose=new Object3D();
  const updates:((s:Readonly<SimState>)=>void)[]=[];

  function batch(name:string,capacity:number){
    const geo=pack.skins.get('prop-'+name);
    if(!geo)throw new Error('prop:'+name);
    const mesh=new InstancedMesh(geo,material,capacity);
    mesh.name='workshop.'+name;
    mesh.receiveShadow=true;
    mesh.layers.enable(LAYER_REFLECT);
    root.add(mesh);
    batches.push(mesh);
    return mesh;
  }
  function set(mesh:InstancedMesh,i:number,p:Placement){
    pose.position.set(p.x,p.y,p.z);
    pose.rotation.set(0,p.angle,0);
    pose.scale.setScalar(p.scale);
    pose.updateMatrix();
    mesh.setMatrixAt(i,pose.matrix);
  }
  function place(name:string,points:Placement[],detail=false){
    const mesh=batch(name,points.length);
    points.forEach((p,i)=>set(mesh,i,p));
    mesh.instanceMatrix.needsUpdate=true;
    mesh.computeBoundingSphere();
    if(!detail)return;
    // Only small ornaments may disappear. 2m of hysteresis prevents flicker
    // around a threshold. Keep the full sphere for all subsets of instances.
    const visible=points.map(()=>true);
    updates.push(({player})=>{
      const cutoff=ctx.quality.level==='low'?11:ctx.quality.level==='medium'?16:23;
      let dirty=false;
      for(let i=0;i<points.length;i++){
        const p=points[i],dx=p.x-player.x,dz=p.z-player.z;
        const show=dx*dx+dz*dz<(cutoff+(visible[i]?2:0))**2;
        if(visible[i]!==show){visible[i]=show;dirty=true;}
      }
      if(!dirty)return;
      let count=0;
      for(let i=0;i<points.length;i++)if(visible[i])set(mesh,count++,points[i]);
      mesh.count=count;
      mesh.instanceMatrix.needsUpdate=true;
    });
  }

  if(pack.site==='paper'){
    const side=LANTERNS.filter(p=>Math.abs(p.x)>6);
    const end=LANTERNS.filter(p=>Math.abs(p.x)<6);
    place('inkstand',side.map(({x,z},i)=>({
      x:x-.37*Math.sign(x),y:.052,z:z+.19,angle:-Math.sign(x)*.66,scale:i%2?.85:.74,
    })),true);
    place('basket',end.map(({x,z},i)=>({
      x:x-.44*Math.sign(x),y:.05,z:z+.12,angle:i*1.63,scale:.79,
    })),true);
  }
  if(pack.site==='puppet'){
    place('pavilion',[{x:0,y:0,z:-17.58,angle:0,scale:6.41}]);
    const flags:Placement[]=[],flowers:Placement[]=[];
    const rand=sampler(285133);
    for(const s of [-1,1]){
      for(const [x,z,scale] of [[6.42,-15.2,1.27],[12.332,-10.73,1.06],[15.7,-3.1,1.417]]){
        flags.push({x:x*s,y:0,z,scale,angle:s>0?.37:Math.PI-.36});
      }
      // Loose clusters in the water gaps, leaving a clear view of the guide
      // rails, the bell and the two control pedals.
      for(const [x,z,n] of [[3.22,-10.51,4],[6.93,-8.32,4],[11.46,4.317,4],[4.43,9.11,3]]){
        for(let k=0;k<n;k++){
          const a=k*2.399+rand()*.36, r=.821*Math.sqrt(k);
          flowers.push({x:s*(x+Math.cos(a)*r),y:.026,z:z+Math.sin(a)*r,
             scale:.76+rand()*.61,angle:rand()*tau});
        }
      }
    }
    place('flag',flags);
    place('lotus',flowers,true);
    place('carp',LANTERNS.map(({x,z},i)=>({
      x:x-.49*Math.sign(x),y:.062,z:z-.22*Math.sign(z),scale:.82+.12*(i%3),angle:x<0?Math.PI+.37:-.37,
    })),true);
  }
  if(pack.site==='drum'){
    // The gate's lowest eave reaches z=-16.3624. Fit the gong between
    // that line and the 15 m arena. Only the stand's feet are shallower.
    const rear=-15.8, size=.897;
    const stand=batch('stand',1);
    pose.position.set(0,.33,rear);pose.rotation.set(0,0,0);pose.scale.set(size,size,.542);
    pose.updateMatrix();
    stand.setMatrixAt(0,pose.matrix);stand.instanceMatrix.needsUpdate=true;
    stand.computeBoundingSphere();
    const disc=batch('gong',1);
    disc.frustumCulled=false;
    // The frame stays on its feet. Rotate the gong about the two top loops
    // and keep the impulse phase on the same frozen clock as a beat.
    updates.push(({workshop})=>{
      const event=workshop!.effect;
      const left=event ? (event.until-workshop!.clock)/24 : 0;
      const swing=left>0&&ctx.env.glareScale>=1?
        Math.sin(13*(1-left))*left*left*.092:0;
      pose.rotation.set(swing,0,0);
      pose.scale.setScalar(size);
      pose.position.set(0,.33+(6.15-2.506*Math.cos(swing))*size,rear-2.506*Math.sin(swing)*size);
      pose.updateMatrix();
      disc.setMatrixAt(0,pose.matrix);
      disc.instanceMatrix.needsUpdate=true;
    });
    const drums:Placement[]=[],flags:Placement[]=[];
    for(const side of [-1,1]){
      for(const [angle,scale] of [[.394,1.814],[.673,1.29],[1.035,1.665],[1.343,1.05]]){
        const x=16.992*Math.sin(angle)*side,z=-16.992*Math.cos(angle);
        drums.push({x,y:.29,z,angle:-side*angle-.163,scale});
      }
      for(const [angle,scale] of [[.304,1.397],[.843,1.126],[1.221,1.524]]){
        flags.push({x:Math.sin(angle)*side*17.7,y:.432,z:-Math.cos(angle)*17.7,angle:-side*(angle+.18),scale});
      }
    }
    place('drum',drums);
    place('banner',flags);
    place('mallets',LANTERNS.map(({x,z},i)=>({
      x:x-.38*Math.sign(x),y:.072,z:z+.239,angle:i*.678,scale:.711+.07*(i%3)
    })),true);
  }
  if(pack.site==='kiln'){
    place('oven',kilnMouths.map(({x,z})=>{
      const d=Math.hypot(x,z);
      return {x:x*(1+1.21/d),y:x>0?.44:.235,z:z*(1+1.21/d),angle:Math.atan2(-x,-z),scale:x===0?1.39:1.13};
    }));
    place('vases',LANTERNS.map(({x,z},i)=>({
      x:x-.374*Math.sign(x),y:.052,z:z+.238,angle:i*.46,scale:.73+.062*(i%4),
    })),true);
    place('turntable',wheels.map(({x,z})=>({x,y:.038,z,angle:0,scale:1})));
    const table={
      wet:batch('clay',wheels.length),
      shield:batch('glaze',wheels.length),
      cracked:batch('crack',wheels.length),
    };
    const keys=['wet','shield','cracked'] as const;
    for(const phase of keys){
      const mesh=table[phase];
      mesh.frustumCulled=false;
      mesh.count=0;
    }
    updates.push(s=>{
      const shop=s.workshop!;
      power.x=ctx.env.glareScale*(.46+.21*Math.sin(shop.clock*.056)+.18*Math.sin(shop.clock*.194));
      power.y=shop.clock/60;
      for(const phase of keys)table[phase].count=0;
      for(const t of shop.tables){
        if(t.phase==='spent')continue;
        const mesh=table[t.phase];
        const dx=t.x-s.player.x,dz=t.z-s.player.z;
        // The shield intercepts projectiles only. Lower the crown when the
        // player walks through it, keeping the foot at the same radius.
        const low=t.phase==='wet'?1:.39+.61*Math.min(1,Math.max(0,(dx*dx+dz*dz-.8)*.34));
        pose.position.set(t.x,.038,t.z);
        pose.rotation.y=t.phase==='wet'?shop.clock*.009:Math.atan2(t.x,t.z);
        pose.scale.set(1,low,1);
        pose.updateMatrix();
        mesh.setMatrixAt(mesh.count++,pose.matrix);
      }
      for(const phase of keys){
        const mesh=table[phase];
        mesh.visible=mesh.count>0;
        if(mesh.visible)mesh.instanceMatrix.needsUpdate=true;
      }
    });
  }
  return {root,update(state:Readonly<SimState>){for(const fn of updates)fn(state);},
    dispose(){
      root.removeFromParent();
      for(const mesh of batches)mesh.dispose();
      material.dispose();
    },
  };
}
