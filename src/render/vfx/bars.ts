/** Slim health bars over elites and gates, and over others that were struck a moment ago. A boss has one in the interface. */
import { Color, PlaneGeometry } from 'three';
import { isBoss } from '../../game/config';
import type { SceneSystem } from '../contracts';
import { TRAIT_COLORS } from '../palette';
import { LiveBatch } from './batch';
import type { Kit } from './kit';
import { clamp01, smooth } from './math';
import { effectMaterial, ORDER } from './shading';

const MAX_BARS = 40;
/** Seconds a bar stays after the last blow, and how long it takes to leave. */
const LINGER = 2.2;
const LEAVE = 0.45;
/** What is left of the health of ordinary enemies. Elites show the colour of their trait instead. */
const IVORY = new Color(0.96, 0.9, 0.82);
/** Height as a share of the view height. */
const THICKNESS = 0.0088;

const VERTEX = /* glsl */ `
attribute vec4 aPlace;  // world position, half width in metres
attribute vec4 aState;  // health, what it was, opacity, thickness
attribute vec3 aFill;
uniform float uSpan;
varying vec2 vAt;       // pixels from the lower left corner
varying vec2 vSize;
varying vec3 vState;
varying vec3 vFill;
uniform float uPixel;
void main() {
  vec4 c = viewMatrix * vec4(aPlace.xyz, 1.0);
  float pixel = -c.z * uPixel;
  vec2 half_ = vec2(aPlace.w, -c.z * uSpan * aState.w * 0.5) + pixel;
  c.xy += position.xy * 2.0 * half_;
  vSize = half_ * 2.0 / pixel;
  vAt = uv * vSize;
  vState = aState.xyz;
  vFill = aFill;
  gl_Position = projectionMatrix * c;
}
`;

const FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec2 vSize;
varying vec3 vState;
varying vec3 vFill;
void main() {
  // One pixel of dark frame, then the channel.
  vec2 edge = min(vAt, vSize - vAt);
  float inner = smoothstep(0.8, 1.6, min(edge.x, edge.y));
  float frame = smoothstep(0.0, 0.8, min(edge.x, edge.y));
  float u = (vAt.x - 1.2) / (vSize.x - 2.4);
  float px = 1.0 / vSize.x;
  float full = 1.0 - smoothstep(vState.x - px, vState.x + px, u);
  float was = 1.0 - smoothstep(vState.y - px, vState.y + px, u);
  float sheen = 0.82 + 0.18 * smoothstep(0.3, 0.75, vAt.y / vSize.y);
  vec3 c = vec3(0.020, 0.024, 0.032);
  c = mix(c, vec3(1.0, 0.13, 0.05), was * inner);
  c = mix(c, vFill * sheen, full * inner);
  float cover = frame * mix(0.72, 1.0, max(full, was) * inner) * vState.z;
  paint(c * cover, cover);
}
`;

interface Bar {
  id: number;
  seen: boolean;
  health: number;
  /** Trails behind `health`, so the loss of a blow can be read. */
  was: number;
  struck: number;
  opacity: number;
}

export function createBars(kit: Kit): SceneSystem {
  const { ctx, clock, uniforms } = kit;
  const span = { value: 0.5 };
  const batch = new LiveBatch(ctx.scene, {
    name: 'bars',
    shape: new PlaneGeometry(1, 1),
    material: effectMaterial('bars', { uNoise: uniforms.uNoise, uPixel: uniforms.uPixel, uSpan: span }, VERTEX, FRAGMENT, { depthTest: false }),
    layout: { aPlace: 4, aState: 4, aFill: 3 },
    capacity: MAX_BARS,
    order: ORDER.bar,
  });
  const bars: Bar[] = Array.from({ length: MAX_BARS }, () => ({ id: 0, seen: false, health: 1, was: 1, struck: -10, opacity: 0 }));

  const barOf = (id: number): Bar | null => {
    let free: Bar | null = null;
    for (const bar of bars) {
      if (bar.id === id) return bar;
      if (!bar.id && !free) free = bar;
    }
    if (free) Object.assign(free, { id, health: 1, was: 1, struck: -10, opacity: 0 });
    return free;
  };

  return {
    name: 'vfx.bars',
    update(frame, sim) {
      const { now, dt } = clock;
      span.value = 2 * Math.tan((ctx.camera.fov * Math.PI) / 360);
      const { data } = batch;
      for (const bar of bars) bar.seen = false;
      for (const enemy of sim.enemies) {
        if (isBoss(enemy)) continue;
        const bar = barOf(enemy.id);
        if (!bar) continue;
        bar.seen = true;
        const health = clamp01(enemy.hp / enemy.maxHp);
        if (health < bar.health - 1e-4) bar.struck = now;
        bar.health = health;
        // The loss hangs for a beat, then drains.
        if (now - bar.struck > 0.18) bar.was += (health - bar.was) * (1 - Math.exp(-9 * dt));
        bar.was = Math.max(bar.was, health);
        const since = now - bar.struck;
        const marked = (enemy.trait !== null || enemy.kind === 'gate') && sim.phase !== 'gallery';
        const lasts = marked && health > 0 && enemy.anim !== 'spawn' && enemy.anim !== 'slip';
        const want = lasts ? 1 : health > 0 && health < 1 ? 1 - smooth(LINGER, LINGER + LEAVE, since) : 0;
        bar.opacity += (want - bar.opacity) * (1 - Math.exp(-(want > bar.opacity ? 30 : 14) * dt));
        if (bar.opacity < 0.01) continue;
        let i = batch.next();
        data[i++] = enemy.px + (enemy.x - enemy.px) * frame.foeAlpha;
        data[i++] = enemy.py + (enemy.y - enemy.py) * frame.foeAlpha + enemy.height + (enemy.kind === 'gate' ? 0.85 : 0.3);
        data[i++] = enemy.pz + (enemy.z - enemy.pz) * frame.foeAlpha;
        data[i++] = 0.3 + enemy.radius * 0.42;
        data[i++] = health;
        data[i++] = bar.was;
        data[i++] = bar.opacity;
        data[i++] = THICKNESS * (marked ? 1.35 : 1);
        const fill = enemy.trait ? TRAIT_COLORS[enemy.trait] : IVORY;
        data[i++] = fill.r;
        data[i++] = fill.g;
        data[i++] = fill.b;
      }
      for (const bar of bars) if (!bar.seen) bar.id = 0;
      batch.flush();
    },
    dispose() {
      batch.dispose();
    },
  };
}
