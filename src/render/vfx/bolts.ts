/** Burning bolts thrown by wisps and the warden, the flames of the skulls that the giant spits, and those that his cut has sent back. */
import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { flags } from '../../flags';
import type { GameEvent, ReturnedState } from '../../game/types';
import type { Shard } from '../../game/workshops/types';
import type { SceneSystem } from '../contracts';
import { REST_COLOR } from '../palette';
import { seenAt } from '../flight';
import { LiveBatch } from './batch';
import type { Kit } from './kit';
import { hash, smooth } from './math';
import { COLORS, effectMaterial, EMBER_DEEP, ORDER, SOUL_DEEP } from './shading';
import type { SparkRecipe } from './sparks';

const MAX_BOLTS = 64;
/** Embers shed per bolt and second. */
const EMBERS = 16;
/** Bolts that may burst with a flash in one frame. A zone won puts out every one of them at once. */
const FLASHES = 8;
/** The warden throws up to ten salvos a second; his chest flares at most this often. */
const FLARE_GAP = 0.15;
/** The flames of a skull stream from behind its face: metres. */
const BEHIND = 0.26;
/** A plate out of the kiln flies as a burning sherd: metres of its radius and above the floor, and the ticks that it has to fly. */
const SHERD = { radius: 0.25, high: 0.5, flies: 154 };

const VERTEX = /* glsl */ `
attribute vec4 aPlace;  // position, radius
attribute vec4 aMotion; // velocity, seed
attribute vec3 aLook;   // seconds alive, size of the flame, 1 on its way back, and below 0 how much it is at rest
varying vec2 vAt;
varying vec3 vLook;     // time, seed, length of the tail
varying float vPower;
varying float vHis;
varying float vRest;
void main() {
  vec4 c = viewMatrix * vec4(aPlace.xyz, 1.0);
  vec3 v = normalize((viewMatrix * vec4(aMotion.xyz, 0.0)).xyz + vec3(1e-4, 0.0, 0.0));
  float seen = length(v.xy);
  vec2 axis = v.xy / max(seen, 1e-3);
  vHis = max(aLook.z, 0.0);
  vRest = max(-aLook.z, 0.0);
  float tail = max(5.2 * seen, 2.2) * aLook.y * (1.0 + 1.1 * vHis);
  vAt = vec2(position.x * 2.3, position.y > 0.0 ? position.y * 2.0 : position.y * tail);
  c.xy += (axis * vAt.y + vec2(axis.y, -axis.x) * vAt.x) * aPlace.w;
  vLook = vec3(aLook.x, aMotion.w, tail);
  // The pond's mirror looks up from below. Dimmer there, or every bolt would seem to be two.
  vPower = cameraPosition.y < 0.0 ? 0.35 : 1.0;
  gl_Position = projectionMatrix * c;
}
`;

