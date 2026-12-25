/** The ice of winter with a body of its own: crystals that close round whoever was caught in a hole, and slabs that swim in it until it has frozen over. The surface itself is drawn in water.ts. */
import { DynamicDrawUsage, Euler, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, MeshStandardMaterial, Quaternion, Vector3, type BufferGeometry } from 'three';
import { ICE } from '../../game/config';
import { openness } from '../../game/ice';
import type { HoleState } from '../../game/types';
import type { RenderContext, SceneSystem } from '../contracts';
import { WATER_LEVEL } from '../environment';
import { stylize } from '../stylized';
import { addAfter, extendShader } from './patch';

const { clamp, lerp, smoothstep: smooth } = MathUtils;

const SHELLS = 20;
const FLOES = 7;
/** Seconds in which it shoots up round a body, and the last ones, in which it trembles before it gives way. */
const GROWS = 0.16;
const TREMBLES = 0.45;
/** Seconds a slab flies after the ice has been broken, and how high. */
const FLIES = { lasts: 0.55, high: 1.5 };
/** The shell as it is modelled fits a body of this size. */
const FITS = { radius: 1.18, height: 0.72, low: 0.56 };
/** Round his own feet it is only low. */
const FEET = { radius: 0.42, height: 0.42 };

const VERTEX_PARS = /* glsl */ `
attribute float aHere;
varying float vHere;
varying vec3 vIce;
`;
const VERTEX = /* glsl */ `
vHere = aHere;
vIce = color.rgb;
`;
const FRAGMENT_PARS = /* glsl */ `
varying float vHere;
varying vec3 vIce;
`;
/** Clear in the middle of a face, white at its edges and tips. */
const FRAGMENT = /* glsl */ `
{
  float iFacing = saturate(abs(dot(normalize(normal), normalize(vViewPosition))));
  float iRim = pow(1.0 - iFacing, 2.2);
  // What the grain of the surface has made of it so far.
  float iGrain = dot(diffuseColor.rgb, vec3(1.0)) / max(0.05, dot(vIce, vec3(1.0)));
  diffuseColor.rgb = iGrain * mix(vec3(0.26, 0.47, 0.60), vec3(0.86, 0.95, 1.0), saturate(vIce.r * ICE_WHITE + iRim * 0.5));
  diffuseColor.a = saturate(ICE_CLEAR + 0.45 * iRim + 0.40 * vIce.r * vIce.r) * vHere;
  totalEmissiveRadiance += vec3(0.42, 0.62, 0.78) * ICE_GLOW * (0.14 + 0.50 * iRim + 0.34 * vIce.g * vIce.g);
}
`;

/** How little one sees through it, how much light it gives back, how pale it is, and how rough. */
interface Look {
  clear: number;
  glow: number;
  white: number;
  detail: number;
}

const hash = (n: number) => {
  const s = Math.sin(n * 91.17 + 3.1) * 43758.5453;
  return s - Math.floor(s);
};

