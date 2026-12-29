/** The static stage: dais, slabs, banks, gate, bridge and tower, exactly as modelled. */
import { clustered } from './distanceLod';
import { cacheDiorama } from './shadowCache';
import { shadowCells } from './cells';
import { DirectionalLight, Group, Matrix4, Mesh, MeshStandardMaterial, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LAYER_REFLECT, type RenderContext, type SceneSystem } from '../contracts';
import type { Grain } from '../grain';
import { stylize } from '../stylized';

const GRAIN: Record<string, Grain> = { M_Stone: 'stone', M_Wood: 'wood' };
/** What a part of a model is made of, by the name of its material. Bronze and leaves have no grain. */
export const grainOf = (template: { name: string }): Grain | undefined => GRAIN[template.name];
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
  const source = ctx.assets.instantiate('diorama');
  source.updateMatrixWorld(true);
  source.traverse((o) => {
    // The water sheet has its own system.
    if (!(o instanceof Mesh) || o.name.startsWith('water')) return;
    const template = o.material as MeshStandardMaterial;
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
    // Leave quantized normals untouched on the already world-space exports.
    const part = o.matrixWorld.equals(identity) ? o.geometry : o.geometry.clone().applyMatrix4(o.matrixWorld);
    if (part !== o.geometry) merged.push(part);
    parts.push(part);
  });
  for (const [material, parts] of batches) {
    const geometry = parts.length === 1 ? parts[0] : mergeGeometries(parts);
    if (parts.length > 1) merged.push(geometry);
    const mesh = new Mesh(geometry, material);
    mesh.name = `diorama.${material.name}`;
    if (light && parts.length > 1 && geometry.index && geometry.index.count > 30_000) {
      const full = shadowCells(geometry);
      let batch=full;
      const index=cells.push(full)-1;
      let low:BufferGeometry|undefined, reduced:typeof full|undefined;
      levels.push(on=>{
        if(on && !low){
          low=clustered(geometry,600,16) ?? geometry;
          if(low!==geometry){merged.push(low);reduced=shadowCells(low);}
        }
        const next=on && reduced ? reduced : full;
        if(next===batch)return false;
        batch=cells[index]=next;
        mesh.geometry=on?low!:geometry;
        return true;
      });
      mesh.onBeforeShadow = () => { if (ctx.quality.level !== 'high') batch.shadow(); };
      mesh.onAfterShadow = ()=>batch.colour();
    }
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.layers.enable(LAYER_REFLECT);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    group.add(mesh);
  }
  const cache = light && cacheDiorama(ctx,group,light);
  scene.add(group);
  ctx.selectReflection = view => { for (const batch of cells) batch.mirror(view); };

  return {
    name: 'diorama',
    update() {},
    beforeRender() {
      const far=env.distantLod && ctx.quality.level!=='high' && ctx.anchors.root.lengthSq()<64;
      for(const choose of levels)if(choose(far))cache?.reset();
      if (!light || ctx.quality.level === 'high') { cache?.reset(); return; }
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
