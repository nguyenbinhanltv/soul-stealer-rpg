/**
 * Hồng Chung in its rack. It swings by its own weight after whatever hit it, and
 * the words cut into the bronze fill with light, from the lip up, as it gathers its voice.
 */
import { MathUtils, Matrix4, Mesh, ShaderMaterial, UniformsLib, UniformsUtils, type BufferGeometry, type MeshStandardMaterial, type Object3D } from 'three';
import { TOLL } from '../../game/config';
import { LAYER_REFLECT, type AssetLibrary, type RenderContext, type SceneSystem } from '../contracts';
import { SOUL_COLOR } from '../palette';
import { grainOf } from '../grain';
import { stylize } from '../stylized';

/** The way the rack looks: at the ronin on his dais, and past him at the eye. */
export const BELL_YAW = -0.62;
/** Height of its middle, where blows land and light comes from. */
export const BELL_HEART = 1.45;

/** The pendulum: how fast it swings (radians per second), how soon it rests, and what a blow gives it. */
const SWING = { pace: 3.1, rests: 0.42, toll: 0.62, clank: 0.2 };
/** How far it may lean: along the beam stand the posts, across it there is room. */
const ROOM = { along: 0.085, across: 0.25 };
/** The bronze shivers while it sounds. */
const SHIVER = { size: 0.006, pace: 74, dies: 1.6 };
/** Seconds in which the light bursts out of it, and how quickly what is shown follows what is there. */
const FLARE = 1.1;
const FOLLOWS = 5;

