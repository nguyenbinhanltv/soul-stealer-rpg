/**
 * Kim Chung, the bell of light. It closes from the lip upwards, and once it
 * could take a blow its whole outline shimmers around him. When one lands the
 * bell shows, engraved like the bronze ones in the temples, and the blow runs
 * round it until it falls apart.
 */
import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { bellClosed } from '../../game/formation';
import type { GameEvent } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { TIER_COLORS } from '../palette';
import { LiveBatch } from './batch';
import type { Kit } from './kit';
import { COLORS, effectMaterial, ORDER } from './shading';
import type { SparkRecipe } from './sparks';

type Ring = Extract<GameEvent, { type: 'bellRing' }>;

/** Height at which a blow strikes it, in metres. */
const STRUCK = 1.15;

const VERTEX = /* glsl */ `
attribute vec4 aPlace; // x, z, how much of it stands, how much has fallen apart
attribute vec4 aBlow;  // unit vector towards whoever struck, seconds since, brightness of the blow
attribute vec4 aTint;  // rgb, brightness at rest
varying vec3 vAt;      // turn, height in metres, share of the way up
varying float vEdge;
varying float vFar;    // metres along the bell from where it was struck
varying vec4 vPlace;
varying vec2 vBlow;
varying vec4 vTint;

// Radius and height of the bell: a wide lip, a waist, a round shoulder.
vec2 outline(float v) {
  float wall = min(v / 0.74, 1.0);
  float dome = max(0.0, (v - 0.74) / 0.26) * 1.5708;
  float radius = 1.16 + 0.34 * (1.0 - wall) + 0.36 * pow(1.0 - wall, 5.0);
  return vec2(radius * cos(dome), 1.86 * wall + 0.62 * sin(dome));
}

void main() {
  float a = position.x * 6.28318;
  float v = position.y;
  vec2 here = outline(v);
  vec2 next = outline(min(v + 0.01, 1.0)) - outline(v - 0.01);
  vec2 way = vec2(sin(a), cos(a));
  // It trembles as bells do: two opposite sides swing out while the others swing in.
  float age = aBlow.z;
  float ringing = aBlow.w * exp(-age * 5.0);
  float side = dot(way, aBlow.xy);
  here.x += ringing * (0.07 * (2.0 * side * side - 1.0) * cos(age * 70.0) + 0.05 * exp(-age * 9.0)) * (1.0 - 0.7 * v);
  vec3 world = vec3(aPlace.x + way.x * here.x, here.y + 0.03, aPlace.y + way.y * here.x);
  vec3 normal = normalize(vec3(way.x * next.y, -next.x, way.y * next.y));
  vEdge = 1.0 - abs(dot(normal, normalize(cameraPosition - world)));
  vFar = length(vec2(acos(clamp(side, -1.0, 1.0)) * here.x, here.y - ${STRUCK.toFixed(2)}));
  vAt = vec3(position.x, here.y, v);
  vPlace = aPlace;
  vBlow = aBlow.zw;
  vTint = aTint;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform float uNow;
varying vec3 vAt;
varying float vEdge;
varying float vFar;
varying vec4 vPlace;
varying vec2 vBlow;
varying vec4 vTint;

float line(float at, float place, float half_) {
  float px = fwidth(at);
  return 1.0 - smoothstep(half_, half_ + px * 1.5, abs(at - place));
}

void main() {
  float up = vAt.z;
  float stands = vPlace.z;
  vec3 tint = vTint.rgb;
  vec3 hot = kindle(tint);

  // It closes from the lip upwards.
  float front = stands * 1.15;
  float closed = 1.0 - smoothstep(front - 0.12, front, up);
  float closing = closed * smoothstep(front - 0.3, front - 0.1, up) * step(stands, 0.98);

  // What is cast on it: bands round the lip, the waist and the shoulder, four ribs, and a boss where they cross.
  float bands = max(max(line(up, 0.035, 0.012), line(up, 0.105, 0.005)), max(max(line(up, 0.34, 0.006), line(up, 0.39, 0.006)), max(line(up, 0.70, 0.006), line(up, 0.735, 0.009))));
  float quarter = fract(vAt.x * 4.0 + 0.5) - 0.5;
  float inside = step(0.105, up) * step(up, 0.735);
  float ribs = max(line(quarter, 0.035, 0.009), line(quarter, -0.035, 0.009)) * inside;
  float boss = length(vec2(quarter * 2.0, (up - 0.365) * 2.9));
  float px = fwidth(boss);
  float bosses = max(1.0 - smoothstep(0.075, 0.075 + px * 1.5, boss), 1.0 - smoothstep(0.012, 0.012 + px * 1.5, abs(boss - 0.13)));
  float cast_ = max(max(bands, ribs), bosses);

  float n = spread(texture2D(uNoise, vec2(vAt.x * 3.0 + uNow * 0.02, vAt.y * 0.35 - uNow * 0.10)).r);
  float edge = pow(saturate(vEdge), 3.0);

  // At rest only its outline, and a gleam that wanders over what is cast on it.
  float rest = vTint.a * closed * (edge * (0.45 + 0.55 * n) + cast_ * (0.10 + 0.5 * edge) * smoothstep(0.45, 0.95, n) + closing);

  // The blow runs round it and meets itself on the far side.
  float age = vBlow.x;
  float blow = vBlow.y;
  float off = (vFar - age * 15.0) / (0.22 + age * 0.9);
  float wave = exp(-off * off) * exp(-age * 4.5);
  float strike = exp(-vFar * vFar * 3.5) * exp(-age * 9.0);
  float lit = blow * exp(-age * 4.0) * smoothstep(-0.1, 0.25, age * 15.0 - vFar + 0.4);
  float gone = smoothstep(vPlace.w * 1.35 - 0.35, vPlace.w * 1.35, n * 0.7 + 0.3 * (1.0 - up));

  vec3 light = tint * (rest + lit * gone * (0.10 + edge * 1.1 + cast_ * 0.9)) + hot * (rest * closing * 0.6 + blow * gone * (wave * (0.35 + 0.65 * n + cast_) + strike * 2.2) + lit * gone * cast_ * edge * 0.6);
  float cover = saturate(rest * 0.45 + lit * gone * (0.10 + cast_ * 0.4 + edge * 0.35) + blow * gone * (wave * 0.4 + strike * 0.6));
  if (cover + light.g < 0.002) discard;
  paint(light, cover);
}
`;

