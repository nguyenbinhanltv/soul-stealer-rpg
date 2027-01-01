/**
 * The sky over the waters of the open world. Nobody ever looks up at it there, so only the mirror of the water does: the gradient of the
 * season, its clouds and the ridges around it instead of one flat colour, and the water draws the moon by itself as the pond of the Tower does.
 */
import { MathUtils, Vector3, type ShaderMaterial } from 'three';
import type { SimState } from '../../game/types';
import type { Point } from '../../world/shore';
import { LAYER_REFLECT, type FrameInfo, type RenderContext } from '../contracts';
import { shineOn } from '../world/moonpath';
import { createSky } from '../world/sky';
import type { PondContext } from '../world/water';

/**
 * In radians: how far the moon hangs to the left of north, how far its image lies above the middle of the picture, and how low and how high
 * it may stand. The camera looks down more or less steeply, close by at the dock and from high above in a fight, and nobody sees but the
 * image: it keeps its place in the picture as a painter would have it, on the open water left of the stepping stones.
 */
const HANGS = { aside: 0.125, above: 0.235, low: 0.3, high: 0.82 };
/** Out here there is neither a title nor an ordeal. */
const CALM = { phase: 'playing', ordeal: null } as unknown as Readonly<SimState>;

/** Where the moon hangs for a camera that looks this way. */
export function moonFor(looks: Vector3, out: Vector3) {
  const height = MathUtils.clamp(Math.asin(MathUtils.clamp(-looks.y, -1, 1)) - HANGS.above, HANGS.low, HANGS.high);
  return out.set(-Math.sin(HANGS.aside) * Math.cos(height), Math.sin(height), -Math.cos(HANGS.aside) * Math.cos(height));
}

export function mirroredSky({ env, scene, camera }: PondContext) {
  const root = { x: 0, z: 0 },
    frame = { dt: 10, simDt: 0 } as FrameInfo,
    sky = createSky({ env, scene, anchors: { root } } as unknown as RenderContext);
  // For nobody but the camera of the mirror.
  sky.dome.layers.set(LAYER_REFLECT);
  const looks = new Vector3(),
    { uDiscDir, uDiscShape } = (sky.dome.material as ShaderMaterial).uniforms;
  const hang = () => {
    sky.update(frame, CALM);
    shineOn(env.uniforms, env.palette, moonFor(camera.getWorldDirection(looks), uDiscDir.value), uDiscShape.value, env.palette.clouds);
  };
  // As large as it is in play at once, and not on the way there from that of the title.
  hang();
  return {
    dome: sky.dome,
    /** Goes along with whoever walks below it. */
    over(p: Point, dt: number) {
      root.x = p.x;
      root.z = p.z;
      frame.dt = dt;
      hang();
    },
    dispose() {
      sky.dispose?.();
      // Another scene may share these, and has to say anew where its moon stands.
      env.uniforms.uDiscLight.value.set(0, 0, 0, 0);
    },
  };
}
