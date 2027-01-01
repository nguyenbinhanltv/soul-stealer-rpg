import {
  DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial,
} from 'three';
import { curtain } from './curtain';
import type { SimState } from '../../game/types';
import { LAYER_REFLECT, type RenderContext, type SceneSystem } from '../contracts';
import { stylize } from '../stylized';
import { workshopFloor } from './sceneryFloor';
import { Form, skyline, waterwheel } from './sceneryForms';
import { Yard } from './yard';
import {fixtures} from './fixtures';
import type {WorkshopArt,WorkshopPack} from './art';

/** Print from the same woodblock as the deck. Pin the top edge, turn only the
 * free end out of the wind. The atlas is owned and released by the floor. */
function hang(ctx:RenderContext, cut:Yard, floor: MeshStandardMaterial) {
  const material=stylize(new MeshStandardMaterial({map:floor.map,vertexColors:true,side:DoubleSide}),ctx.env,
    {detail:.44,softNormals:true,rim:.12});
  const shade=material.onBeforeCompile,key=material.customProgramCacheKey();
  const time={value:0};
  material.customProgramCacheKey=()=>key+'/paperhang';
  material.onBeforeCompile=(shader,renderer)=>{
    shade.call(material,shader,renderer);
    shader.uniforms.uCurtainTime=time;
    shader.vertexShader='attribute float surface; uniform float uCurtainTime;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      float loose = clamp((surface*.05-position.y)*.43,0.,1.);
      float breeze = uCurtainTime*1.55+position.x*.77+position.y*.87;
      float bend = loose*loose*(.25+.19*sin(breeze)+.1*sin(breeze*2.6));
      transformed.z+=bend;
      transformed.y+=.33*bend;
      transformed.x+=.075*loose*sin(breeze);`);
  };
  const mesh=new Mesh(cut.geometry(),material);
  mesh.receiveShadow=true;
  mesh.layers.enable(LAYER_REFLECT);
  return {mesh,time};
}

function buildSite(ctx: RenderContext, pack: WorkshopPack) {
  const site=pack.site;
  const root = new Group();
  root.name = 'workshop.' + site;
  const tools=fixtures(ctx,pack);
  root.add(tools.root);
  const floor = workshopFloor(ctx,pack);
  const paint = stylize(new MeshStandardMaterial({ vertexColors: true, side: DoubleSide }), ctx.env,
    { detail: 0.51, rim: 0.28 });
  const flame = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
  const set = new Form(), lit = new Form();
  const panels=new Yard();
  skyline[site](set,lit,panels);
  const paper = site==='paper'?hang(ctx,panels,floor.material):undefined;
  if(paper)root.add(paper.mesh);
  const shore = new Mesh(set.geometry(), paint);
  const glow = new Mesh(lit.geometry(), flame);
  shore.receiveShadow=true;
  shore.layers.enable(LAYER_REFLECT);
  glow.layers.enable(LAYER_REFLECT);
  const finale = curtain(ctx,pack);
  root.add(floor, shore, glow, finale.pieces);
  let wheel: Mesh | undefined;
  if (site === 'paper') {
    const frame = new Form();
    waterwheel(frame);
    wheel = new Mesh(frame.geometry(), paint);
    wheel.position.set(0, 2.66, -16.81);
    wheel.layers.enable(LAYER_REFLECT);
    root.add(wheel);
  }
  ctx.scene.add(root);
  let age = 0;
  return {
    pack,
    update(state: Readonly<SimState>, dt: number) {
      const calm = ctx.env.glareScale < 1;
      age += dt;
      tools.update(state);
      if(paper)paper.time.value+=dt*(calm?.36:1);
      if (wheel) wheel.rotation.z = -age * (calm ? 0.046 : 0.18);
      const flicker = calm ? 0 : Math.sin(age * 3) * 0.07 + Math.sin(age * 7.2) * 0.054;
      if(site==='kiln')floor.material.userData.coals.value=.72+flicker;
      flame.color.setScalar((site === 'kiln' ? 1.74 : 1.31) + flicker);
      finale.update(state, calm);
    },
    dispose() {
      root.removeFromParent();
      tools.dispose();
      paper?.mesh.geometry.dispose();
      paper?.mesh.material.dispose();
      if(floor.material.map!==pack.atlas)floor.material.map?.dispose();
      floor.geometry.dispose();
      floor.material.dispose();
      wheel?.geometry.dispose();
      shore.geometry.dispose();
      glow.geometry.dispose();
      finale.dispose();
      paint.dispose();
      flame.dispose();
    },
  };
}

/** Retain the painting between the five floors of a single site. A return to
 * the old pond immediately removes its geometry, texture and instance buffer. */
export function createScenery(ctx: RenderContext, art:WorkshopArt): SceneSystem {
  let active: ReturnType<typeof buildSite> | undefined;
  return {
    name: 'workshop scenery',
    update(frame, sim) {
      const pack = sim.workshop?.site===art.pack?.site ? art.pack : undefined;
      if (pack !== active?.pack) {
        active?.dispose();
        active = pack ? buildSite(ctx,pack) : undefined;
      }
      active?.update(sim, frame.simDt);
    },
    dispose() {
      active?.dispose();
      active = undefined;
    },
  };
}