/** Seconds a struck bell takes to fall apart. */
const LIFE = 0.7;
/** How fast it opens when the blades leave. */
const OPENS = 7;
const REST = 0.34;

const NEEDLES: SparkRecipe = { kind: 'spark', life: [0.14, 0.32], size: [0.05, 0.1], speed: [8, 19], spread: 0.34, lift: [-0.5, 2.5], scatter: 0.1, drag: 5, gravity: 7, glow: 2.6, cover: 0.5 };
const MOTES: SparkRecipe = { kind: 'mote', life: [0.4, 1], size: [0.03, 0.06], speed: [1.2, 3.4], spread: 0.5, lift: [0.3, 1.6], scatter: 0.3, drag: 1.8, gravity: -0.3, glow: 2, cover: 0.35 };

const AROUND = 72;
const UP = [0, 0.04, 0.1, 0.2, 0.34, 0.5, 0.64, 0.74, 0.8, 0.86, 0.92, 0.97, 1];

function shell(): BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  const row = UP.length;
  for (let i = 0; i <= AROUND; i++) {
    for (const v of UP) position.push(i / AROUND, v, 0);
    if (i === AROUND) break;
    for (let j = 0; j < row - 1; j++) {
      const k = i * row + j;
      index.push(k, k + row, k + 1, k + 1, k + row, k + row + 1);
    }
  }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(position, 3)).setIndex(index);
}

