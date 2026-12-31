/** The mark around whoever is out of breath after his blow, or reels: just then every blow does a third more to him. */
import { Color, PlaneGeometry } from 'three';
import { isBoss } from '../../game/config';
import { isHittable } from '../../game/enemies/common';
import type { Enemy } from '../../game/world';
import type { EnemyKind, EnemyState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { LiveBatch } from './batch';
import type { Kit } from './kit';
import { clamp01 } from './math';
import { effectMaterial, ORDER } from './shading';

/** At most so many at once; nobody could go for more. */
const MOST = 5;
/** Around the mark of the blades, which has 1.3 radii and 0.32 m. */
const AROUND = { radii: 1.3, more: 0.62 };
/** Neither the colour of a warning nor that of a soul or a shield. */
const LIGHT = new Color(1.1, 1.08, 1);
const PANTS: ReadonlySet<EnemyKind> = new Set<EnemyKind>(['kasa', 'rival', 'dragon', 'giant', 'fox']);

/** Whether blows do more to this one just now, as `isOpen` in the rules has it. The doors of a gate show it themselves, and whoever kneels waits for something else. */
export const isWinded = (enemy: Readonly<EnemyState>): boolean =>
  ((enemy.anim === 'stagger' && isBoss(enemy)) || (enemy.anim === 'recover' && PANTS.has(enemy.kind))) && isHittable(enemy as Enemy);

const VERTEX = /* glsl */ `
attribute vec4 aPlace; // x, z, radius, share of the time that is left
attribute vec3 aState; // presence, flash, beat
varying vec2 vAt;
varying vec4 vPlace;
varying vec3 vState;
void main() {
  float r = aPlace.z + 0.75;
  vAt = position.xy * 2.0 * r;
  vPlace = aPlace;
  vState = aState;
  gl_Position = projectionMatrix * viewMatrix * vec4(aPlace.x + vAt.x, 0.055, aPlace.y - vAt.y, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec4 vPlace;
varying vec3 vState;
uniform vec3 uTint;
void main() {
  float r = vPlace.z;
  float l = length(vAt);
  float px = fwidth(l);
  // What is left of the time runs down on both sides at once and meets in front, where the eye is.
  float side = abs(atan(vAt.x, -vAt.y)) / 3.14159;
  float left = 1.0 - smoothstep(vPlace.w - 0.004, vPlace.w + 0.012, side);
  float d = abs(l - r);
  float ring = (1.0 - smoothstep(0.035, 0.035 + px, d)) * left;

  // Four heads of arrows on the slants point at him, and knock with every beat and every blow.
  vec2 q = abs(vAt);
  vec2 turned = vec2(q.x + q.y, abs(q.x - q.y)) * 0.70711;
  float at = r + 0.2 + 0.24 * vState.z - 0.16 * vState.y;
  float along = turned.x - at;
  float arrow = step(0.0, along) * step(turned.y, 0.30) * (1.0 - smoothstep(0.075, 0.075 + px, abs(along - turned.y * 0.85 - 0.045)));

  float line = max(ring, arrow);
  float near = max((1.0 - smoothstep(0.035, 0.13, d)) * left, arrow);
  float glow = exp(-d * 5.0) * left * (0.10 + 0.5 * vState.y);
  paint(uTint * (line * (1.0 + 1.3 * vState.y) + glow) * vState.x, max(line, near * 0.6) * 0.85 * vState.x);
}
`;

export function createWinded(kit: Kit): SceneSystem {
  const { ctx, clock, uniforms } = kit;
  const batch = new LiveBatch(ctx.scene, {
    name: 'winded',
    shape: new PlaneGeometry(1, 1),
    material: effectMaterial('winded', { uNoise: uniforms.uNoise, uTint: { value: LIGHT } }, VERTEX, FRAGMENT),
    layout: { aPlace: 4, aState: 3 },
    capacity: MOST,
    kept: 0,
    order: ORDER.reticle,
  });
  const marks = Array.from({ length: MOST }, () => ({ of: 0, x: 0, z: 0, radius: 1, left: 0, age: 0, presence: 0, flash: 0, open: false }));

  return {
    name: 'vfx.winded',
    onEvent(event) {
      if (event.type === 'runStart') for (const mark of marks) mark.of = mark.presence = 0;
      else if (event.type === 'hit') for (const mark of marks) if (mark.open && mark.of === event.enemyId) mark.flash = 1;
    },
    update(frame, sim) {
      const { dt } = clock;
      for (const mark of marks) mark.open = false;
      for (const enemy of sim.enemies) {
        if (!isWinded(enemy)) continue;
        let mark = marks.find(({ of }) => of === enemy.id);
        if (!mark) {
          mark = marks.find(({ presence }) => presence === 0);
          if (!mark) continue;
          Object.assign(mark, { of: enemy.id, age: 0, flash: 0 });
        }
        mark.open = true;
        mark.x = enemy.px + (enemy.x - enemy.px) * frame.foeAlpha;
        mark.z = enemy.pz + (enemy.z - enemy.pz) * frame.foeAlpha;
        mark.radius = enemy.radius * AROUND.radii + AROUND.more;
        mark.left = clamp01(1 - enemy.animTime / enemy.animDuration);
      }
      for (const mark of marks) {
        mark.presence = clamp01(mark.presence + (mark.open ? dt / 0.1 : -dt / 0.14));
        if (mark.presence === 0) {
          mark.of = 0;
          continue;
        }
        mark.age += dt;
        mark.flash *= Math.exp(-9 * dt);
        const { data } = batch;
        let i = batch.next();
        data[i++] = mark.x;
        data[i++] = mark.z;
        // It closes in on him as it appears, and lets go of him at the end.
        data[i++] = mark.radius * (1 + 0.45 * (1 - mark.presence) ** 2);
        data[i++] = mark.left;
        data[i++] = mark.presence;
        data[i++] = mark.flash;
        data[i++] = 0.5 + 0.5 * Math.cos(mark.age * 13);
      }
      batch.flush();
    },
    dispose() {
      batch.dispose();
    },
  };
}
