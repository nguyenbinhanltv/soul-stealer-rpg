/** Stone lanterns with living flames, their halos, and the light they throw on the scene. */
import {
  AdditiveBlending,
  Color,
  InstancedBufferAttribute,
  InstancedMesh,
  MathUtils,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector2,
  Vector3,
  type BufferGeometry,
} from 'three';
import type { SimState } from '../../game/types';
import { LAYER_REFLECT, type AssetLibrary, type FrameInfo, type RenderContext, type SceneSystem } from '../contracts';
import { LANTERN_LIGHTS } from '../environment';
import { flags } from '../../flags';
import { addAfter, extendShader } from '../actors/patch';
import { coarser, drawPlainly, farShadow, recedes, receding } from '../farShape';
import { SOUL_COLOR } from '../palette';
import { stylize } from '../stylized';

const UP = new Vector3(0, 1, 0);
/** What an eclipse leaves of an ordinary flame, and how much stronger the one that burns for the ronin is. */
const GUTTERING = 0.1;
const SOUL_FLAME = { power: 1.5, reach: 9 };
/** Metres within which the corners of its stone become one where little of it is seen. Around the flame they stay, or its window would lose the bars. */
const COARSE = { stone: 0.08, window: 0.06 };
export function plainerLantern(assets: AssetLibrary, stone: BufferGeometry) {
  const flame = assets.parts('props', 'lantern_light')[0].geometry;
  flame.computeBoundingBox();
  return receding(stone, coarser(stone, COARSE.stone, flame.boundingBox!.clone().expandByScalar(COARSE.window)));
}
/** Metres a flame's light carries. */
export const REACH = 6.5;
/** Mostly steady, with an occasional gutter, each flame on its own clock. */
export const flicker = (t: number) =>
  0.9 + 0.07 * Math.sin(t * 2.3) + 0.05 * Math.sin(t * 5.9 + 1.3) - 0.22 * Math.max(0, Math.sin(t * 0.31) * Math.sin(t * 1.13) - 0.72);

/** The roof of a lantern is ink, and so is a little of its post, so that the window is what shines. `from`: metres up where the roof begins. `roof`, `post`: what is left of
 * the colour of the stone. `wide`, `power`, `drop`: how wide the glow still is, how strong, and metres that it hangs below the flame, round the window and not over the roof. */
