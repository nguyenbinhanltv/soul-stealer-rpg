/** Water, fire and ice on the floor of a dungeon. Each has a shape of its own, so nobody has to know the colours:
 * arrowheads point where the water runs, teeth stand round a fire, and a star of cracks lies in the ice. */
import { PlaneGeometry, type IUniform, type Scene } from 'three';
import type { TelegraphState } from '../game/types';
import { HZ } from '../world/protocol';
import { flow, notice, type Ground } from '../world/runs';
import { LiveBatch } from './vfx/batch';
import { COLORS, effectMaterial, ORDER } from './vfx/shading';

const kinds = ['water', 'fire', 'ice'] as const;
/** More than a room ever holds. */
const most = 12;
const vertex = /* glsl */ `
attribute vec4 aPlace;  // x, z, facing, kind
attribute vec4 aSize;   // reach, width, speed, seed
attribute vec4 aState;  // seconds until it works, since then, until it is over, presence
varying vec2 vAt;       // metres, y forward
varying vec4 vSize;
varying vec4 vState;
varying float vKind;
void main() {
  bool lane = aPlace.w < 0.5;
  vec2 half_ = (lane ? vec2(aSize.y, aSize.x) * 0.5 : vec2(aSize.x)) + 0.2;
  vec2 p = position.xy * 2.0 * half_ + vec2(0.0, lane ? aSize.x * 0.5 : 0.0);
  float s = sin(aPlace.z);
  float c = cos(aPlace.z);
  vAt = p;
  vSize = aSize;
  vState = aState;
  vKind = aPlace.w;
  vec2 at = aPlace.xy + vec2(p.x * c + p.y * s, p.y * c - p.x * s);
  gl_Position = projectionMatrix * viewMatrix * vec4(at.x, 0.028, at.y, 1.0);
}
`;
const fragment = /* glsl */ `
varying vec2 vAt;
varying vec4 vSize;
varying vec4 vState;
varying float vKind;
uniform vec3 uTint;
uniform vec3 uHostile;
uniform float uTime;
float stroke(float d, float half_) {
  float px = max(fwidth(d), 1e-4);
  return 1.0 - smoothstep(half_ - px, half_ + px, abs(d));
}
void main() {
  float reach = vSize.x;
  float works = step(vState.x, 0.0);
  float ink = 0.0;    // dark, so that it reads on snow and on pale stone
  float glow = 0.0;
  float body = 0.0;
  vec3 tint = uTint;
  float dry = spread(texture2D(uNoise, vAt * vec2(0.31, 0.11) + vSize.w).r);
  if (vKind < 0.5) {
    float side = vSize.y * 0.5;
    float x = abs(vAt.x);
    float ends = smoothstep(0.0, 0.9, vAt.y) * smoothstep(0.0, 0.9, reach - vAt.y);
    float inside = (1.0 - smoothstep(side - 0.05, side, x)) * ends;
    float shift = vState.y * vSize.z;
    // Each head is one stroke of the brush, its tip where the water goes.
    float head = (fract((vAt.y + x * 0.85 - shift) / 1.75) - 0.5) * 1.75;
    float wing = 1.0 - smoothstep(side * 0.74, side * 0.8, x);
    float mark = stroke(head, mix(0.075, 0.13, works) * mix(1.25, 0.6, x / side)) * wing * ends;
    float run = spread(texture2D(uNoise, vec2(vAt.x * 0.23, (vAt.y - shift) * 0.05) + vSize.w).r);
    // Before it runs, a light passes from its spring to its end.
    float pass = (1.0 - works) * exp(-6.0 * abs(fract(vAt.y / reach - uTime * 0.8) - 0.5));
    body = inside * (0.10 + works * (0.10 + 0.16 * run));
    ink = max(mark * (0.62 + 0.3 * dry), stroke(x - side + 0.04, 0.03) * ends * 0.7);
    glow = mark * (0.42 + 0.5 * pass + 0.25 * works) + inside * works * run * run * 0.14;
  } else if (vKind < 1.5) {
    float r = length(vAt);
    float a = atan(vAt.x, vAt.y);
    tint = mix(uHostile, vec3(1.0, 0.42, 0.1), 0.35 * works);
    // Teeth point inwards. The line outside them is where it burns.
    float tooth = abs(fract(a * 14.0 / 6.28318) - 0.5) * 2.0;
    float lick = works * 0.12 * (spread(texture2D(uNoise, vec2(a * 0.6, uTime * 0.35 + vSize.w)).r) - 0.5);
    float edge = r - reach * (0.74 + 0.2 * tooth + lick);
    float inside = 1.0 - smoothstep(reach - 0.03, reach, r);
    float ring = smoothstep(-0.02, 0.02, edge) * inside;
    float coal = spread(texture2D(uNoise, vAt * 0.16 + vec2(vSize.w, -uTime * 0.05)).r);
    body = inside * works * (0.34 + 0.2 * coal);
    ink = max(stroke(edge, 0.05), stroke(r - reach + 0.03, 0.035)) * 0.8;
    glow = ring * (0.28 + 0.4 * works) + stroke(edge, 0.045) * 0.5 + inside * works * coal * coal * coal * 0.5;
  } else {
    float r = length(vAt);
    float a = atan(vAt.x, vAt.y);
    tint = mix(uTint, vec3(0.82, 0.93, 1.0), 0.6);
    float inside = 1.0 - smoothstep(reach - 0.03, reach, r);
    float open = works > 0.5 ? 1.0 : 1.0 - clamp(vState.x, 0.0, 1.0);
    // Six cracks grow from the middle, each with two pairs of twigs.
    float ray = abs(fract(a * 6.0 / 6.28318 + 0.5) - 0.5) * 6.28318 / 6.0;
    vec2 q = r * vec2(sin(ray), cos(ray));
    float cracks = stroke(q.x, 0.035);
    for (int i = 0; i < 2; i++) {
      float at = reach * (i == 0 ? 0.36 : 0.66);
      float arm = reach * (i == 0 ? 0.24 : 0.2);
      vec2 t = q - vec2(0.0, at);
      float along = dot(t, vec2(0.7071));
      cracks = max(cracks, stroke(dot(t, vec2(0.7071, -0.7071)), 0.028) * step(0.0, along) * step(along, arm));
    }
    cracks *= step(r, reach * mix(0.45, 0.94, open));
    float frost = spread(texture2D(uNoise, vAt * 0.21 + vSize.w).r);
    body = inside * works * (0.16 + 0.22 * frost);
    ink = max(cracks * 0.72, stroke(r - reach + 0.04, 0.035) * 0.7);
    glow = cracks * (0.4 + 0.2 * works) + inside * works * (0.10 + 0.24 * frost);
  }
  vec3 light = tint * glow + deepen(tint) * body * 0.7;
  float over = smoothstep(0.0, 0.35, vState.z) * vState.w;
  paint(light * over, max(ink, body) * over);
}
`;

