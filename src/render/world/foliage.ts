/** Trees around the rim. Trunks stay; crowns dissolve from one season into the next. */
import { Color, DoubleSide, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3, type BufferGeometry } from 'three';
import type { BiomeId } from '../../game/types';
import { LAYER_REFLECT, type Anchor, type RenderContext, type SceneSystem } from '../contracts';
import { fxOf, stylize } from '../stylized';

const SEASONS: readonly BiomeId[] = ['spring', 'autumn', 'winter'];
const UP = new Vector3(0, 1, 0);

/** Stable pseudo-random value per tree, so tints do not change between visits. */
const vary = (i: number, salt: number) => {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

export function createFoliage(ctx: RenderContext): SceneSystem {
  const { env, scene, assets } = ctx;
  const anchors = assets.anchors('diorama', 'anchor_tree_');
  const variants = (['a', 'b'] as const).map((kind, k) => ({ kind, places: anchors.filter((_, i) => i % 2 === k) }));
  const meshes: InstancedMesh[] = [];
  const materials: MeshStandardMaterial[] = [];
  const crowns: Record<BiomeId, { meshes: InstancedMesh[]; material: MeshStandardMaterial }> = {} as never;

  const plant = (geometry: BufferGeometry, material: MeshStandardMaterial, places: Anchor[], name: string, tint: number) => {
    const mesh = new InstancedMesh(geometry, material, places.length);
    mesh.name = name;
    const matrix = new Matrix4();
    const rotation = new Quaternion();
    const scale = new Vector3();
    const color = new Color();
    places.forEach((place, i) => {
      rotation.setFromAxisAngle(UP, place.yaw);
      matrix.compose(place.position, rotation, scale.setScalar(place.scale));
      mesh.setMatrixAt(i, matrix);
      const shade = 1 - tint * vary(i, 1);
      mesh.setColorAt(i, color.setRGB(shade, shade * (1 - tint * 0.5 * vary(i, 2)), shade * (1 - tint * 0.3 * vary(i, 3))));
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.layers.enable(LAYER_REFLECT);
    mesh.computeBoundingSphere();
    scene.add(mesh);
    meshes.push(mesh);
    return mesh;
  };

  const bark = stylize((assets.parts('trees', 'trunk_a')[0].material as MeshStandardMaterial).clone(), env, { rim: 0.35, detail: 0.6, snow: true });
  materials.push(bark);
  for (const { kind, places } of variants) plant(assets.parts('trees', `trunk_${kind}`)[0].geometry, bark, places, `trunk_${kind}`, 0.15);

  for (const season of SEASONS) {
    const template = assets.parts('trees', `foliage_${season}_a`)[0].material as MeshStandardMaterial;
    const material = stylize(template.clone(), env, { rim: 0.3, wind: season === 'winter' ? 0.03 : 0.16, fx: true, softNormals: true });
    material.side = DoubleSide;
    // Leaves fall away without a burning edge.
    fxOf(material).edge.value.setRGB(0, 0, 0);
    materials.push(material);
    crowns[season] = {
      material,
      meshes: variants.map(({ kind, places }) =>
        plant(assets.parts('trees', `foliage_${season}_${kind}`)[0].geometry, material, places, `foliage_${season}_${kind}`, season === 'winter' ? 0.05 : 0.22),
      ),
    };
  }

  return {
    name: 'foliage',
    update() {
      const t = env.blend;
      for (const season of SEASONS) {
        // The old crown is gone by halfway, then the new one grows in.
        let shown = 0;
        if (season === env.biome) shown = env.previous === env.biome ? 1 : Math.max(0, t * 2 - 1);
        else if (season === env.previous) shown = Math.max(0, 1 - t * 2);
        const crown = crowns[season];
        fxOf(crown.material).dissolve.value = 1 - shown;
        for (const mesh of crown.meshes) mesh.visible = shown > 0;
      }
    },
    dispose() {
      for (const mesh of meshes) {
        mesh.removeFromParent();
        mesh.dispose();
      }
      for (const material of materials) material.dispose();
    },
  };
}
