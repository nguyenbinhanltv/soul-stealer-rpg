/** What the ronin's figure wears that no clip can move: the scarf, and all that it may not pass through. */
import { Vector3, type Color } from 'three';
import type { AssetLibrary, RenderContext } from '../contracts';
import type { FxUniforms } from '../stylized';
import type { Body } from './body';
import type { Capsule, Roof } from './cloth';
import { Scarf } from './scarf';

export const HAT = 'ronin_hat';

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

  constructor({ assets, env }: RenderContext, body: Body, tone: Color) {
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
    this.scarf = new Scarf(env, [body.part('socket_scarf_L'), body.part('socket_scarf_R')], { body: [trunk, shoulders, skirts], hat: this.roof }, tone);
    this.fx = this.scarf.fx;
  }

  /** Call once the matrices of the body are final for this frame. `show` spreads the scarf out, see Scarf.update(). */
  update(dt: number, facing: number, show: number): void {
    const { brim, feet, foot, hat, roof, skirts } = this;
    for (const { to, bone } of this.joints) to.setFromMatrixPosition(bone.matrixWorld);
    skirts.b.setFromMatrixPosition(feet[0].matrixWorld).lerp(foot.setFromMatrixPosition(feet[1].matrixWorld), 0.5);
    roof.center.copy(brim.center).applyMatrix4(hat.matrixWorld);
    roof.up.copy(brim.up).transformDirection(hat.matrixWorld);
    this.scarf.update(dt, this.ahead.set(Math.sin(facing), 0, Math.cos(facing)), show);
  }

  dispose(): void {
    this.scarf.dispose();
  }
}