/** The same outline as a warning of the bell, for the layer that draws every other blow. */
export function sign(g: Ground, tick: number): TelegraphState | undefined {
  const wait = g.lands - tick;
  if (!g.blow || wait <= 0) return;
  // Two of a kind never land together, and no foe has a number this high.
  const id = 1e6 + g.lands * kinds.length + kinds.indexOf(g.kind),
    whole = notice(g);
  return {
    ...{ id, ownerId: id, shape: g.kind === 'water' ? 'line' : 'circle', x: g.x, z: g.z, facing: g.face },
    ...{ radius: g.reach, halfAngle: Math.PI, width: g.width ?? 0 },
    time: Math.max(0, whole - wait) / HZ,
    duration: whole / HZ,
  };
}

export class WorldGround {
  readonly batch: LiveBatch;
  private readonly time = { value: 0 };
  constructor(scene: Scene, noise: IUniform) {
    this.batch = new LiveBatch(scene, {
      name: 'ground',
      shape: new PlaneGeometry(1, 1),
      material: effectMaterial(
        'ground',
        { uNoise: noise, uTint: { value: COLORS.soul }, uHostile: { value: COLORS.hostile }, uTime: this.time },
        vertex,
        fragment,
      ),
      layout: { aPlace: 4, aSize: 4, aState: 4 },
      capacity: most,
      // A warning lies above it, always, and nothing that a player leaves on the ground does.
      order: ORDER.telegraph - 0.1,
    });
  }
  draw(ground: readonly Ground[], tick: number, time: number) {
    const { data } = this.batch;
    this.time.value = time;
    for (const g of ground) {
      if (tick >= g.ends) continue;
      const wait = g.lands - tick;
      let i = this.batch.next();
      for (const v of [g.x, g.z, g.face, kinds.indexOf(g.kind)]) data[i++] = v;
      for (const v of [g.reach, g.width ?? 0, flow(g), (g.lands % 97) / 97]) data[i++] = v;
      const shown = Math.min(1, Math.max(0, notice(g) - wait) / (HZ * 0.15));
      for (const v of [wait / HZ, Math.max(0, -wait) / HZ, (g.ends - tick) / HZ, shown]) data[i++] = v;
    }
    this.batch.flush();
  }
  dispose() {
    this.batch.dispose();
  }
}
