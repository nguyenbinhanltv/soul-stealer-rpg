/** A character from the library as the scene needs it: one mesh, one skeleton, its own effect controls, shadow and mirror image. */
import { Color, Matrix4, SkinnedMesh, Sphere, Vector2, type BufferGeometry, type Group, type IUniform, type MeshStandardMaterial, type Object3D, type Skeleton } from 'three';
import { LAYER_REFLECT, type AssetLibrary, type AssetName, type RenderContext } from '../contracts';
import { fxOf, type FxUniforms } from '../stylized';
import { riseWhenBurning } from './rise';
import { weld, weldedMaterial, type Look, type Part, type Rims, type Weld } from './weld';

/** Room around the body at rest for what it does with its limbs. */
const REACH = 1.6;

/** Cloth that the game moves by itself lies flat in the file, and what somebody throws stands beside him: neither is part of the body. */
const isLoose = (o: Object3D) => o.userData.cloth === true || o.userData.loose === true;

function partsOf(model: Object3D): Part[] {
  const parts: Part[] = [];
  const visit = (o: Object3D) => {
    if (isLoose(o)) return;
    if ('isMesh' in o) parts.push(o as Part);
    o.children.forEach(visit);
  };
  visit(model);
  return parts;
}

function skeletonOf(parts: readonly Part[], asset: AssetName): Skeleton {
  const skinned = parts.find((part): part is Part & SkinnedMesh => part instanceof SkinnedMesh);
  if (!skinned) throw new Error(`${asset}.glb has no skinned mesh`);
  return skinned.skeleton;
}

/** What all copies of a character share. */
export class Shape {
  readonly geometry: BufferGeometry;
  readonly starts: Weld['starts'];
  readonly look: Look;
  /** Height of the feet and of the body above them, for the dissolve that climbs from one to the other. */
  readonly span: IUniform<Vector2>;

  constructor(
    private readonly assets: AssetLibrary,
    private readonly asset: AssetName,
    rims: Rims,
  ) {
    const parts = partsOf(assets.instantiate(asset));
    const { geometry, starts, ...look } = weld(parts, rims, skeletonOf(parts, asset));
    geometry.computeBoundingSphere();
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    this.geometry = geometry;
    this.starts = starts;
    this.look = look;
    this.span = { value: new Vector2(min.y, max.y - min.y) };
  }

  /** A copy of the bones and sockets without anything on them. */
  bones(): { model: Group; skeleton: Skeleton } {
    const model = this.assets.instantiate(this.asset);
    const parts = partsOf(model);
    const skeleton = skeletonOf(parts, this.asset);
    for (const part of parts) part.removeFromParent();
    const loose: Object3D[] = [];
    model.traverse((o) => isLoose(o) && loose.push(o));
    for (const o of loose) o.removeFromParent();
    return { model, skeleton };
  }

  dispose(): void {
    this.geometry.dispose();
  }
}

export class Body {
  readonly model: Group;
  readonly mesh: SkinnedMesh<BufferGeometry, MeshStandardMaterial>;
  readonly fx: FxUniforms;

  /** `finish` may add to the material, which belongs to this body alone. */
  constructor({ env }: Pick<RenderContext, 'env'>, shape: Shape, finish: (material: MeshStandardMaterial) => MeshStandardMaterial = (material) => material) {
    const { model, skeleton } = shape.bones();
    const material = finish(riseWhenBurning(weldedMaterial(env, shape.look), shape.span));
    this.model = model;
    this.fx = fxOf(material);
    this.mesh = new SkinnedMesh(shape.geometry, material);
    this.mesh.bind(skeleton, new Matrix4());
    // Set by hand: three would otherwise skin every vertex on the CPU to find it, and only for the first pose.
    const { center, radius } = shape.geometry.boundingSphere!;
    this.mesh.boundingSphere = new Sphere(center.clone(), radius * REACH);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.layers.enable(LAYER_REFLECT);
    model.add(this.mesh);
  }

  /** A bone or socket by name. */
  part(name: string): Object3D {
    const found = this.model.getObjectByName(name);
    if (!found) throw new Error(`The model has nothing called "${name}"`);
    return found;
  }

  /** Lights the parts that glow. */
  setGlow(color: Color, strength: number): void {
    this.mesh.material.emissive.copy(color);
    this.mesh.material.emissiveIntensity = strength;
  }

  /** Lights the silhouette; above 1 it blooms. */
  setAura(color: Color, strength: number): void {
    this.fx.aura.value.copy(color).multiplyScalar(strength);
  }

  dispose(): void {
    this.model.removeFromParent();
    this.mesh.skeleton.dispose();
    this.mesh.material.dispose();
  }
}
