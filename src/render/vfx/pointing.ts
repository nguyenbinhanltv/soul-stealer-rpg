/** Kiếm Chỉ: a small sword over whoever he has pointed at, and a thread of light to it from the blade that will come for them. */
import { PlaneGeometry, Vector3 } from 'three';
import { MAX_BLADES } from '../../game/config';
import type { EnemyState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { LiveBatch } from './batch';
import { writesInInk } from './blades';
import type { Kit } from './kit';
import { clamp01, easeOut, lerp } from './math';
import { COLORS, effectMaterial, ORDER } from './shading';

const VERTEX = /* glsl */ `
attribute vec4 aFrom;  // tip of the blade; 0 a thread, 1 a sign
attribute vec4 aTo;    // the sign; how high a thread arches, or how large a sign is
attribute vec3 aState; // how much of it is there, how fresh it is, steps aside
varying vec2 vAt;
varying vec3 vState;
varying float vSign;
varying float vLong;
vec4 along(float t) {
  vec3 p = mix(aFrom.xyz, aTo.xyz, t);
  p.y += aTo.w * 4.0 * t * (1.0 - t);
  return viewMatrix * vec4(p, 1.0);
}
void main() {
  float t = position.x + 0.5;
  vec4 c;
  if (aFrom.w > 0.5) {
    c = viewMatrix * vec4(aTo.xyz, 1.0);
    vAt = position.xy * 2.0;
    c.xy += vAt * aTo.w + vec2(aState.z * aTo.w * 1.7, 0.0);
  } else {
    // It grows from the blade to the foe.
    t *= aState.x;
    c = along(t);
    vec4 d = along(min(t + 0.02, 1.02)) - along(t - 0.02);
    vec2 way = normalize(d.xy + vec2(1e-5, 0.0));
    c.xy += vec2(-way.y, way.x) * position.y * 0.09;
    vAt = vec2(t, position.y * 2.0);
  }
  vState = aState;
  vSign = aFrom.w;
  vLong = distance(aFrom.xyz, aTo.xyz);
  gl_Position = projectionMatrix * c;
}
`;

const FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec3 vState;
varying float vSign;
varying float vLong;
uniform vec3 uTint;
uniform float uNow;
void main() {
  if (vSign < 0.5) {
    float core = 1.0 - smoothstep(0.08, 0.34, abs(vAt.y));
    float glow = 1.0 - smoothstep(0.0, 1.0, abs(vAt.y));
    // Beads run along it to the foe.
    float bead = pow(0.5 + 0.5 * sin((vAt.x * vLong * 1.1 - uNow * 3.4) * 6.28318), 10.0);
    float ends = smoothstep(0.0, 0.08, vAt.x) * mix(0.45, 1.0, vAt.x);
    vec3 light = uTint * (core * (0.5 + 1.5 * bead + 1.6 * vState.y) + glow * glow * (0.14 + 0.35 * bead));
    paint(light * ends, (core * 0.32 + glow * 0.1) * ends);
    return;
  }
  vec2 p = vAt;
  float px = fwidth(p.y);
  // The sword, point down: blade, guard, grip.
  float down = clamp((0.34 - p.y) / 1.22, 0.0, 1.0);
  float wide = 0.105 * (1.0 - smoothstep(0.72, 1.0, down));
  float blade = (1.0 - smoothstep(wide - px, wide + px, abs(p.x))) * step(p.y, 0.34) * step(-0.88, p.y);
  float guard = (1.0 - smoothstep(0.30, 0.30 + px * 2.0, abs(p.x))) * (1.0 - smoothstep(0.045, 0.045 + px * 1.5, abs(p.y - 0.38)));
  float grip = (1.0 - smoothstep(0.05, 0.05 + px * 1.5, abs(p.x))) * step(0.38, p.y) * (1.0 - smoothstep(0.76, 0.76 + px * 2.0, p.y));
  float sword = max(max(blade, guard), grip);
  // A ring that is open where the point goes through.
  float l = length(p - vec2(0.0, 0.04));
  float open = smoothstep(0.16, 0.30, abs(p.x) + step(0.0, p.y));
  float ring = (1.0 - smoothstep(0.03, 0.03 + px * 1.6, abs(l - 0.72))) * open;
  float line = max(sword, ring * 0.85);
  float shade = max(line, max(1.0 - smoothstep(wide, wide + 0.16, abs(p.x)), 1.0 - smoothstep(0.0, 0.15, abs(l - 0.72))) * step(abs(p.y), 0.95) * 0.4);
  vec3 light = mix(uTint, vec3(1.0), 0.45 + 0.5 * vState.y) * line * (1.25 + 2.2 * vState.y);
  paint(light * vState.x, shade * 0.8 * vState.x);
}
`;

/** Half the height of a sign, in metres, and how far above the head it floats: clear of the bar for health. */
const SIZE = 0.34;
const ABOVE = 0.7;
/** How far up the screen a sign may stand, from -1 to 1. A foe at the far edge wears it lower. */
const TOP = 0.84;
/** Seconds in which a thread reaches out and a sign settles. */
const REACH = 0.11;
const SETTLE = 0.22;
/** Metres a thread arches for every metre of its length. */
const ARCH = 0.07;

interface Mark {
  targetId: number;
  born: number;
}

export function createPointing(kit: Kit): SceneSystem {
  const { ctx, clock, uniforms, blades, glints } = kit;
  const batch = new LiveBatch(ctx.scene, {
    name: 'pointing',
    shape: new PlaneGeometry(1, 1, 16, 1),
    material: effectMaterial('pointing', { uNoise: uniforms.uNoise, uNow: uniforms.uNow, uTint: { value: COLORS.soul } }, VERTEX, FRAGMENT),
    layout: { aFrom: 4, aTo: 4, aState: 3 },
    capacity: MAX_BLADES * 2,
    order: ORDER.glint,
  });
  /** By blade. */
  const marks = new Map<number, Mark>();
  const at = new Vector3();
  /** Two fingers throw it there. */
  let thrown = false;

  const seen = new Vector3();
  const heightOnScreen = (y: number) => seen.set(at.x, y, at.z).project(ctx.camera).y;

  const place = (enemy: EnemyState, alpha: number) => {
    const floor = enemy.py + (enemy.y - enemy.py) * alpha;
    const above = floor + enemy.height + ABOVE;
    at.set(enemy.px + (enemy.x - enemy.px) * alpha, above, enemy.pz + (enemy.z - enemy.pz) * alpha);
    const top = heightOnScreen(above);
    if (top <= TOP) return;
    const bottom = heightOnScreen(floor);
    at.y = lerp(floor, above, clamp01((TOP - bottom) / Math.max(1e-3, top - bottom)));
  };

  return {
    name: 'vfx.pointing',
    onEvent(event) {
      if (event.type === 'mark') thrown = true;
      else if (event.type === 'runStart') marks.clear();
      else if (event.type === 'markStruck') {
        // The bite of a dragon says it all, see bites.ts.
        const pose = blades.find(event.bladeId);
        if (pose && writesInInk(pose)) return;
        const ring = glints.add('ring', clock.now, 0.3, event.x, Math.max(0.9, event.y), event.z, 1.25);
        ring.tint.copy(COLORS.soul);
        ring.power = 1.5;
        const star = glints.add('star', clock.now, 0.2, event.x, Math.max(0.9, event.y), event.z, 1.5);
        star.tint.copy(COLORS.slash);
        star.turn = Math.PI / 4;
        star.power = 1.3;
      }
    },
    update(frame, sim) {
      const { now } = clock;
      const { data } = batch;
      const { handL } = ctx.anchors;
      if (sim.player.action === 'point') glints.draw('halo', handL, 0.2, 0, COLORS.soul, 1.1, 0.1, 0.3);
      for (const { id, markId } of sim.blades) {
        const enemy = markId ? sim.enemies.find((other) => other.id === markId) : undefined;
        const pose = blades.find(id);
        if (!enemy || !pose) {
          marks.delete(id);
          continue;
        }
        let mark = marks.get(id);
        if (mark?.targetId !== markId) {
          mark = { targetId: markId, born: now };
          marks.set(id, mark);
        }
        // Several on one foe stand side by side.
        let before = 0;
        let count = 0;
        for (const other of sim.blades) {
          if (other.markId !== markId) continue;
          if (other.id === id) before = count;
          count++;
        }
        place(enemy, frame.foeAlpha);
        const age = now - mark.born;
        if (thrown && age === 0) {
          thrown = false;
          const flash = glints.add('comet', now, 0.16, handL.x, handL.y, handL.z, 0.05);
          flash.to.copy(at);
          flash.tint.copy(COLORS.slash);
          flash.power = 1.6;
        }
        const fresh = Math.exp(-7 * age);
        const settled = easeOut(age / SETTLE);
        let i = batch.next();
        data[i++] = pose.tip.x;
        data[i++] = pose.tip.y;
        data[i++] = pose.tip.z;
        data[i++] = 0;
        data[i++] = at.x;
        data[i++] = at.y - 0.3;
        data[i++] = at.z;
        data[i++] = pose.phase === 'aim' ? ARCH * pose.tip.distanceTo(at) : 0;
        data[i++] = clamp01(age / REACH);
        data[i++] = fresh;
        data[i++] = 0;
        i = batch.next();
        data[i++] = 0;
        data[i++] = 0;
        data[i++] = 0;
        data[i++] = 1;
        data[i++] = at.x;
        data[i++] = at.y;
        data[i++] = at.z;
        data[i++] = SIZE * (1 + 1.1 * (1 - settled));
        data[i++] = clamp01(age / 0.08);
        data[i++] = fresh;
        data[i++] = before - (count - 1) / 2;
      }
      thrown = false;
      batch.flush();
    },
    dispose() {
      batch.dispose();
    },
  };
}
