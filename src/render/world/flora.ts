/** Lotus and reeds. They green, wither and sink with the seasons. */
import { Color, DoubleSide, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import type { BiomeId } from '../../game/types';
import { LAYER_REFLECT, type Anchor, type RenderContext, type SceneSystem } from '../contracts';
import { WATER_LEVEL } from '../environment';
import { stylize } from '../stylized';

const UP = new Vector3(0, 1, 0);
/** How large each plant stands and how it is tinted in each season. */
const LOOK: Record<'pad' | 'flower' | 'reed', Record<BiomeId, { size: number; tint: Color }>> = {
  pad: {
    spring: { size: 1, tint: new Color('#ffffff') },
    autumn: { size: 0.92, tint: new Color('#d99a5a') },
    winter: { size: 0.6, tint: new Color('#7d8a90') },
  },
  flower: {
    spring: { size: 1, tint: new Color('#ffffff') },
    autumn: { size: 0.8, tint: new Color('#ffb9a0') },
    winter: { size: 0, tint: new Color('#ffffff') },
  },
  reed: {
    spring: { size: 1, tint: new Color('#ffffff') },
    autumn: { size: 1.05, tint: new Color('#e0a865') },
    winter: { size: 0.8, tint: new Color('#b9b6ad') },
  },
};

export function createFlora(ctx: RenderContext): SceneSystem {
  const { env, scene, assets } = ctx;
  const lotus = assets.anchors('diorama', 'anchor_lotus_');
  const kinds = [
    { kind: 'pad' as const, node: 'lotus_pad', places: lotus, wind: 0, lift: 0.012 },
    { kind: 'flower' as const, node: 'lotus_flower', places: lotus.filter((_, i) => i % 3 === 0), wind: 0, lift: 0.03 },
    { kind: 'reed' as const, node: 'reeds', places: assets.anchors('diorama', 'anchor_reed_'), wind: 0.22, lift: 0 },
  ].map(({ kind, node, places, wind, lift }) => {
    const part = assets.parts('props', node)[0];
    const material = stylize((part.material as MeshStandardMaterial).clone(), env, { rim: 0.35, wind, softNormals: kind === 'reed' });
    material.side = DoubleSide;
    const base = material.color.clone();
    const mesh = new InstancedMesh(part.geometry, material, places.length);
    mesh.name = node;
    mesh.castShadow = kind !== 'pad';
    mesh.receiveShadow = true;
    if (kind !== 'pad') mesh.layers.enable(LAYER_REFLECT);
    scene.add(mesh);
    return { kind, mesh, material, base, places, lift };
  });

  const matrix = new Matrix4();
  const rotation = new Quaternion();
  const position = new Vector3();
  const scale = new Vector3();
  const layout = (mesh: InstancedMesh, places: Anchor[], lift: number, size: number, time: number, floats: boolean) => {
    places.forEach((place, i) => {
      const bob = floats ? Math.sin(time * 0.9 + i * 2.1) * 0.006 : 0;
      const turn = floats ? Math.sin(time * 0.23 + i * 1.7) * 0.12 : 0;
      position.copy(place.position);
      if (floats) position.y = WATER_LEVEL + lift + bob;
      rotation.setFromAxisAngle(UP, place.yaw + turn);
      matrix.compose(position, rotation, scale.setScalar(Math.max(1e-4, place.scale * size)));
      mesh.setMatrixAt(i, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  for (const { mesh, places, lift } of kinds) {
    layout(mesh, places, lift, 1, 0, false);
    mesh.computeBoundingSphere();
  }

  return {
    name: 'flora',
    update(frame) {
      const t = env.blend * env.blend * (3 - 2 * env.blend);
      for (const { kind, mesh, material, base, places, lift } of kinds) {
        const from = LOOK[kind][env.previous];
        const to = LOOK[kind][env.biome];
        const size = from.size + (to.size - from.size) * t;
        material.color.lerpColors(from.tint, to.tint, t).multiply(base);
        mesh.visible = size > 0.01;
        if (mesh.visible && (kind !== 'reed' || env.blend < 1 || frame.time < 1)) layout(mesh, places, lift, size, frame.time, kind !== 'reed');
      }
    },
    dispose() {
      for (const { mesh, material } of kinds) {
        mesh.removeFromParent();
        mesh.dispose();
        material.dispose();
      }
    },
  };
}
