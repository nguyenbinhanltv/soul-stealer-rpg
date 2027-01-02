/** Trees around the rim. Trunks stay; crowns are torn off and grow again as a new season passes them. */
import { Color, DoubleSide, InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3, type BufferGeometry, type MeshDepthMaterial } from 'three';
import { clustered } from './distanceLod';
import { cullStands } from './stand';
import { BIOME_ORDER } from '../../game/config';
import type { BiomeId } from '../../game/types';
import { LAYER_REFLECT, type Anchor, type AssetLibrary, type RenderContext, type SceneSystem } from '../contracts';
import { farShadow, fewerLeaves, recedes, receding } from '../farShape';
import { flags } from '../../flags';
import { blooming } from '../blossoms';
import { crownOf } from '../plants';
import { fxOf, stylize, turnOf } from '../stylized';

const SEASONS: readonly BiomeId[] = BIOME_ORDER;
/** Metres the outermost leaves give way to the wind: switches of willow swing, bare twigs hardly stir. */
const SWAY: Record<BiomeId, number> = { spring: 0.16, summer: 0.42, autumn: 0.16, winter: 0.03 };
const UP = new Vector3(0, 1, 0);

/** Stable pseudo-random value per tree, so tints do not change between visits. */
const vary = (i: number, salt: number) => {
  const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const treesOf = (assets: AssetLibrary) => {
  const anchors = assets.anchors('diorama', 'anchor_tree_');
  return (['a', 'b'] as const).map((kind, k) => ({ kind, places: anchors.filter((_, i) => i % 2 === k) }));
};
const rotation = new Quaternion();
const scale = new Vector3();
const standing = (place: Anchor, out: Matrix4) => out.compose(place.position, rotation.setFromAxisAngle(UP, place.yaw), scale.setScalar(place.scale));
/** No two trees have quite the same colour. */
const shadeOf = (i: number, tint: number, out: Color) => {
  const shade = 1 - tint * vary(i, 1);
  return out.setRGB(shade, shade * (1 - tint * 0.5 * vary(i, 2)), shade * (1 - tint * 0.3 * vary(i, 3)));
};
const BARK = 0.15;

/** All trunks, each in its place, for whoever draws them along with other wood. */
export function trunksOf(assets: AssetLibrary): { material: MeshStandardMaterial; shape: BufferGeometry }[] {
  const matrix = new Matrix4();
  const tint = new Color();
  const colour = new Color();
  return treesOf(assets).flatMap(({ kind, places }) => {
    const [part] = assets.parts('trees', `trunk_${kind}`);
    return places.map((place, i) => {
      const shape = part.geometry.clone().applyMatrix4(standing(place, matrix));
      const colours = shape.getAttribute('color');
      shadeOf(i, BARK, tint);
      for (let k = 0; k < colours.count; k++) {
        colour.fromBufferAttribute(colours, k).multiply(tint);
        colours.setXYZ(k, colour.r, colour.g, colour.b);
      }
      return { material: part.material as MeshStandardMaterial, shape };
    });
  });
}

export function createFoliage(ctx: RenderContext): SceneSystem {
  const { env, scene, assets } = ctx;
  const variants = treesOf(assets);
  const meshes: InstancedMesh[] = [];
  const materials: MeshStandardMaterial[] = [];
  const crowns: Record<BiomeId, { meshes: InstancedMesh[]; material: MeshStandardMaterial }> = {} as never;

  const plant = (geometry: BufferGeometry, material: MeshStandardMaterial, places: Anchor[], name: string, tint: number) => {
    const mesh = new InstancedMesh(geometry, material, places.length);
    mesh.name = name;
    const matrix = new Matrix4();
    const color = new Color();
    places.forEach((place, i) => {
      mesh.setMatrixAt(i, standing(place, matrix));
      mesh.setColorAt(i, shadeOf(i, tint, color));
    });
    mesh.matrixAutoUpdate = false;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.layers.enable(LAYER_REFLECT);
    mesh.computeBoundingSphere();
    scene.add(mesh);
    env.kept?.hold(mesh);
    meshes.push(mesh);
    return mesh;
  };

  // With a wind of its own the scenery draws them together with the stage, see `trunksOf`.
  if (!env.air) {
    const bark = stylize((assets.parts('trees', 'trunk_a')[0].material as MeshStandardMaterial).clone(), env, { rim: 0.35, detail: 0.6, grain: 'wood', snow: true });
    materials.push(bark);
    for (const { kind, places } of variants) plant(assets.parts('trees', `trunk_${kind}`)[0].geometry, bark, places, `trunk_${kind}`, BARK);
  }
  /** Of crowns that get simpler far away: how much of its index each of them then needs, and what throws the shadow of it. */
  const simple = new Map<InstancedMesh, number>();
  const own: BufferGeometry[] = [];
  let shadow: MeshDepthMaterial | undefined;
  const crown = (material: MeshStandardMaterial, places: Anchor[], name: string, tint: number) => {
    const plain = assets.parts('trees', name)[0].geometry;
    if (!env.air) return plant(plain, material, places, name, tint);
    const leaves = crownOf(plain, name);
    const both = receding(leaves, fewerLeaves(leaves));
    own.push(both.shape);
    const mesh = plant(both.shape, material, places, name, tint);
    mesh.customDepthMaterial = shadow ??= farShadow();
    simple.set(mesh, both.simple);
    return mesh;
  };

  for (const season of SEASONS) {
    const template = assets.parts('trees', `foliage_${season}_a`)[0].material as MeshStandardMaterial;
    const material = stylize(template.clone(), env, { rim: 0.3, wind: SWAY[season], fx: true, turns: true, softNormals: true });
    material.side = DoubleSide;
    if (env.air) recedes(material);
    // All four seasons, so that they share a program. It changes only the crowns of spring.
    if (env.air && flags.blossoms) blooming(material);
    materials.push(material);
    crowns[season] = {
      material,
      meshes: variants.map(({ kind, places }) =>
        crown(material, places, `foliage_${season}_${kind}`, season === 'winter' ? 0.05 : 0.22),
      ),
    };
  }

  const levels=meshes.map(mesh=>({mesh,full:mesh.geometry,far:undefined as BufferGeometry|undefined}));
  const release = cullStands(scene, meshes, env.season && { simple, far: () => env.season!.uniforms.uFar.value.y });
  return {
    name: 'foliage',
    update() {
      const changing = env.turning;
      for (const season of SEASONS) {
        const comes = season === env.biome;
        const { material, meshes: trees } = crowns[season];
        turnOf(material).value = changing ? (comes ? 1 : -1) : 0;
        // The torn edge catches a little light, far from burning.
        fxOf(material).edge.value.copy(env.palette.rim).multiplyScalar(0.5);
        for (const mesh of trees) mesh.visible = comes || (changing && season === env.previous);
      }
    },
    beforeRender(){
      // They already have simpler shapes, and get them without a jump.
      if(env.air)return;
      const distant=env.distantLod && ctx.quality.level!=='high' && ctx.camera.position.distanceTo(ctx.anchors.root)>14;
      for(const level of levels){
        if(!level.mesh.visible)continue;
        if(distant && !level.far) level.far=clustered(level.full,100) ?? level.full;
        level.mesh.geometry=distant ? level.far! : level.full;
      }
    },
    dispose() {
      for(const level of levels) if(level.far!==level.full)level.far?.dispose();
      release();
      for (const mesh of meshes) {
        mesh.removeFromParent();
        mesh.dispose();
      }
      for (const material of materials) material.dispose();
      for (const shape of own) shape.dispose();
      shadow?.dispose();
    },
  };
}
