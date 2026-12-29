/** The static stage: dais, slabs, banks, gate, bridge and tower, exactly as modelled. */
import { clustered } from './distanceLod';
import { cacheDiorama } from './shadowCache';
import { shadowCells } from './cells';
import { DirectionalLight, Frustum, Group, Matrix4, Mesh, MeshStandardMaterial, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAYER_REFLECT, type RenderContext, type SceneSystem } from '../contracts';
import { grainOf } from '../grain';
import { LAYER_KEPT } from '../keptShadow';
import { stylize } from '../stylized';
import { rackOf } from './greatBell';
import { trunksOf } from './foliage';

const SURFACES: Record<string, { rim: number; detail: number }> = {
  M_Stone: { rim: 0.3, detail: 0.75 },
  M_Wood: { rim: 0.35, detail: 0.5 },
  M_Leaf: { rim: 0.4, detail: 0 },
};

export function stageSurface(template: MeshStandardMaterial, env: RenderContext['env'], grain = grainOf(template)) {
  const { rim, detail } = SURFACES[template.name] ?? { rim: 0.3, detail: 0.4 };
  return stylize(template.clone(), env, { rim, detail, grain, snow: true, wet: true });
}

export function createDiorama(ctx: RenderContext): SceneSystem {
  const { env, scene } = ctx;
  const group = new Group();
  group.name = 'diorama';
  const materials = new Map<string, MeshStandardMaterial>();
  const batches = new Map<MeshStandardMaterial, BufferGeometry[]>();
  const merged: BufferGeometry[] = [];
  const light = scene.children.find((o): o is DirectionalLight => o instanceof DirectionalLight && o.castShadow);
  const levels:((on:boolean)=>boolean)[]=[];
  const cells: ReturnType<typeof shadowCells>[] = [];
  const identity = new Matrix4();
  const lens = new Matrix4();
  const view = new Frustum();
  const take = (template: MeshStandardMaterial, part: BufferGeometry) => {
    let material = materials.get(template.name);
    if (!material) {
      // Paving, rocks and banks are one body, so that they are one draw.
      material = stageSurface(template, env, template.name === 'M_Stone' ? 'bank' : undefined);
      materials.set(template.name, material);
    }
    let parts = batches.get(material);
    if (!parts) {
      parts = [];
      batches.set(material, parts);
    }
    parts.push(part);
  };
  const source = ctx.assets.instantiate('diorama');
  source.updateMatrixWorld(true);
  source.traverse((o) => {
    // The water sheet has its own system, and so has the grass where each season has its own.
    if (!(o instanceof Mesh) || o.name.startsWith('water') || (env.air && o.name === 'grass')) return;
    // Leave quantized normals untouched on the already world-space exports.
    const part = o.matrixWorld.equals(identity) ? o.geometry : o.geometry.clone().applyMatrix4(o.matrixWorld);
    if (part !== o.geometry) merged.push(part);
    take(o.material as MeshStandardMaterial, part);
  });
  // What never moves and is of the same stone and wood goes along with it.
  if (env.air)
    for (const { material, shape } of [...trunksOf(ctx.assets), ...rackOf(ctx.assets)]) {
      merged.push(shape);
      take(material, shape);
    }
  for (const [material, parts] of batches) {
    const geometry = parts.length === 1 ? parts[0] : mergeGeometries(parts);
    if (parts.length > 1) merged.push(geometry);
    const mesh = new Mesh(geometry, material);
    mesh.name = `diorama.${material.name}`;
    if (light && parts.length > 1 && geometry.index && geometry.index.count > 30_000) {
      const full = shadowCells(geometry, !!env.air);
      let batch=full;
      const index=cells.push(full)-1;
      let low:BufferGeometry|undefined, reduced:typeof full|undefined;
      levels.push(on=>{
        if(on && !low){
          low=clustered(geometry,600,16) ?? geometry;
          if(low!==geometry){merged.push(low);reduced=shadowCells(low, !!env.air);}
        }
        const next=on && reduced ? reduced : full;
        if(next===batch)return false;
        batch=cells[index]=next;
        mesh.geometry=on?low!:geometry;
        return true;
      });
      mesh.onBeforeShadow = (_renderer, _object, _camera, light) => { if (ctx.quality.level !== 'high' && !light.layers.isEnabled(LAYER_KEPT)) batch.shadow(); else batch.whole(); };
      mesh.onAfterShadow = ()=>batch.colour();
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.layers.enable(LAYER_REFLECT);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    group.add(mesh);
    env.kept?.hold(mesh);
  }
  // Where the shadow of the whole set is kept, there is nothing left for it to do.
  const cache = light && !env.kept ? cacheDiorama(ctx,group,light) : undefined;
  scene.add(group);
  ctx.selectReflection = view => { for (const batch of cells) batch.mirror(view); };

  return {
    name: 'diorama',
    update() {},
    beforeRender() {
      const far=env.distantLod && ctx.quality.level!=='high' && ctx.anchors.root.lengthSq()<64;
      for(const choose of levels)if(choose(far))cache?.reset();
      if (env.air) {
        const { camera } = ctx;
        camera.updateMatrixWorld();
        view.setFromProjectionMatrix(lens.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        for (const batch of cells) batch.look(view);
      }
      if (!light || ctx.quality.level === 'high' || env.kept?.covers) { cache?.reset(); return; }
      light.updateMatrixWorld();
      light.target.updateMatrixWorld();
      light.shadow.updateMatrices(light);
      cache?.update();
      for (const batch of cells) batch.update(light.shadow.getFrustum());
    },
    onContextRestored() { cache?.reset(); },
    dispose() {
      cache?.dispose();
      ctx.selectReflection = undefined;
      group.removeFromParent();
      for (const geometry of merged) geometry.dispose();
      for (const material of materials.values()) material.dispose();
    },
  };
}
