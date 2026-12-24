/** The mark under the enemy the blades are aimed at. */
import { PlaneGeometry } from 'three';
import { isBoss } from '../../game/config';
import type { SceneSystem } from '../contracts';
import { LiveBatch } from './batch';
import type { Kit } from './kit';
import { clamp01, lerp } from './math';
import { COLORS, effectMaterial, ORDER } from './shading';

const VERTEX = /* glsl */ `
attribute vec4 aPlace; // x, z, radius, turn
attribute vec3 aState; // presence, flash, tightness
varying vec2 vAt;
varying vec4 vPlace;
varying vec3 vState;
void main() {
  float r = aPlace.z * 1.35;
  vAt = position.xy * 2.0 * r;
  vPlace = aPlace;
  vState = aState;
  gl_Position = projectionMatrix * viewMatrix * vec4(aPlace.x + vAt.x, 0.05, aPlace.y - vAt.y, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec4 vPlace;
varying vec3 vState;
uniform vec3 uTint;
const float TURN = 6.28318;
void main() {
  float r = vPlace.z;
  float l = length(vAt);
  float a = atan(vAt.y, vAt.x);
  float px = fwidth(l);

  // Three slim arcs turn one way, a finer dashed ring the other.
  float part = abs(fract((a + vPlace.w) / TURN * 3.0) - 0.5) * 2.0;
  float taper = (1.0 - smoothstep(0.52, 0.80, part));
  float wide = 0.008 + 0.017 * taper;
  float arcs = (1.0 - smoothstep(wide - px * 0.5, wide + px, abs(l - r))) * step(part, 0.80);
  float dash = step(0.5, fract((a - vPlace.w * 1.6) / TURN * 24.0));
  float ring = (1.0 - smoothstep(0.004, 0.006 + px, abs(l - r * 0.84))) * dash * 0.55;

  // Points between the arcs, aimed at the middle; they move in as the blades leave.
  float gap = (fract((a + vPlace.w) / TURN * 3.0 + 0.5) - 0.5) * TURN / 3.0;
  float start = r * mix(1.02, 0.90, vState.z);
  float inward = (l - start) / (r * 0.26);
  float point = step(0.0, inward) * step(inward, 1.0) * (1.0 - smoothstep(0.036 * inward, 0.036 * inward + px, abs(gap) * l));

  float line = max(max(arcs, ring), point);
  float shade = max(line, (1.0 - smoothstep(wide, wide + 0.055, abs(l - r))) * step(part, 0.84) * 0.35);
  vec3 light = mix(uTint, vec3(1.0), 0.25 + 0.5 * vState.y) * line * (1.05 + 1.6 * vState.y);
  paint(light * vState.x, shade * 0.75 * vState.x);
}
`;

export function createLockOn(kit: Kit): SceneSystem {
  const { ctx, clock, uniforms } = kit;
  const batch = new LiveBatch(ctx.scene, {
    name: 'lockon',
    shape: new PlaneGeometry(1, 1),
    material: effectMaterial('lockon', { uNoise: uniforms.uNoise, uTint: { value: COLORS.soul } }, VERTEX, FRAGMENT),
    layout: { aPlace: 4, aState: 3 },
    capacity: 1,
    order: ORDER.reticle,
  });
  let target = 0;
  let x = 0;
  let z = 0;
  let radius = 1;
  let presence = 0;
  let turn = 0;
  /** 1 just after moving to another enemy, easing to 0. */
  let arriving = 0;
  let tight = 0;
  let flash = 0;

  return {
    name: 'vfx.lockon',
    onEvent(event) {
      if (event.type === 'volleyLaunch') flash = 1;
      else if (event.type === 'runStart') {
        target = 0;
        presence = 0;
      }
    },
    update(frame, sim) {
      const { dt } = clock;
      const ease = (rate: number) => 1 - Math.exp(-rate * dt);
      let enemy = null;
      // Nobody aims at a boss before it stands there.
      for (const e of sim.enemies) if (e.id === sim.lockId && !(e.anim === 'spawn' && isBoss(e))) enemy = e;
      if (enemy) {
        const ex = enemy.px + (enemy.x - enemy.px) * frame.foeAlpha;
        const ez = enemy.pz + (enemy.z - enemy.pz) * frame.foeAlpha;
        const want = enemy.radius * 1.3 + 0.32;
        if (target !== enemy.id) {
          arriving = 1;
          if (!target || presence < 0.05) {
            x = ex;
            z = ez;
            radius = want;
          }
          target = enemy.id;
        }
        // Glides over from the last target, then stays glued to this one.
        const follow = arriving > 0.02 ? ease(16) : 1;
        x += (ex - x) * follow;
        z += (ez - z) * follow;
        radius += (want - radius) * ease(14);
      } else target = 0;
      presence = clamp01(presence + (enemy ? dt / 0.12 : -dt / 0.18));
      arriving *= Math.exp(-9 * dt);
      const launched = sim.volley.phase === 'flying' || flash > 0.4;
      tight += ((launched ? 1 : 0) - tight) * ease(launched ? 22 : 5);
      flash *= Math.exp(-7 * dt);
      turn += dt * lerp(0.7, 2.4, tight);
      if (presence > 0) {
        const { data } = batch;
        let i = batch.next();
        data[i++] = x;
        data[i++] = z;
        data[i++] = radius * (1 + 0.55 * arriving - 0.17 * tight);
        data[i++] = turn;
        data[i++] = presence * (1 - 0.35 * arriving);
        data[i++] = flash;
        data[i++] = tight;
      }
      batch.flush();
    },
    dispose() {
      batch.dispose();
    },
  };
}
