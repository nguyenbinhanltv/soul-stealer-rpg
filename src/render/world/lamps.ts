/**
 * Hoa đăng. Every lord who has fallen in this run leaves a light on the pond: a paper lotus with a flame in it, set on the water
 * beside the stones and carried out to its place. Ten of them close the ring. So the pond itself tells how far he has come,
 * and it looks different on floor thirty from what it was on floor one. They are only to be seen: nobody has to walk
 * round one, and whoever comes close makes it drift aside.
 */
import { AdditiveBlending, Color, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, MeshStandardMaterial, PlaneGeometry, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { turnBetween } from '../../game/math';
import type { SimState } from '../../game/types';
import { addAfter, extendShader } from '../actors/patch';
import { LAYER_REFLECT, type RenderContext, type SceneSystem } from '../contracts';
import { stylize } from '../stylized';
import { flicker } from './lanterns';

const { clamp, damp, lerp, smoothstep: smooth } = MathUtils;

/**
 * Degrees from the south and metres from the middle. Most runs see two or three lords fall, so the first places are those that are
 * in the picture most of the time, wherever he fights: one of the first four is there in 97 % of it. Every place is clear of
 * the stone lanterns, the bell, the bridge, the bamboo and the beds of lotus.
 */
const PLACES: readonly (readonly [number, number])[] = [
  [138, 9.3], [-123, 9.3], [78, 9.3], [-96, 9.3], [168, 9.3], [108, 9.9], [-78, 9.3], [-168, 9.3], [57, 9.3], [-147, 9.3],
  [123, 10.5], [153, 10.5], [-57, 9.3], [132, 12.9], [-132, 12.3], [93, 11.1], [-111, 11.1], [144, 12.9], [-147, 12.3], [171, 12.3],
];
export const MOST = PLACES.length;
/** Metres from the middle at which the stones end and one can be set down, and at which it drifts round them, outside the stone lanterns and the bell. */
const SHORE = 7.6;
const COURSE = 10.1;
/** Seconds after the lord's end at which it is set on the water, those it needs to its place at least, and metres a second at most. */
const SETS = { after: 0.9, drifts: 6, speed: 1.3 };
/** What an eclipse leaves of an ordinary flame: the one that guides him must be the only one. */
const GUTTERING = 0.1;
/** While a lord fights or heaven tries him they burn low, so that nothing competes with that. */
const HUSHED = 0.45;
/** The flower of the pond is pink, and would be red in the dark like a warning. Paper is the colour of its flame. */
const PAPER = { color: new Color(0.9, 0.76, 0.56), share: 0.75 };
/** How many times as big as the flower in the pond, and as the leaf under it. */
const SIZE = { flower: 2.6, leaf: 1.15 };
/** Whoever comes this close pushes it so far aside, and the boat of the dead from farther off. */
const GIVES = { near: 1.3, way: 0.9, boat: 2.4 };
const HALO = 2.8;
const PULL = 1.5;
const UP = new Vector3(0, 1, 0);

const angleOf = (k: number) => MathUtils.degToRad(PLACES[k][0]);
/** Where each of them lies once it is there. */
export const placeOf = (k: number) => ({ x: Math.sin(angleOf(k)) * PLACES[k][1], z: Math.cos(angleOf(k)) * PLACES[k][1] });

/** The stone lanterns stand where the stones end, one every eighth of the way round. None is set down in the middle of one. */
function clearOf(angle: number): number {
  const eighth = Math.PI / 4, off = angle - (Math.floor(angle / eighth) + 0.5) * eighth, room = 0.16;
  return Math.abs(off) < room ? angle + (off < 0 ? -room : room) - off : angle;
}

/** How many there are: none in a duel, where swords stand in the pond, and none while the water belongs to a lord. */
export const lampsOf = ({ duel, stats }: Pick<SimState, 'duel' | 'stats'>) => (duel ? 0 : Math.min(MOST, stats.bossKills));
/** The flood covers the pond, the giant has emptied it, and in the maze nothing may lie on the mirror. */
const isTaken = ({ dragon, fox, giant }: Pick<SimState, 'dragon' | 'fox' | 'giant'>) => dragon !== null || giant !== null || !!fox?.maze;

const PARS = /* glsl */ `
attribute float aFlame;
varying float vFlame;
varying float vInside;
`;
const INSIDE = /* glsl */ `
vFlame = aFlame;
// The paper is lit from the flame in its heart, and least at its tips. The leaf lies in the dark.
vInside = position.y < 0.0 ? 0.0 : 1.0 - smoothstep(0.02, 0.36, length(position - vec3(0.0, 0.08, 0.0)));
`;
const GLOW = /* glsl */ `
totalEmissiveRadiance += uPaper * (0.25 + 2.3 * vInside * vInside) * step(0.0001, vInside) * vFlame;
`;

const HALO_VERTEX = /* glsl */ `
attribute vec4 aHalo;
varying vec2 vUv;
varying float vPower;
void main() {
  vUv = uv;
  vPower = aHalo.w;
  vec4 center = viewMatrix * vec4(aHalo.xyz, 1.0);
  // It comes towards the eye, so the water does not cut it in two.
  float pull = 1.0 - ${PULL.toFixed(1)} / length(center.xyz);
  center.xy += position.xy;
  center.xyz *= pull;
  gl_Position = projectionMatrix * center;
}
`;
const HALO_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
varying vec2 vUv;
varying float vPower;
void main() {
  float a = max(0.0, 1.0 - length(vUv - 0.5) * 2.0);
  gl_FragColor = vec4(uColor * (a * a * a * 0.5 + a * a * 0.1) * vPower, 1.0);
}
`;

interface Lamp {
  /** Seconds on the water, or below zero before it is set down, and those it needs to its place. */
  age: number;
  lasts: number;
  /** Where it was set down: radians from the south, and metres from the middle. */
  angle: number;
  far: number;
  /** How far it has been pushed aside. */
  dx: number;
  dz: number;
  /** 0 is out, 1 burns. */
  lit: number;
}

export function createLamps(ctx: RenderContext): SceneSystem {
  const { assets, env, scene } = ctx;
  const flower = assets.parts('props', 'lotus_flower')[0].geometry.clone().scale(SIZE.flower, SIZE.flower, SIZE.flower);
  const colors = flower.getAttribute('color');
  const tint = new Color();
  for (let i = 0; i < colors.count; i++) {
    tint.fromBufferAttribute(colors, i).lerp(PAPER.color, PAPER.share);
    colors.setXYZ(i, tint.r, tint.g, tint.b);
  }
  const leaf = assets.parts('props', 'lotus_pad')[0].geometry.clone().scale(SIZE.leaf, SIZE.leaf, SIZE.leaf).translate(0, -0.06, 0);
  const shape = mergeGeometries([flower, leaf]);
  flower.dispose();
  leaf.dispose();
  const flames = new InstancedBufferAttribute(new Float32Array(MOST), 1).setUsage(DynamicDrawUsage);
  shape.setAttribute('aFlame', flames);
  const paper = { value: new Color() };
  const material = extendShader(stylize(new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: DoubleSide }), env, { rim: 0.3, lamp: 0.5 }), 'lamps', (shader) => {
    shader.uniforms.uPaper = paper;
    addAfter(shader, 'vertexShader', '#include <common>', PARS);
    addAfter(shader, 'vertexShader', '#include <begin_vertex>', INSIDE);
    addAfter(shader, 'fragmentShader', '#include <common>', `uniform vec3 uPaper;\n${PARS.replace('attribute float aFlame;', '')}`);
    addAfter(shader, 'fragmentShader', '#include <emissivemap_fragment>', GLOW);
  });
  const lotus = new InstancedMesh(shape, material, MOST);
  lotus.name = 'lamps';

  const plane = new PlaneGeometry(HALO, HALO);
  const glows = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(DynamicDrawUsage);
  plane.setAttribute('aHalo', glows);
  const haloMaterial = new ShaderMaterial({ vertexShader: HALO_VERTEX, fragmentShader: HALO_FRAGMENT, uniforms: { uColor: { value: new Color() } }, blending: AdditiveBlending, transparent: true, depthWrite: false });
  const halo = new InstancedMesh(plane, haloMaterial, MOST);
  halo.name = 'lamps_halo';
  halo.renderOrder = 5;
  const all = [lotus, halo];
  for (const mesh of all) {
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    // They lie all round him, so some of them are always in the picture.
    mesh.frustumCulled = false;
    mesh.layers.enable(LAYER_REFLECT);
    scene.add(mesh);
  }

  const lamps: Lamp[] = [];
  const matrix = new Matrix4(), spot = new Vector3(), turn = new Quaternion(), size = new Vector3();
  /** Where the last lord fell, until his light is on the water. */
  let grave: { x: number; z: number } | null = null;
  let first = true;

  /** Whoever stands or runs there makes it give way. */
  const push = (lamp: Lamp, x: number, z: number, { enemies, ferry, player }: Readonly<SimState>, dt: number) => {
    let dx = 0, dz = 0;
    const from = (body: { x: number; z: number }, near = GIVES.near) => {
      const ax = x - body.x, az = z - body.z, far = Math.hypot(ax, az);
      if (far >= near) return;
      const share = ((1 - far / near) * GIVES.way) / Math.max(far, 0.05);
      dx += ax * share;
      dz += az * share;
    };
    from(player);
    for (const enemy of enemies) from(enemy);
    if (ferry) from(ferry, GIVES.boat);
    const long = Math.max(1, Math.hypot(dx, dz) / GIVES.way), speed = dx || dz ? 9 : 1.1;
    lamp.dx = damp(lamp.dx, dx / long, speed, dt);
    lamp.dz = damp(lamp.dz, dz / long, speed, dt);
  };

  return {
    name: 'lamps',
    onEvent(event) {
      if (event.type === 'bossDefeated') grave = event;
      if (event.type === 'runStart') {
        lamps.length = 0;
        grave = null;
      }
    },
    update({ dt, simDt, time }, sim) {
      const count = lampsOf(sim);
      if (lamps.length > count) lamps.length = count;
      while (lamps.length < count) {
        const [place, rim] = [angleOf(lamps.length), PLACES[lamps.length][1]];
        // One whose lord has just fallen sets out from the stones nearest to his grave. Of any other he only finds that it is there.
        if (!grave || lamps.length < count - 1) lamps.push({ age: Infinity, lasts: 1, angle: place, far: rim, dx: 0, dz: 0, lit: 0 });
        else {
          const far = Math.hypot(grave.x, grave.z);
          const angle = far < 0.5 ? place : clearOf(Math.atan2(grave.x, grave.z));
          const lasts = Math.max(SETS.drifts, (Math.abs(turnBetween(angle, place)) * COURSE) / SETS.speed);
          lamps.push({ age: -SETS.after, lasts, angle, far: Math.max(SHORE, far), dx: 0, dz: 0, lit: 0 });
        }
        grave = null;
      }
      const { eclipse, lantern, lanternIntensity } = env.palette;
      const burns = lerp(lanternIntensity, GUTTERING, eclipse) * (sim.wave.phase === 'boss' || sim.ordeal ? HUSHED : 1);
      const taken = isTaken(sim);
      const level = env.uniforms.uWaterLevel.value;
      lamps.forEach((lamp, k) => {
        if (!taken) lamp.age += simDt;
        // Out to where the water is open, round the stones on it, and in again to its place.
        const along = smooth(lamp.age / lamp.lasts, 0, 1), rim = PLACES[k][1];
        const angle = lamp.angle + turnBetween(lamp.angle, angleOf(k)) * along;
        const round = lerp(rim, COURSE, Math.min(1, Math.abs(turnBetween(lamp.angle, angleOf(k))) * 2));
        const far = along < 0.5 ? lerp(lamp.far, round, smooth(along, 0, 0.2)) : lerp(round, rim, smooth(along, 0.75, 1));
        let x = Math.sin(angle) * far, z = Math.cos(angle) * far;
        x += 0.09 * Math.sin(time * 0.31 + k * 2.4);
        z += 0.09 * Math.cos(time * 0.27 + k * 1.7);
        push(lamp, x, z, sim, simDt);
        x += lamp.dx;
        z += lamp.dz;
        lamp.lit = damp(lamp.lit, lamp.age < 0 || taken ? 0 : 1, taken ? 3 : 1.6, dt);
        const here = lamp.lit, flame = here * burns * flicker(time * 1.5 + k * 9.1) * (1 - 0.8 * env.gustAt(x, z));
        const y = level + 0.03 + 0.012 * Math.sin(time * 1.1 + k * 2);
        const swings = 0.05 * Math.sin(time * 0.9 + k) + clamp(Math.hypot(lamp.dx, lamp.dz), 0, 1) * 0.16;
        matrix.compose(spot.set(x, y, z), turn.setFromAxisAngle(UP, k * 2.1 + time * 0.05 * (k % 2 ? 1 : -1)), size.setScalar(Math.max(1e-4, smooth(here, 0, 0.5) * (0.92 + 0.16 * ((k * 0.618) % 1)))));
        matrix.elements[1] += swings * 0.3;
        lotus.setMatrixAt(k, matrix);
        flames.setX(k, flame);
        glows.setXYZW(k, x, y + 0.2, z, flame);
      });
      // Drawn once behind the loading screen as well, so that nothing is built in the middle of a fight.
      if (first) {
        lotus.setMatrixAt(0, matrix.makeScale(1e-4, 1e-4, 1e-4));
        glows.setXYZW(0, 0, 0, 0, 0);
      }
      for (const mesh of all) {
        mesh.count = first ? 1 : lamps.length;
        mesh.visible = first || lamps.some(({ lit }) => lit > 0.01);
      }
      first = false;
      if (!lotus.visible) return;
      lotus.instanceMatrix.needsUpdate = flames.needsUpdate = glows.needsUpdate = true;
      paper.value.copy(lantern);
      (haloMaterial.uniforms.uColor.value as Color).copy(lantern);
    },
    dispose() {
      for (const mesh of all) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh.dispose();
      }
      material.dispose();
      haloMaterial.dispose();
    },
  };
}
