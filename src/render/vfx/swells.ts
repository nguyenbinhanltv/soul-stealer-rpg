/**
 * How far a ring will run that a blow is about to send out. Around what is painted for the blow stands a broken line where the ring ends,
 * and heads of arrows run out to it from the edge of the sign. The line stays until the ring has come there.
 */
import { PlaneGeometry } from 'three';
import { swellOf } from '../../engine/swells';
import { TICK } from '../../game/config';
import type { SceneSystem } from '../contracts';
import { LiveBatch } from './batch';
import type { Kit } from './kit';
import { clamp01 } from './math';
import { COLORS, effectMaterial, ORDER } from './shading';

/** At most so many at once. */
const MOST = 5;
/** Half the width of a ring and the toes of whoever stands there: outside of the line it does not touch him. */
const BEYOND = 0.55;
/** Metres from the line at which he is told. Whoever is further away has nothing to do with it. */
const NEAR = 4;
/** Where nothing else is painted the arrows stand around a place of this radius. */
const BARE = 1;
/** Two are at the same place if they are as close as this. */
const SAME = 0.5;

const VERTEX = /* glsl */ `
attribute vec4 aPlace; // x, z, radius of the sign, radius of the line
attribute vec4 aState; // presence, that of the arrows, seconds it has been there, share of the wind-up
varying vec2 vAt;
varying vec4 vPlace;
varying vec4 vState;
void main() {
  float r = aPlace.w + 0.2;
  vAt = position.xy * 2.0 * r;
  vPlace = aPlace;
  vState = aState;
  gl_Position = projectionMatrix * viewMatrix * vec4(aPlace.x + vAt.x, 0.05, aPlace.y - vAt.y, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec4 vPlace;
varying vec4 vState;
uniform vec3 uTint;
uniform vec2 uSnow;
void main() {
  float l = length(vAt);
  float px = max(fwidth(l), 1e-4);
  float turn = atan(vAt.x, -vAt.y) / 6.28318 + 0.5;

  // Dashes of much the same length on every line, and a dark edge that keeps them readable on snow.
  float r = vPlace.w;
  float many = floor(6.28318 * r / 1.15);
  float piece = abs(fract(turn * many) - 0.5) * 6.28318 * r / many;
  float d = max(abs(l - r) - 0.04, piece - 0.34);
  float dash = 1.0 - smoothstep(-px, px, d);
  float edge = 1.0 - smoothstep(0.0, 0.07 + px, d);

  // Eight heads of arrows run from the rim of the sign out to the line, as the ring will.
  float eighth = abs(fract(turn * 8.0) - 0.5) * 0.785398;
  vec2 q = l * vec2(cos(eighth), sin(eighth));
  float way = fract(vState.z * 1.25);
  float tip = mix(vPlace.z + 0.45, r - 0.25, way);
  float a = max(abs(tip - q.x - q.y * 0.8) - 0.10, q.y - 0.42);
  float shown = vState.y * smoothstep(0.0, 0.12, way) * (1.0 - smoothstep(0.82, 1.0, way));
  float arrow = (1.0 - smoothstep(-px, px, a)) * shown;
  float rim = (1.0 - smoothstep(0.0, 0.07 + px, a)) * shown;

  float warm = 0.62 + 0.38 * vState.w;
  float line = max(dash * warm, arrow);
  float cover = max(edge * 0.5 * warm, rim * 0.55);
  paint(uTint * line * (0.85 + 0.25 * vState.w) * vState.x, max(line * (0.75 + 0.2 * uSnow.y), cover) * vState.x);
}
`;

export function createSwells(kit: Kit): SceneSystem {
  const { ctx, clock, uniforms } = kit;
  const batch = new LiveBatch(ctx.scene, {
    name: 'swells',
    shape: new PlaneGeometry(1, 1),
    material: effectMaterial('swells', { uNoise: uniforms.uNoise, uSnow: ctx.env.uniforms.uSnow, uTint: { value: COLORS.hostile } }, VERTEX, FRAGMENT),
    layout: { aPlace: 4, aState: 4 },
    capacity: MOST,
    kept: 0,
    order: ORDER.telegraph,
  });
  /** `of` is the sign it goes with; `runs`: the blow has landed, and the ring is on its way. */
  const marks = Array.from({ length: MOST }, () => ({ of: 0, x: 0, z: 0, within: 0, reach: 0, age: 0, wound: 0, presence: 0, arrows: 0, told: false, runs: false }));

  return {
    name: 'vfx.swells',
    onEvent(event) {
      if (event.type === 'runStart') for (const mark of marks) mark.of = mark.presence = mark.arrows = 0;
    },
    update(frame, sim) {
      const { dt } = clock;
      const { player, enemies, shockwaves, telegraphs, wave } = sim;
      for (const mark of marks) mark.told = false;
      for (const sign of telegraphs) {
        const swell = swellOf(sign, enemies.find(({ id }) => id === sign.ownerId), wave.number);
        if (!swell || Math.hypot(player.x - swell.x, player.z - swell.z) > swell.reach + NEAR) continue;
        let mark = marks.find(({ of }) => of === sign.id);
        if (!mark) {
          mark = marks.find(({ of }) => of === 0);
          if (!mark) continue;
          Object.assign(mark, { of: sign.id, age: 0, runs: false });
        }
        Object.assign(mark, swell, { within: swell.within || BARE, told: true });
        mark.wound = clamp01((sign.time - TICK * (1 - frame.foeAlpha)) / sign.duration);
      }
      for (const mark of marks) {
        if (mark.of === 0) continue;
        mark.runs = !mark.told && shockwaves.some(({ hostile, x, z }) => hostile && Math.hypot(x - mark.x, z - mark.z) < SAME);
        mark.presence = clamp01(mark.presence + (mark.told || mark.runs ? dt / 0.14 : -dt / 0.16));
        mark.arrows = clamp01(mark.arrows + (mark.told ? dt / 0.14 : -dt / 0.1));
        if (mark.presence === 0) {
          mark.of = 0;
          continue;
        }
        mark.age += dt;
        const { data } = batch;
        let i = batch.next();
        data[i++] = mark.x;
        data[i++] = mark.z;
        data[i++] = mark.within;
        data[i++] = mark.reach + BEYOND;
        data[i++] = mark.presence;
        data[i++] = mark.arrows;
        data[i++] = mark.age;
        data[i++] = mark.wound;
      }
      batch.flush();
    },
    dispose() {
      batch.dispose();
    },
  };
}
