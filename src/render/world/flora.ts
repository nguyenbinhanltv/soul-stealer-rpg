/** Lotus and reeds. They green, wither and sink as a new season passes them. */
import { Color, DoubleSide, InstancedMesh, MathUtils, Matrix4, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import type { BiomeId } from '../../game/types';
import { LAYER_REFLECT, type Anchor, type RenderContext, type SceneSystem } from '../contracts';
import { stylize } from '../stylized';
import { createGarden } from './garden';

const UP = new Vector3(0, 1, 0);
/** How large each plant stands and how it is tinted in each season. */
const LOOK: Record<'pad' | 'flower' | 'bloom' | 'reed', Record<BiomeId, { size: number; tint: Color }>> = {
  pad: {
    spring: { size: 1, tint: new Color('#ffffff') },
    summer: { size: 1.22, tint: new Color('#c4e8a8') },
    autumn: { size: 0.92, tint: new Color('#d99a5a') },
    winter: { size: 0.6, tint: new Color('#7d8a90') },
  },
  flower: {
    spring: { size: 1, tint: new Color('#ffffff') },
    summer: { size: 1.55, tint: new Color(1.7, 1.35, 1.5) },
    autumn: { size: 0.8, tint: new Color('#ffb9a0') },
    winter: { size: 0, tint: new Color('#ffffff') },
  },
  // Flowers that only open in summer.
  bloom: {
    spring: { size: 0, tint: new Color('#ffffff') },
    summer: { size: 1.2, tint: new Color(1.9, 1.75, 1.8) },
    autumn: { size: 0, tint: new Color('#ffb9a0') },
    winter: { size: 0, tint: new Color('#ffffff') },
  },
  reed: {
    spring: { size: 1, tint: new Color('#ffffff') },
    summer: { size: 1.18, tint: new Color('#c4f08a') },
    autumn: { size: 1.05, tint: new Color('#e0a865') },
    winter: { size: 0.8, tint: new Color('#b9b6ad') },
  },
};

export function createFlora(ctx: RenderContext): SceneSystem {
  if (ctx.env.air) return createGarden(ctx);
  const { env, scene, assets } = ctx;
  const lotus = assets.anchors('diorama', 'anchor_lotus_');
  const kinds = [
    { kind: 'pad' as const, node: 'lotus_pad', places: lotus, wind: 0, lift: 0.012 },
    { kind: 'flower' as const, node: 'lotus_flower', places: lotus.filter((_, i) => i % 3 === 0), wind: 0, lift: 0.03 },
    { kind: 'bloom' as const, node: 'lotus_flower', places: lotus.filter((_, i) => i % 3 === 1), wind: 0, lift: 0.03 },
    { kind: 'reed' as const, node: 'reeds', places: assets.anchors('diorama', 'anchor_reed_'), wind: 0.22, lift: 0 },
  ].map(({ kind, node, places, wind, lift }) => {
    const part = assets.parts('props', node)[0];
    const material = stylize((part.material as MeshStandardMaterial).clone(), env, { rim: 0.35, wind, softNormals: kind === 'reed' });
    material.side = DoubleSide;
    const mesh = new InstancedMesh(part.geometry, material, places.length);
    mesh.name = kind === 'bloom' ? 'lotus_bloom' : node;
    mesh.castShadow = kind !== 'pad';
    mesh.receiveShadow = true;
    if (kind !== 'pad') mesh.layers.enable(LAYER_REFLECT);
    scene.add(mesh);
    return { kind, mesh, material, places, lift };
  });

  const matrix = new Matrix4();
  const rotation = new Quaternion();
  const position = new Vector3();
  const scale = new Vector3();
  const tint = new Color();
  const layout = (mesh: InstancedMesh, places: Anchor[], lift: number, kind: keyof typeof LOOK, time: number, floats: boolean) => {
    const from = LOOK[kind][env.previous];
    const to = LOOK[kind][env.biome];
    places.forEach((place, i) => {
      const come = MathUtils.smoothstep(env.passed(place.position.x, place.position.z), 0, 5);
      // They duck under the gust.
      const size = MathUtils.lerp(from.size, to.size, come) * (1 - 0.35 * env.gustAt(place.position.x, place.position.z));
      mesh.setColorAt(i, tint.lerpColors(from.tint, to.tint, come));
      const bob = floats ? Math.sin(time * 0.9 + i * 2.1) * 0.006 : 0;
      const turn = floats ? Math.sin(time * 0.23 + i * 1.7) * 0.12 : 0;
      position.copy(place.position);
      if (floats) position.y = env.uniforms.uWaterLevel.value + lift + bob;
      rotation.setFromAxisAngle(UP, place.yaw + turn);
      matrix.compose(position, rotation, scale.setScalar(Math.max(1e-4, place.scale * size)));
      mesh.setMatrixAt(i, matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
  };
  for (const { kind, mesh, places, lift } of kinds) {
    layout(mesh, places, lift, kind, 0, false);
    mesh.computeBoundingSphere();
  }

  let settled = false;
  return {
    name: 'flora',
    update(frame) {
      const changing = env.turning;
      for (const { kind, mesh, places, lift } of kinds) {
        mesh.visible = LOOK[kind][env.biome].size > 0 || (changing && LOOK[kind][env.previous].size > 0);
        // Reeds stand still unless something changes, or has just finished changing.
        const still = kind === 'reed' && !changing && settled && frame.time >= 1;
        if (mesh.visible && !still) layout(mesh, places, lift, kind, frame.time, kind !== 'reed');
      }
      settled = !changing;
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