export function createIce(ctx: RenderContext): SceneSystem {
  const { assets, env, scene } = ctx;
  const materialFor = (name: string, { clear, detail, glow, white }: Look) =>
    extendShader(stylize(new MeshStandardMaterial({ roughness: 0.22, metalness: 0, vertexColors: true, transparent: true, flatShading: true }), env, { rim: 0.6, detail }), name, (shader) => {
      addAfter(shader, 'vertexShader', '#include <common>', VERTEX_PARS);
      addAfter(shader, 'vertexShader', '#include <begin_vertex>', VERTEX);
      addAfter(shader, 'fragmentShader', '#include <common>', FRAGMENT_PARS);
      addAfter(shader, 'fragmentShader', '#include <emissivemap_fragment>', FRAGMENT.replace('ICE_CLEAR', clear.toFixed(2)).replace('ICE_GLOW', glow.toFixed(2)).replace('ICE_WHITE', white.toFixed(2)));
    });
  const build = (node: string, count: number, look: Look) => {
    const here = new InstancedBufferAttribute(new Float32Array(count).fill(1), 1).setUsage(DynamicDrawUsage);
    const geometry: BufferGeometry = assets.parts('ice', node)[0].geometry.clone().setAttribute('aHere', here);
    const mesh = new InstancedMesh(geometry, materialFor(node, look), count);
    mesh.name = node;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return { mesh, here };
  };
  const shells = build('ice_shell', SHELLS, { clear: 0.5, glow: 1, white: 0.95, detail: 0 });
  const floes = build('ice_floe', FLOES * ICE.hole.most, { clear: 0.78, glow: 0.05, white: 0.2, detail: 1 });
  const all = [shells, floes];

  const matrix = new Matrix4();
  const spot = new Vector3();
  const size = new Vector3();
  const turn = new Quaternion();
  const euler = new Euler(0, 0, 0, 'YXZ');

  const put = ({ mesh, here }: typeof shells, index: number, there: number) => {
    mesh.setMatrixAt(index, matrix.compose(spot, turn.setFromEuler(euler), size));
    here.setX(index, there);
  };

  /** Round a body at (x, z), so many seconds after it closed and before it gives way. */
  const enclose = (index: number, id: number, x: number, y: number, z: number, radius: number, height: number, age: number, left: number, time: number) => {
    const grown = age >= GROWS * 3 ? 1 : 1 - Math.exp(-age / (GROWS * 0.4)) * Math.cos(age * 22);
    const shakes = smooth(TREMBLES - left, 0, TREMBLES) * 0.035;
    spot.set(x + Math.sin(time * 83 + id) * shakes, y, z + Math.cos(time * 71 + id) * shakes);
    euler.set(0, hash(id) * Math.PI * 2, 0);
    size.set(radius, height * clamp(grown, 0, 1.25), radius);
    put(shells, index, 1);
  };

  /** One slab: thrown up with the blow, then adrift, then caught in the new ice and gone into it. */
  const float = (index: number, hole: HoleState, k: number, time: number) => {
    const { age, id, radius, x, z } = hole;
    const seed = id * 7 + k;
    const open = openness(hole);
    const heading = ((k + hash(seed) * 0.7) / FLOES) * Math.PI * 2;
    const wide = lerp(0.2, 0.46, hash(seed + 0.3)) * Math.min(1, radius / 1.9);
    const out = (k === 0 ? 0.15 : lerp(0.45, 0.86, hash(seed + 0.6))) * radius;
    const flight = Math.min(1, age / FLIES.lasts);
    const away = out * (0.35 + 0.65 * flight);
    const drifts = age * 0.05 * (hash(seed + 0.9) - 0.5);
    const up = FLIES.high * lerp(0.5, 1, hash(seed + 0.2)) * 4 * flight * (1 - flight);
    const bobs = flight < 1 ? 0 : Math.exp(-(age - FLIES.lasts) * 1.8) * 0.06 * Math.sin((age - FLIES.lasts) * 9) + 0.012 * Math.sin(time * 1.7 + seed);
    spot.set(x + Math.sin(heading + drifts) * away, WATER_LEVEL + up + bobs * open + 0.01, z + Math.cos(heading + drifts) * away);
    const tumbles = (1 - flight) * (3 + 4 * hash(seed + 0.5));
    euler.set(tumbles + bobs * open * 1.6, hash(seed + 0.7) * Math.PI * 2 + drifts * 4, tumbles * 0.6 - bobs * open);
    size.setScalar(wide);
    put(floes, index, smooth(open, 0, 0.55));
  };

  /** Seconds since each of them was caught. */
  const caught = new Map<number, number>();
  size.setScalar(1e-4);
  for (const { mesh } of all) for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, matrix.compose(spot, turn, size));
  let rehearsed = false;
  let chills = 0;

  return {
    name: 'ice',
    update({ foeAlpha, simDt, time }, { enemies, holes, player }) {
      // Everything is drawn once behind the loading screen, too small for any eye.
      if (!rehearsed) {
        rehearsed = true;
        return;
      }
      let count = 0;
      for (const { height, iced, id, px, py, pz, radius, x, y, z } of enemies) {
        if (iced <= 0) {
          caught.delete(id);
          continue;
        }
        const age = (caught.get(id) ?? 0) + simDt;
        caught.set(id, age);
        if (count >= SHELLS - 1) continue;
        const low = height > 2 ? FITS.low : FITS.height;
        enclose(count++, id, lerp(px, x, foeAlpha), lerp(py, y, foeAlpha) + WATER_LEVEL, lerp(pz, z, foeAlpha), radius * FITS.radius, height * low, age, iced, time);
      }
      chills = player.chilled > 0 ? chills + simDt : 0;
      if (player.chilled > 0) enclose(count++, 1, player.x, WATER_LEVEL, player.z, FEET.radius, FEET.height, chills, player.chilled, time);
      shells.mesh.count = count;
      shells.mesh.visible = count > 0;

      count = 0;
      for (const hole of holes) for (let k = 0; k < FLOES && count < floes.mesh.instanceMatrix.count; k++) float(count++, hole, k, time);
      floes.mesh.count = count;
      floes.mesh.visible = count > 0;
      for (const { mesh, here } of all) {
        if (!mesh.visible) continue;
        mesh.instanceMatrix.needsUpdate = true;
        here.needsUpdate = true;
      }
    },
    dispose() {
      for (const { mesh } of all) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        (mesh.material as MeshStandardMaterial).dispose();
        mesh.dispose();
      }
    },
  };
}