const CAPS = { from: 1.33, roof: 0.16, post: 0.5, wide: 0.74, power: 0.6, drop: 0.16 };
const HALO_VERTEX = /* glsl */ `
attribute vec4 aHalo;
attribute float aSoul;
uniform vec2 uCap; // how wide, and how far down
varying vec2 vUv;
varying float vPower;
varying float vSoul;
void main() {
  vUv = uv;
  vSoul = aSoul;
  vPower = aHalo.w;
  vec4 center = viewMatrix * vec4(aHalo.x, aHalo.y - uCap.y, aHalo.z, 1.0);
  // The whole quad comes 0.7 m towards the eye, so the roof around the flame does not cut it.
  float pull = 1.0 - 0.7 / length(center.xyz);
  center.xy += position.xy * (0.94 + 0.06 * aHalo.w) * (1.0 + 0.5 * aSoul) * uCap.x;
  center.xyz *= pull;
  gl_Position = projectionMatrix * center;
}
`;
const HALO_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uSoul;
varying vec2 vUv;
varying float vPower;
varying float vSoul;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  float a = max(0.0, 1.0 - d);
  gl_FragColor = vec4(mix(uColor, uSoul, vSoul) * (a * a * a * 0.42 + a * a * 0.10) * vPower, 1.0);
}
`;

export function createLanterns(ctx: RenderContext): SceneSystem {
  const { env, scene, assets } = ctx;
  const places = assets.anchors('diorama', 'anchor_lantern_');
  const count = places.length;
  const stonePart = assets.parts('props', 'lantern_stone')[0];
  const lightPart = assets.parts('props', 'lantern_light')[0];
  lightPart.geometry.computeBoundingBox();
  const flameHeight = lightPart.geometry.boundingBox!.getCenter(new Vector3()).y;

  const stoneMaterial = stylize((stonePart.material as MeshStandardMaterial).clone(), env, {
    rim: 0.4,
    // The flame sits inside its own stone, which would otherwise wash out.
    lamp: 0.3,
    detail: 0.7,
    grain: 'stone',
    snow: true,
    wet: true,
  });
  const swept = flags.swept && !!env.air;
  /** 1 where the roofs are dark. In the workshops they stay as they are painted. */
  const caps = { value: swept ? 1 : 0 };
  if (swept) {
    const { position, scale } = places[0];
    const roof = position.y + CAPS.from * scale;
    extendShader(stoneMaterial, 'caps', (shader) => {
      shader.uniforms.uCaps = caps;
      addAfter(shader, 'fragmentShader', '#include <common>', 'uniform float uCaps;');
      addAfter(shader, 'fragmentShader', '#include <color_fragment>', `diffuseColor.rgb *= mix(1.0, mix(${CAPS.post}, ${CAPS.roof}, smoothstep(${(roof - 0.03).toFixed(3)}, ${(roof + 0.03).toFixed(3)}, vStWorld.y)), uCaps);`);
    });
  }
  const lightMaterial = new MeshBasicMaterial({ toneMapped: false });
  // Its shadow and its picture in the water need less of it.
  const plainer = env.air && plainerLantern(assets, stonePart.geometry);
  const stone = new InstancedMesh(plainer?.shape ?? stonePart.geometry, stoneMaterial, count);
  const light = new InstancedMesh(lightPart.geometry, lightMaterial, count);
  stone.name = 'lantern_stone';
  light.name = 'lantern_light';
  stone.castShadow = stone.receiveShadow = true;

  const haloGeometry = new PlaneGeometry(3.4, 3.4);
  const haloData = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
  haloGeometry.setAttribute('aHalo', haloData);
  /** How far each has turned into soul fire, 0 to 1. */
  const soulData = new InstancedBufferAttribute(new Float32Array(count), 1);
  haloGeometry.setAttribute('aSoul', soulData);
  const haloMaterial = new ShaderMaterial({
    vertexShader: HALO_VERTEX,
    fragmentShader: HALO_FRAGMENT,
    uniforms: { uColor: { value: new Color() }, uSoul: { value: SOUL_COLOR }, uCap: { value: new Vector2(1, 0) } },
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const halo = new InstancedMesh(haloGeometry, haloMaterial, count);
  halo.name = 'lantern_halo';
  halo.frustumCulled = false;
  halo.renderOrder = 5;

  const matrix = new Matrix4();
  const rotation = new Quaternion();
  const scale = new Vector3();
  const positions = env.uniforms.uLightPosition.value;
  places.forEach((place, i) => {
    rotation.setFromAxisAngle(UP, place.yaw);
    matrix.compose(place.position, rotation, scale.setScalar(place.scale));
    stone.setMatrixAt(i, matrix);
    light.setMatrixAt(i, matrix);
    light.setColorAt(i, new Color(1, 1, 1));
    const y = place.position.y + flameHeight * place.scale;
    haloData.setXYZW(i, place.position.x, y, place.position.z, 1);
    if (i < LANTERN_LIGHTS) positions[i].set(place.position.x, y, place.position.z, REACH);
  });
  for (const mesh of [stone, light, halo]) {
    mesh.computeBoundingSphere();
    mesh.layers.enable(LAYER_REFLECT);
    scene.add(mesh);
  }

  env.kept?.hold(stone);
  if (plainer) {
    recedes(stoneMaterial);
    stone.customDepthMaterial = farShadow();
    const { value: far } = env.season!.uniforms.uFar;
    drawPlainly(stone, plainer.simple, (eye) => places.every((place) => place.position.distanceTo(eye) > far.y));
  }

  const color = new Color();
  const flame = new Color();
  return {
    name: 'lanterns',
    update(frame: FrameInfo, sim: Readonly<SimState>) {
      const { lantern, lanternIntensity, eclipse } = env.palette;
      const burning = sim.omen?.lantern ?? -1;
      const ordinary = MathUtils.lerp(lanternIntensity, GUTTERING, eclipse);
      caps.value = swept && !sim.workshop?.site ? 1 : 0;
      (haloMaterial.uniforms.uCap.value as Vector2).set(MathUtils.lerp(1, CAPS.wide, caps.value), CAPS.drop * caps.value);
      for (let i = 0; i < count; i++) {
        // The gust of a new season nearly blows it out.
        const { x, z } = places[i].position;
        const soul = MathUtils.damp(soulData.getX(i), i === burning ? 1 : 0, i === burning ? 3 : 5, frame.dt);
        soulData.setX(i, soul);
        const power = flicker(frame.time * 1.7 + i * 13.7) * MathUtils.lerp(ordinary, SOUL_FLAME.power, soul) * (1 - 0.8 * env.gustAt(x, z));
        flame.copy(lantern).lerp(SOUL_COLOR, soul);
        light.setColorAt(i, color.copy(flame).multiplyScalar(3.1 * power));
        // The one that burns for him glows as it always has.
        haloData.setW(i, power * MathUtils.lerp(MathUtils.lerp(1, CAPS.power, caps.value), 1, soul));
        if (i < LANTERN_LIGHTS) {
          env.uniforms.uLightColor.value[i].copy(flame).multiplyScalar(1.25 * power);
          positions[i].w = MathUtils.lerp(REACH, SOUL_FLAME.reach, soul);
        }
      }
      light.instanceColor!.needsUpdate = true;
      haloData.needsUpdate = soulData.needsUpdate = true;
      (haloMaterial.uniforms.uColor.value as Color).copy(lantern);
    },
    dispose() {
      for (const mesh of [stone, light, halo]) {
        mesh.removeFromParent();
        mesh.dispose();
      }
      haloGeometry.dispose();
      plainer?.shape.dispose();
      stone.customDepthMaterial?.dispose();
      for (const material of [stoneMaterial, lightMaterial, haloMaterial]) material.dispose();
      for (let i = 0; i < LANTERN_LIGHTS; i++) env.uniforms.uLightColor.value[i].setRGB(0, 0, 0);
    },
  };
}