/** In units of the bolt's radius: a hot ball at the origin, its flame streaming towards -y in a stroke of ink, which sets it off from any floor. */
const FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec3 vLook;
varying float vPower;
varying float vHis;
varying float vRest;
uniform vec3 uTint;
uniform vec3 uDeep;
uniform vec3 uRest;
uniform vec3 uHis;
uniform vec3 uHisDeep;
void main() {
  float time = vLook.x;
  float seed = vLook.y;
  float back = max(-vAt.y, 0.0);
  float far = back / vLook.z;
  float a = texture2D(uNoise, vec2(vAt.x * 0.13 + seed * 3.0, vAt.y * 0.075 + time * 1.15 + seed)).r;
  float b = texture2D(uNoise, vec2(vAt.x * 0.31 - seed, vAt.y * 0.16 + time * 2.1)).r;
  float x = vAt.x + (a - 0.5) * 3.2 * smoothstep(0.0, 0.7, far);
  float l = length(vec2(x, max(vAt.y, 0.0)));
  float girth = mix(1.45, 0.12, pow(far, 0.75));
  float f = l / girth;
  float lick = spread(a * 0.55 + b * 0.45);
  // How hot this spot burns: solid around the core, torn by the noise further back.
  float heat = (1.0 - f * f) - smoothstep(0.0, mix(0.72, 1.0, vHis), far) * (1.15 - lick * 1.25) - (1.0 - lick) * 0.42;
  float shape = smoothstep(-0.16, 0.06, heat);
  // The hairs of the brush part towards the end of the stroke.
  float hair = spread(texture2D(uNoise, vec2(vAt.x * 0.42 + seed * 5.0, vAt.y * 0.035 + time * 0.6)).r);
  float wide = l / mix(1.95, 0.55, pow(far, 0.7));
  float ink = smoothstep(1.0, 0.82, wide + (1.0 - hair) * smoothstep(0.1, 0.9, far) * 1.1) * (1.0 - smoothstep(0.8, 1.0, far)) * (1.0 - vHis);
  if (max(shape, ink) <= 0.0) discard;
  float core = exp(-dot(vAt, vAt) * 5.0);
  vec3 c = mix(mix(mix(uDeep, uRest * 0.16, vRest), uHisDeep, vHis), mix(mix(uTint, uRest * 0.6, vRest), uHis, vHis) * 1.15, smoothstep(-0.05, 0.35, heat));
  c = mix(c, mix(mix(vec3(1.0, 0.24, 0.045) * 1.7, uRest * 1.1, vRest), kindle(uHis) * 1.3, vHis), smoothstep(0.35, 0.95, heat) * (0.55 + 0.45 * lick));
  c += mix(mix(vec3(1.0, 0.62, 0.22), vec3(0.5, 0.42, 0.3), vRest), vec3(0.75, 0.95, 1.0), vHis) * core * 2.8;
  paint(c * shape * vPower, max(shape * (0.80 + 0.18 * core), ink * 0.9) * vPower);
}
`;

const EMBER: SparkRecipe = { kind: 'mote', life: [0.3, 0.65], size: [0.03, 0.06], speed: [0.2, 0.9], spread: 1, lift: [0.2, 0.9], scatter: 0.12, drag: 1.5, gravity: -0.8, glow: 2.2, cover: 0.5 };
const MUZZLE: SparkRecipe = { kind: 'spark', life: [0.14, 0.28], size: [0.05, 0.09], speed: [2, 5], spread: 0.9, drag: 4, gravity: 2, glow: 2, cover: 0.4 };
const FIZZLE: SparkRecipe = { kind: 'spark', life: [0.18, 0.36], size: [0.05, 0.09], speed: [2, 6], spread: 1, lift: [0.5, 2], drag: 4, gravity: 9, glow: 2, cover: 0.4 };
const SMOKE: SparkRecipe = { kind: 'puff', life: [0.4, 0.7], size: [0.28, 0.42], speed: [0.2, 0.7], spread: 1, lift: [0.5, 1.1], drag: 2, gravity: -0.3, glow: 0.12, cover: 0.42 };

/** A flame that streams away from where it flies, drawn as `boltShape`; whoever wants to burn may have one. */
export const FLAME_LAYOUT = { aPlace: 4, aMotion: 4, aLook: 3 } as const;
export const flameMaterial = ({ uniforms }: Pick<Kit, 'uniforms'>) =>
  effectMaterial('bolts', { uNoise: uniforms.uNoise, uTint: { value: COLORS.hostile }, uDeep: { value: EMBER_DEEP }, uRest: { value: REST_COLOR }, uHis: { value: COLORS.soul }, uHisDeep: { value: SOUL_DEEP } }, VERTEX, FRAGMENT);

export function boltShape(): BufferGeometry {
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)).setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5]);
}

export function createBolts(kit: Kit): SceneSystem {
  const { ctx, clock, glints, marks, sparks } = kit;
  const batch = new LiveBatch(ctx.scene, {
    name: 'bolts',
    shape: boltShape(),
    material: flameMaterial(kit),
    layout: FLAME_LAYOUT,
    capacity: MAX_BOLTS,
    order: ORDER.bolt,
    reflect: true,
  });
  let embers = 0;
  let flashes = FLASHES;
  let nextFlare = 0;

  const at = new Vector3();

  const shot = (e: Extract<GameEvent, { type: 'shoot' }>) => {
    if (e.kind === 'skull') {
      const { mouth } = ctx.giant;
      const flare = glints.add('halo', clock.now, 0.22, mouth.x, mouth.y, mouth.z, 1.5);
      flare.tint.copy(COLORS.hostile);
      flare.power = 1.1;
      flare.pull = 1.4;
      sparks.burst(MUZZLE, 9, mouth.x, mouth.y, mouth.z, 0, -0.2, 0.8, COLORS.hostile, 1.4);
      ctx.env.flash(mouth.x, mouth.y, mouth.z, COLORS.hostile, 1.6, 0.25, 8);
      return;
    }
    if (e.kind === 'lantern') {
      // A salvo leaves him on all sides, so it shows in the lantern of his chest instead of at a muzzle.
      if (clock.now < nextFlare) return;
      nextFlare = clock.now + FLARE_GAP;
      const flare = glints.add('halo', clock.now, 0.3, e.x, 2.3, e.z, 1.3);
      flare.tint.copy(COLORS.hostile);
      flare.power = 0.8;
      flare.pull = 1.6;
      return;
    }
    const flash = glints.add('star', clock.now, 0.16, e.x, e.y, e.z, 0.55);
    flash.tint.copy(COLORS.hostile);
    flash.turn = Math.random() * 1.5;
    flash.power = 0.9;
    sparks.burst(MUZZLE, 4, e.x, e.y, e.z, 0, 0, 0, COLORS.hostile);
  };

  const fizzle = (e: Extract<GameEvent, { type: 'projectileEnd' }>) => {
    const bright = flashes > 0;
    if (bright) {
      flashes--;
      const halo = glints.add('halo', clock.now, 0.2, e.x, e.y, e.z, 0.65);
      halo.tint.copy(COLORS.hostile);
      halo.power = 1.3;
    }
    sparks.burst(FIZZLE, bright ? 7 : 3, e.x, e.y, e.z, 0, 0, 0, COLORS.hostile);
    sparks.burst(SMOKE, 2, e.x, e.y, e.z, 0, 0, 0, COLORS.hostile);
  };

  const put = (x: number, y: number, z: number, radius: number, vx: number, vz: number, seed: number, age: number, grown: number, his: 0 | 1) => {
    const { data } = batch;
    let i = batch.next();
    data[i++] = x;
    data[i++] = y;
    data[i++] = z;
    data[i++] = radius;
    data[i++] = vx;
    data[i++] = 0;
    data[i++] = vz;
    data[i++] = seed;
    data[i++] = age;
    data[i++] = grown;
    data[i++] = his;
  };

  const sherd = ({ group, life, vx, vz, x, z }: Readonly<Shard>, alpha: number) => {
    const age = (SHERD.flies - life + alpha) / 60, [sx, sz] = [x - vx * (1 - alpha), z - vz * (1 - alpha)];
    put(sx, SHERD.high, sz, SHERD.radius, vx, vz, hash(group * 7 + Math.round(vx * 40)), age, smooth(0, 0.1, age), 0);
    marks.glow(sx, sz, SHERD.radius * 3, COLORS.hostile, 0.42, 0.16);
  };

  const draw = (bolt: Readonly<ReturnedState>, alpha: number, his: 0 | 1) => {
    const { x, y, z } = seenAt(bolt, alpha, his === 1, ctx.giant, at);
    const back = bolt.kind === 'skull' ? BEHIND / Math.hypot(bolt.vx, bolt.vz) : 0;
    const grown = smooth(0, 0.14, bolt.age);
    // What he sends back sets off at its full size.
    put(x - bolt.vx * back, y, z - bolt.vz * back, bolt.radius * (his ? 1.25 : 0.4 + 0.6 * grown), bolt.vx, bolt.vz, hash(bolt.id), bolt.age, grown, his);
    // A patch of light on the ground tells where the bolt really is.
    marks.glow(x, z, bolt.radius * 3.4, his ? COLORS.soul : COLORS.hostile, 0.42, 0.16);
  };

  return {
    name: 'vfx.bolts',
    onEvent(event) {
      if (event.type === 'shoot') shot(event);
      else if (event.type === 'projectileEnd') fizzle(event);
    },
    update(frame, sim) {
      const { projectiles, returned } = sim;
      for (const bolt of projectiles) draw(bolt, frame.foeAlpha, 0);
      for (const bolt of returned) draw(bolt, frame.alpha, 1);
      if (flags.savage && sim.workshop) for (const plate of sim.workshop.shards) sherd(plate, frame.foeAlpha);
      embers += projectiles.length * EMBERS * clock.dt;
      for (; embers >= 1 && projectiles.length; embers--) {
        const bolt = projectiles[Math.floor(Math.random() * projectiles.length)];
        const { x, y, z } = seenAt(bolt, frame.foeAlpha, false, ctx.giant, at);
        sparks.burst(EMBER, 1, x - bolt.vx * 0.03, y, z - bolt.vz * 0.03, 0, 0, 0, COLORS.hostile);
      }
      if (!projectiles.length) embers = 0;
      flashes = FLASHES;
      batch.flush();
    },
    dispose() {
      batch.dispose();
    },
  };
}