export function createBell(kit: Kit): SceneSystem {
  const { ctx, clock, uniforms, walls, marks, glints, sparks, debris, blades } = kit;
  const { anchors, env } = ctx;
  const batch = new LiveBatch(ctx.scene, {
    name: 'bell',
    shape: shell(),
    material: effectMaterial('bell', { uNoise: uniforms.uNoise, uNow: uniforms.uNow }, VERTEX, FRAGMENT),
    layout: { aPlace: 4, aBlow: 4, aTint: 4 },
    capacity: 1,
    order: ORDER.wall,
  });
  const tint = new Color().copy(COLORS.soul);
  const wanted = new Color();
  let stands = 0;
  let struckAt = -Infinity;
  let towardsX = 0;
  let towardsZ = 1;

  const ring = ({ x, z, dirX, dirZ, radius, bladeId }: Ring) => {
    const { now } = clock;
    struckAt = now;
    towardsX = -dirX;
    towardsZ = -dirZ;
    const wave = marks.add('ring', now, 0.5, x, z, radius);
    wave.from = 0.35;
    wave.line = 0.24;
    wave.tint.copy(tint);
    wave.power = 0.9;
    wave.cover = 0.35;
    const swell = walls.add('ripple', now, 0.5, x, 0, z);
    swell.from = 1.3;
    swell.to = radius;
    swell.width = 1;
    swell.height = 0.6;
    swell.tint.copy(tint);
    swell.power = 0.9;
    swell.cover = 0.4;

    // The blade that met the blow.
    const at = blades.find(bladeId)?.middle;
    const hitX = at ? at.x : x + towardsX * 1.4;
    const hitY = at ? at.y : STRUCK;
    const hitZ = at ? at.z : z + towardsZ * 1.4;
    const star = glints.add('star', now, 0.3, hitX, hitY, hitZ, 1.8);
    star.turn = 0.4;
    star.tint.copy(COLORS.slash);
    star.power = 1.5;
    star.pull = 1;
    star.cover = 0.5;
    sparks.burst(NEEDLES, 16, hitX, hitY, hitZ, towardsX, 0.15, towardsZ, COLORS.slash);
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const outX = Math.sin(angle);
      const outZ = Math.cos(angle);
      sparks.burst(MOTES, 2, x + outX * 1.5, 1, z + outZ * 1.5, outX, 0.2, outZ, tint);
    }
    debris.burst(16, x, z, 1.8, 5.6);
    env.flash(x, 1.3, z, tint, 1.7, 0.4, 7);
  };

  return {
    name: 'vfx.bell',
    onEvent(event) {
      if (event.type === 'bellRing') ring(event);
      else if (event.type === 'runStart') {
        stands = 0;
        struckAt = -Infinity;
      }
    },
    update(_frame, state) {
      const { dt, now } = clock;
      const closed = state.phase === 'playing' && state.player.action !== 'dead' ? bellClosed(state) : 0;
      stands = Math.max(closed, stands - OPENS * dt);
      let best = 1;
      for (const { tier } of state.blades) best = Math.max(best, tier);
      tint.lerp(wanted.copy(TIER_COLORS[best]).lerp(COLORS.soul, best === 1 ? 0.6 : 0.3), 1 - Math.exp(-4 * dt));
      const age = now - struckAt;
      const struck = age < LIFE;
      if (stands > 0 || struck) {
        const { x, z } = anchors.root;
        const { data } = batch;
        let i = batch.next();
        data[i++] = x;
        data[i++] = z;
        data[i++] = stands;
        data[i++] = struck ? age / LIFE : 1;
        data[i++] = towardsX;
        data[i++] = towardsZ;
        data[i++] = struck ? age : LIFE;
        data[i++] = struck ? 1 : 0;
        data[i++] = tint.r;
        data[i++] = tint.g;
        data[i++] = tint.b;
        data[i] = REST;
      }
      batch.flush();
    },
    dispose() {
      batch.dispose();
    },
  };
}
