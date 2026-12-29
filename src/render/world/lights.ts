/** Key light with a shadow map that follows the ronin, sky fill, and fog. */
import { DirectionalLight, FogExp2, HemisphereLight, Object3D, Vector3 } from 'three';
import { LAYER_REFLECT, type RenderContext, type SceneSystem } from '../contracts';
import { Haze } from '../haze';
import { shadowTarget } from '../targets';

const REACH = 15;
const DISTANCE = 34;
/** How much brighter lightning makes the key light and the sky fill. */
const GLARE = { key: 1.1, fill: 1.5 };
/** What the clouds of an ordeal take from both, and from the haze. */
const CLOUDED = { key: 0.62, fill: 0.34, haze: 0.45 };
/** The haze is mixed for a camera this far away. One that must stand further back looks through thinner haze. */
export const HAZE_DISTANCE = 19;

export function createLights(ctx: RenderContext): SceneSystem {
  const { scene, env, anchors } = ctx;
  const key = new DirectionalLight(env.palette.key, env.palette.keyIntensity);
  key.castShadow = true;
  /** The mirror is drawn first and reads the map, so the card has to have it by then, though there is nothing in it yet. */
  const mapped = (size: number) => {
    key.shadow.mapSize.setScalar(size);
    const map = shadowTarget(size);
    ctx.renderer.initRenderTarget(map);
    key.shadow.map = map;
  };
  mapped(ctx.quality.shadowSize);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.035;
  key.shadow.radius = 2.2;
  Object.assign(key.shadow.camera, { left: -REACH, right: REACH, top: REACH, bottom: -REACH, near: 4, far: 62 });
  key.shadow.camera.updateProjectionMatrix();
  const target = new Object3D();
  key.target = target;
  const fill = new HemisphereLight(env.palette.hemiSky, env.palette.hemiGround, env.palette.hemiIntensity);
  key.layers.enable(LAYER_REFLECT);
  fill.layers.enable(LAYER_REFLECT);
  const fog = env.season ? new Haze() : new FogExp2(env.palette.fog, env.palette.fogDensity);
  scene.fog = fog;
  scene.add(key, target, fill);

  const right = new Vector3();
  const up = new Vector3();
  const focus = new Vector3();

  return {
    name: 'lights',
    update() {
      const { palette } = env;
      const glare = env.uniforms.uGlare.value;
      const heaven = env.uniforms.uHeaven.value;
      key.color.copy(palette.key);
      key.intensity = palette.keyIntensity * (1 - CLOUDED.key * heaven + GLARE.key * glare);
      fill.color.copy(palette.hemiSky);
      fill.groundColor.copy(palette.hemiGround);
      fill.intensity = palette.hemiIntensity * (1 - CLOUDED.fill * heaven + GLARE.fill * glare);
      if (env.season) {
        env.season.power = 1 - CLOUDED.fill * heaven + GLARE.fill * glare;
        env.season.uniforms.uFine.value = ctx.quality.level === 'low' ? 0 : 1;
      }
      fog.color.copy(palette.fog).multiplyScalar(1 - CLOUDED.haze * heaven);
      fog.density = palette.fogDensity * Math.min(1, HAZE_DISTANCE / ctx.camera.position.distanceTo(anchors.root));
      if (fog instanceof Haze) fog.mist = env.season!.mist;

      // Move the shadow frustum in whole texels, so edges do not crawl as it follows.
      const direction = palette.keyDirection;
      right.set(0, 1, 0).cross(direction).normalize();
      up.copy(direction).cross(right);
      const texel = (REACH * 2) / key.shadow.mapSize.x;
      const snap = (v: number) => Math.round(v / texel) * texel;
      const { x, z } = anchors.root;
      focus.set(0, 0, 0);
      focus.addScaledVector(right, snap(right.x * x + right.z * z));
      focus.addScaledVector(up, snap(up.x * x + up.z * z));
      focus.addScaledVector(direction, direction.x * x + direction.z * z);
      target.position.copy(focus);
      key.position.copy(focus).addScaledVector(direction, DISTANCE);
    },
    setQuality(quality) {
      if (key.shadow.mapSize.x === quality.shadowSize) return;
      key.shadow.map?.dispose();
      mapped(quality.shadowSize);
    },
    dispose() {
      scene.remove(key, target, fill);
      scene.fog = null;
      key.dispose();
      fill.dispose();
    },
  };
}