const VERTEX = /* glsl */ `
varying float vLevel;
varying vec3 vAt;
#include <fog_pars_vertex>
void main() {
  vLevel = uv.x;
  vAt = position;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;
const FRAGMENT = /* glsl */ `
uniform vec3 uSoul;
uniform float uFill;
uniform float uFlare;
uniform float uBreath;
varying float vLevel;
varying vec3 vAt;
#include <fog_pars_fragment>
void main() {
  // The surface of the light is not quite level, like water in a cup that is carried.
  float level = vLevel + 0.012 * sin(vAt.x * 9.0 + vAt.z * 7.0 + uBreath * 1.7);
  float lit = smoothstep(uFill + 0.015, uFill - 0.03, level);
  float brim = exp(-pow((level - uFill) / 0.03, 2.0)) * step(0.01, uFill) * step(uFill, 0.999);
  float full = step(0.999, uFill);
  vec3 dark = uSoul * 0.035 + 0.004;
  vec3 light = uSoul * mix(0.55, 2.0 + 0.5 * sin(uBreath * 1.9 - vLevel * 5.0), full);
  // When it sounds, the light leaves it from the lip upwards.
  float leaves = uFlare * smoothstep(0.0, 0.35, uFlare * 1.35 - vLevel * 0.35);
  vec3 color = mix(dark, light, lit) + uSoul * brim * 1.6 + mix(uSoul, vec3(1.0), 0.4) * leaves * 4.0;
  gl_FragColor = vec4(color, 1.0);
  #include <fog_fragment>
}
`;

/** The stone and the wood of its rack, for whoever draws them along with others of their kind. */
export function rackOf(assets: AssetLibrary): { material: MeshStandardMaterial; shape: BufferGeometry }[] {
  const place = new Matrix4().makeRotationY(BELL_YAW).setPosition(TOLL.x, 0, TOLL.z);
  return assets
    .parts('bell', 'bell_rack')
    .map((part) => ({ material: part.material as MeshStandardMaterial, shape: part.geometry }))
    .filter(({ material }) => grainOf(material))
    .map(({ material, shape }) => ({ material, shape: shape.clone().applyMatrix4(place) }));
}

export function createGreatBell(ctx: RenderContext): SceneSystem {
  const { env, scene, assets } = ctx;
  const own: { dispose(): void }[] = [];
  const styled = (part: Mesh, detail: number) => {
    const source = part.material as MeshStandardMaterial;
    const material = stylize(source.clone(), env, { rim: 0.45, lamp: 0.8, detail, grain: grainOf(source), snow: true, wet: true });
    own.push(material);
    return material;
  };
  const show = (mesh: Mesh, shadow: boolean) => {
    mesh.castShadow = mesh.receiveShadow = shadow;
    mesh.layers.enable(LAYER_REFLECT);
    mesh.rotation.order = 'YXZ';
    mesh.position.set(TOLL.x, 0, TOLL.z);
    mesh.rotation.y = BELL_YAW;
    scene.add(mesh);
    return mesh;
  };

  // With a wind of its own the scenery draws the rest of it, see `rackOf`.
  const rack = assets.parts('bell', 'bell_rack').filter((part) => !env.air || !grainOf(part.material as MeshStandardMaterial)).map((part) => {
    const mesh = show(new Mesh(part.geometry, styled(part, 0.6)), true);
    mesh.name = 'bell_rack';
    env.kept?.hold(mesh);
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    return mesh;
  });
  const hangs = (assets.node('bell', 'bell_body') as Object3D).position.y;
  const body = assets.parts('bell', 'bell_body').map((part) => show(new Mesh(part.geometry, styled(part, 0.35)), true));
  const lightMaterial = new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      ...UniformsUtils.clone(UniformsLib.fog),
      uSoul: { value: SOUL_COLOR },
      uFill: { value: 1 },
      uFlare: { value: 0 },
      uBreath: { value: 0 },
    },
    fog: true,
    toneMapped: false,
  });
  own.push(lightMaterial);
  const light = assets.parts('bell', 'bell_light').map((part) => show(new Mesh(part.geometry, lightMaterial), false));
  const moving = [...body, ...light];
  for (const mesh of moving) {
    mesh.name = 'bell';
    mesh.position.y = hangs;
  }

  // Lean along the beam and across it, and how fast each changes.
  const lean = { along: 0, across: 0, alongPace: 0, acrossPace: 0 };
  let shown = 1;
  let flare = 0;
  let shiver = 0;
  let swinging = true;

  const knock = (dirX: number, dirZ: number, power: number) => {
    const sin = Math.sin(BELL_YAW);
    const cos = Math.cos(BELL_YAW);
    lean.alongPace += (dirX * cos - dirZ * sin) * power * (ROOM.along / ROOM.across);
    lean.acrossPace += (dirX * sin + dirZ * cos) * power;
    shiver = 1;
    swinging = true;
  };

  /** Rests between bumpers of its own: it slows down before it would touch a post. */
  const hang = (at: number, pace: number, room: number, dt: number): [number, number] => {
    const pull = -SWING.pace * SWING.pace * at * (1 + (at / room) ** 2) - 2 * SWING.rests * pace;
    const next = pace + pull * dt;
    return [MathUtils.clamp(at + next * dt, -room, room), next];
  };

  return {
    name: 'greatBell',
    onEvent(event) {
      if (event.type === 'toll') {
        knock(event.dirX, event.dirZ, event.full ? SWING.toll : SWING.clank);
        if (event.full) flare = 1;
      } else if (event.type === 'runStart') {
        lean.along = lean.across = lean.alongPace = lean.acrossPace = 0;
        flare = shiver = 0;
        shown = 1;
        swinging = true;
      }
    },
    update({ simDt, dt, time }, { toll }) {
      flare = Math.max(0, flare - simDt / FLARE);
      shiver *= Math.exp(-SHIVER.dies * simDt);
      // It never shows more than there is, so nobody strikes it a moment too soon.
      shown = toll.charge >= 1 ? 1 : Math.min(toll.charge, MathUtils.damp(shown, toll.charge, FOLLOWS, dt));
      const { uFill, uFlare, uBreath } = lightMaterial.uniforms;
      uFill.value = shown;
      uFlare.value = flare;
      uBreath.value = time;
      if (!swinging || simDt === 0) return;
      const steps = Math.ceil(simDt * 120);
      for (let i = 0; i < steps; i++) {
        [lean.along, lean.alongPace] = hang(lean.along, lean.alongPace, ROOM.along, simDt / steps);
        [lean.across, lean.acrossPace] = hang(lean.across, lean.acrossPace, ROOM.across, simDt / steps);
      }
      if (shiver < 0.01 && Math.abs(lean.across) + Math.abs(lean.acrossPace) + Math.abs(lean.along) + Math.abs(lean.alongPace) < 0.002) swinging = false;
      const quiver = SHIVER.size * shiver * Math.sin(time * SHIVER.pace);
      for (const mesh of moving) {
        // The lip goes the way it was pushed.
        mesh.rotation.x = -lean.across + quiver;
        mesh.rotation.z = lean.along + quiver * 0.6;
      }
    },
    dispose() {
      for (const mesh of [...rack, ...moving]) mesh.removeFromParent();
      for (const material of own) material.dispose();
    },
  };
}
