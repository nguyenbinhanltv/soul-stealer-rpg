/** The static stage: dais, slabs, banks, gate, bridge and tower, exactly as modelled. */
import { Group, Mesh, MeshStandardMaterial } from 'three';
import { LAYER_REFLECT, type RenderContext, type SceneSystem } from '../contracts';
import { stylize } from '../stylized';

const SURFACES: Record<string, { rim: number; detail: number }> = {
  M_Stone: { rim: 0.3, detail: 0.75 },
  M_Wood: { rim: 0.35, detail: 0.5 },
  M_Leaf: { rim: 0.4, detail: 0 },
};

export function createDiorama(ctx: RenderContext): SceneSystem {
  const { env, scene } = ctx;
  const group = new Group();
  group.name = 'diorama';
  const materials = new Map<string, MeshStandardMaterial>();
  const source = ctx.assets.instantiate('diorama');
  source.updateMatrixWorld(true);
  source.traverse((o) => {
    // The water sheet has its own system.
    if (!(o instanceof Mesh) || o.name.startsWith('water')) return;
    const template = o.material as MeshStandardMaterial;
    let material = materials.get(template.name);
    if (!material) {
      const { rim, detail } = SURFACES[template.name] ?? { rim: 0.3, detail: 0.4 };
      material = stylize(template.clone(), env, { rim, detail, snow: true, wet: true });
      materials.set(template.name, material);
    }
    const mesh = new Mesh(o.geometry, material);
    mesh.name = o.name;
    mesh.applyMatrix4(o.matrixWorld);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.layers.enable(LAYER_REFLECT);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    group.add(mesh);
  });
  scene.add(group);

  return {
    name: 'diorama',
    update() {},
    dispose() {
      group.removeFromParent();
      for (const material of materials.values()) material.dispose();
    },
  };
}
