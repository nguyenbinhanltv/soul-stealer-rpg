/** What a figure wears that no clip can move: whatever sways on it, thin gauze over the robe, and the ronin's scarf with all that it may not pass through. */
import { Matrix4, SkinnedMesh, Vector3, type BufferGeometry, type Color, type Material } from 'three';
import type { AssetLibrary, RenderContext } from '../contracts';
import { callingIn, rigOf, type Figure } from '../figures';
import type { FxUniforms } from '../stylized';
import type { Body } from './body';
import type { Capsule, Roof } from './cloth';
import { limelit } from './limelight';
import { Scarf } from './scarf';
import { RONIN_ORDER } from './shade';
import { Sway } from './sway';
import { weld, weldedMaterial, type Part, type Rims } from './weld';

export const HAT = 'ronin_hat';
/** The two ends of the scarf, cut to shape and laid out flat. */
const ENDS = ['ronin_scarf_L', 'ronin_scarf_R'] as const;

/** The rim of the hat, in the space of the socket that carries it. */
function brimOf(assets: AssetLibrary): Roof {
  const node = assets.node('ronin', HAT);
  node.updateMatrix();
  let radius = 0;
  let height = Infinity;
  for (const { geometry } of assets.parts('ronin', HAT)) {
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    radius = Math.max(radius, max.x);
    height = Math.min(height, min.y);
  }
  return { center: new Vector3(0, height, 0).applyMatrix4(node.matrix), up: new Vector3(0, 1, 0).transformDirection(node.matrix), radius };
}

export class Outfit {
  private readonly sway: Sway;
  constructor(body: Body) {
    this.sway = new Sway(body);
  }

  /** Call once the matrices of the body are final for this frame. */
  update(dt: number, _facing: number, _show: number): void {
    this.sway.update(dt);
  }

  /** Lets everything he wears fall into place anew in the next update. */
  hang(): void {
    this.sway.hang();
  }

  dispose(): void {}
}

/** The ronin's, whose scarf is cloth and not a chain of bones. */
export class ScarfOutfit extends Outfit {
  readonly scarf: Scarf;
  readonly fx: FxUniforms;
  // The trunk, a bar across the shoulders, and the skirts of the hakama.
  private readonly trunk: Capsule = { a: new Vector3(), b: new Vector3(), radius: 0.19 };
  private readonly shoulders: Capsule = { a: new Vector3(), b: new Vector3(), radius: 0.1 };
  private readonly skirts: Capsule = { a: new Vector3(), b: new Vector3(), radius: 0.25 };
  private readonly joints;
  private readonly feet;
  private readonly hat;
  private readonly brim: Roof;
  private readonly roof: Roof;
  private readonly foot = new Vector3();
  private readonly ahead = new Vector3();

  constructor({ assets, env }: Pick<RenderContext, 'assets' | 'env'>, body: Body, tone: Color) {
    super(body);
    const { trunk, shoulders, skirts } = this;
    this.joints = [
      { to: trunk.a, bone: body.part('hips') },
      { to: trunk.b, bone: body.part('chest') },
      { to: shoulders.a, bone: body.part('upper_arm_L') },
      { to: shoulders.b, bone: body.part('upper_arm_R') },
      { to: skirts.a, bone: body.part('hips') },
    ];
    this.feet = [body.part('foot_L'), body.part('foot_R')];
    this.hat = body.part('socket_hat');
    this.brim = brimOf(assets);
    this.roof = { center: new Vector3(), up: new Vector3(), radius: this.brim.radius };
    const ends = ENDS.map((name) => assets.node('ronin', name) as Part);
    this.scarf = new Scarf(env, ends, [body.part('socket_scarf_L'), body.part('socket_scarf_R')], { body: [trunk, shoulders, skirts], hat: this.roof }, tone);
    this.fx = this.scarf.fx;
  }

  /** `show` spreads the scarf out, see Scarf.update(). */
  override update(dt: number, facing: number, show: number): void {
    const { brim, feet, foot, hat, roof, skirts } = this;
    super.update(dt, facing, show);
    for (const { to, bone } of this.joints) to.setFromMatrixPosition(bone.matrixWorld);
    skirts.b.setFromMatrixPosition(feet[0].matrixWorld).lerp(foot.setFromMatrixPosition(feet[1].matrixWorld), 0.5);
    roof.center.copy(brim.center).applyMatrix4(hat.matrixWorld);
    roof.up.copy(brim.up).transformDirection(hat.matrixWorld);
    this.scarf.update(dt, this.ahead.set(Math.sin(facing), 0, Math.cos(facing)), show);
  }

  override hang(): void {
    this.scarf.hang();
    super.hang();
  }

  override dispose(): void {
    this.scarf.dispose();
  }
}

export const outfitOf = (ctx: Pick<RenderContext, 'assets' | 'env'>, body: Body, figure: Figure, tone: Color): Outfit | ScarfOutfit =>
  figure === 'ronin' ? new ScarfOutfit(ctx, body, tone) : new Outfit(body);
export const scarfOf = (outfit: Outfit): ScarfOutfit | undefined => (outfit instanceof ScarfOutfit ? outfit : undefined);

export interface Gauze {
  geometry: BufferGeometry;
  material: Material;
}
/** What somebody has over the robe that light comes through. Nothing for whoever has none. */
export function gauzeOf({ assets, env }: Pick<RenderContext, 'assets' | 'env'>, figure: Figure, rims: Rims): Gauze | null {
  if (callingIn(figure) !== 'sword' || figure === 'ronin') return null;
  const parts = assets.parts(figure, `${rigOf(figure)}_veil`) as Part[];
  const { geometry, starts: _, ...look } = weld(parts, rims, (parts[0] as unknown as SkinnedMesh).skeleton);
  const material = limelit(weldedMaterial(env, look));
  Object.assign(material, { transparent: true, depthWrite: false });
  return { geometry, material };
}
/** Hangs it on the bones of a body, over the body itself, which has to be there already. */
export function veil({ mesh, model }: Body, { geometry, material }: Gauze): SkinnedMesh {
  const cloth = new SkinnedMesh(geometry, material);
  cloth.bind(mesh.skeleton, new Matrix4());
  cloth.boundingSphere = mesh.boundingSphere;
  cloth.receiveShadow = true;
  cloth.renderOrder = RONIN_ORDER + 1;
  model.add(cloth);
  return cloth;
}
