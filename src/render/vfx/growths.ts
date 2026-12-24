/** Solid things that shoot out of the pond, stand for a moment and go again: crystals of ice, the petals of great blossoms, bamboo, and mountains. */
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, ShaderMaterial, type IUniform } from 'three';
import { HOSTILE_COLOR, TIER_COLORS } from '../palette';
import { MAX_TIER } from '../../game/config';
import type { RenderContext } from '../contracts';
import { LOCAL_LIGHT_GLSL } from '../stylized';
import { RingBatch } from './batch';

export type GrowthKind = 'crystal' | 'petal' | 'stalk' | 'peak';

/** Crystals jump up and lose their girth; petals stand up closed, fold open and are carried off; stalks shoot up, whip and sink; peaks are thrust out of the water and sink back. */
const MOTION: Record<GrowthKind, string> = {
  crystal: /* glsl */ `
  float grown = 1.0 - exp(-age * 34.0) * cos(age * 26.0);
  float gone = smoothstep(0.62, 1.0, t);
  vec3 body = position * vec3(aBody.w, aBody.z, aBody.w);
  body.xz *= (0.35 + 0.65 * min(grown, 1.0)) * (1.0 - gone * gone);
  body.y = body.y * grown - gone * aBody.z * 0.25;
  float lean = aBody.y;
  vec3 n = normalize(normal * vec3(1.0 / aBody.w, 1.0 / aBody.z, 1.0 / aBody.w));
  float hem = 0.0;`,
  petal: /* glsl */ `
  float open = 1.0 - exp(-age * 9.0) * (1.0 + age * 9.0);
  float gone = smoothstep(0.5, 1.0, t);
  float curl = position.y * position.y * (0.55 - 0.75 * open);
  float size = 0.25 + 0.75 * min(1.0, age * 9.0);
  vec3 body = vec3(position.x * aBody.w * (0.6 + 0.4 * open), position.y * aBody.z, (position.z + curl * 0.35) * aBody.z) * size * (1.0 - 0.45 * gone);
  float lean = mix(0.12, aBody.y, open) + gone * 0.25;
  vec3 n = normal;
  float hem = gone;`,
  stalk: /* glsl */ `
  float grown = 1.0 - exp(-age * 24.0) * cos(age * 21.0);
  float gone = smoothstep(0.66, 1.0, t);
  vec3 body = position * vec3(aBody.w, aBody.z, aBody.w);
  body.z += sin(age * 26.0) * exp(-age * 5.5) * 0.17 * position.y * position.y * aBody.z;
  body.y -= aBody.z * 1.1 * (1.0 - grown + gone * gone);
  float lean = aBody.y;
  vec3 n = normal;
  float hem = 0.0;`,
  peak: /* glsl */ `
  float grown = 1.0 - exp(-age * 17.0) * cos(age * 15.0);
  float gone = smoothstep(0.68, 1.0, t);
  vec3 body = position * vec3(aBody.w, aBody.z, aBody.w);
  body.y -= aBody.z * 1.1 * (1.0 - grown + gone * gone);
  float lean = aBody.y;
  vec3 n = normalize(normal * vec3(1.0 / aBody.w, 1.0 / aBody.z, 1.0 / aBody.w));
  float hem = 0.0;`,
};

/** The light in which each comes up: what hurts the ronin is red, what he sends out is not. */
const HEAT: Record<GrowthKind, Color> = { crystal: HOSTILE_COLOR, petal: HOSTILE_COLOR, stalk: HOSTILE_COLOR, peak: TIER_COLORS[MAX_TIER] };

const VERTEX = /* glsl */ `
attribute vec4 aRoot; // x, z, birth, life
attribute vec4 aBody; // heading, lean away from upright, height, girth
attribute vec4 aLook; // rgb, own light
uniform float uNow;
varying vec3 vNormalW;
varying vec3 vWorld;
varying vec4 vLook;
varying vec3 vState;  // share of its height, heat of the blow, how far it has come apart
#ifdef STONE
varying vec3 vStone;  // how pale it is, how much it glows from within, what is left of that glow
#endif
#ifdef PAINTED
varying vec3 vPaint;
#endif
void main() {
  float age = uNow - aRoot.z;
  float t = age / max(aRoot.w, 1e-3);
  if (t < 0.0 || t >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  __MOTION__
  float c = cos(lean);
  float s = sin(lean);
  body = vec3(body.x, body.y * c - body.z * s, body.y * s + body.z * c);
  n = vec3(n.x, n.y * c - n.z * s, n.y * s + n.z * c);
  float hc = cos(aBody.x);
  float hs = sin(aBody.x);
  body = vec3(body.x * hc + body.z * hs, body.y, body.z * hc - body.x * hs);
  vNormalW = vec3(n.x * hc + n.z * hs, n.y, n.z * hc - n.x * hs);
  vWorld = vec3(aRoot.x, 0.0, aRoot.y) + body;
  vWorld.y += hem * hem * 0.9;
  vLook = aLook;
  vState = vec3(position.y, exp(-age * 7.0), hem);
  #ifdef STONE
  vStone = vec3(color.rg, exp(-max(0.0, age - 0.12) * 1.7));
  #endif
  #ifdef PAINTED
  vPaint = color.rgb;
  #endif
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
#include <common>
${LOCAL_LIGHT_GLSL}
uniform sampler2D uNoise;
uniform vec3 uKey;
uniform vec3 uKeyDir;
uniform vec3 uHemi;
uniform vec3 uRimColor;
uniform vec3 uHeat;
varying vec3 vNormalW;
varying vec3 vWorld;
varying vec4 vLook;
varying vec3 vState;
#ifdef STONE
varying vec3 vStone;
#endif
#ifdef PAINTED
varying vec3 vPaint;
#endif
void main() {
  #if defined(STONE) || defined(PAINTED)
  // The pond hides what is still below, in its mirror as well.
  if (vWorld.y < 0.0) discard;
  #endif
  if (vState.z > 0.0) {
    float hole = texture2D(uNoise, vWorld.xz * 0.35 + vWorld.y * 0.2).r;
    if (hole * 1.5 < vState.z * 1.1) discard;
  }
  vec3 n = normalize(vNormalW) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 view = normalize(cameraPosition - vWorld);
  float up = saturate(vState.x);
  // Deep at the root and pale at the tip, as ice and petals both are.
  #ifdef STONE
  // Wet up to where the water still runs off.
  vec3 base = vLook.rgb * vStone.r * mix(0.5, 1.0, smoothstep(0.05, 0.6, vWorld.y));
  #elif defined(PAINTED)
  vec3 base = vLook.rgb * vPaint * mix(0.55, 1.1, up);
  #else
  vec3 base = vLook.rgb * mix(0.35, 1.15, up);
  #endif
  float wrap = dot(n, uKeyDir) * 0.5 + 0.5;
  vec3 light = uKey * (0.75 * wrap * wrap) + uHemi * (0.34 + 0.14 * n.y) + localLight(vWorld, n);
  float rim = pow(1.0 - saturate(dot(n, view)), 2.5);
  vec3 lit = min(base * light + uRimColor * rim * 0.30, vec3(0.98)) + vLook.rgb * vLook.a * (0.10 + 0.55 * rim + 0.35 * up * up);
  // It comes up red hot, because that is the moment it hurts.
  float heat = vState.y;
  #ifdef STONE
  heat *= 0.35;
  lit += uHeat * (vStone.g * vStone.g * vStone.z * 1.5);
  #elif defined(PAINTED)
  // Glowing at the root only, or green bamboo would come up orange.
  heat *= 0.75 * (1.0 - up);
  #endif
  gl_FragColor = vec4(lit * (1.0 - 0.5 * heat) + uHeat * heat * (0.25 + 1.1 * rim + 0.9 * (1.0 - up)), 1.0);
}
`;

/** A six-sided splinter that narrows to a tip off its middle. Every face has corners of its own. */
function crystalShape(): BufferGeometry {
  const at: number[] = [];
  const corner = (i: number, r: number, y: number) => [Math.sin((i / 6) * Math.PI * 2) * r, y, Math.cos((i / 6) * Math.PI * 2) * r];
  const tip = [0.16, 1, -0.1];
  for (let i = 0; i < 6; i++) {
    const [a, b] = [corner(i, 1, -0.06), corner(i + 1, 1, -0.06)];
    const [c, d] = [corner(i, 0.72, 0.5 + 0.16 * ((i * 2) % 3)), corner(i + 1, 0.72, 0.5 + 0.16 * (((i + 1) * 2) % 3))];
    at.push(...a, ...b, ...d, ...a, ...d, ...c, ...c, ...d, ...tip);
  }
  const shape = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(at, 3));
  shape.computeVertexNormals();
  return shape;
}

/** One petal standing on its root: narrow below, round above with a notch, hollow like a spoon. */
export function petalShape(): BufferGeometry {
  const ACROSS = 6;
  const UP = 8;
  const at: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= UP; j++) {
    const v = j / UP;
    const half = 0.16 + 0.84 * Math.sin(Math.PI * Math.min(1, v * 0.86 + 0.04)) ** 0.8;
    for (let i = 0; i <= ACROSS; i++) {
      const u = (i / ACROSS) * 2 - 1;
      const notch = v > 0.99 ? 0.1 * (1 - Math.abs(u)) : 0;
      at.push(u * half, v * (1 - 0.1 * u * u * v) - notch, -0.2 * u * u * half);
      if (i === ACROSS || j === UP) continue;
      const k = j * (ACROSS + 1) + i;
      index.push(k, k + 1, k + ACROSS + 1, k + 1, k + ACROSS + 2, k + ACROSS + 1);
    }
  }
  const shape = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(at, 3)).setIndex(index);
  shape.computeVertexNormals();
  return shape;
}

const SHAPES = { crystal: crystalShape, petal: petalShape };
const LAYOUT = { aRoot: 4, aBody: 4, aLook: 4 };

export class Growths {
  private readonly batch: RingBatch;

  constructor(ctx: RenderContext, uniforms: Record<string, IUniform>, kind: 'crystal' | 'petal', capacity: number);
  /** These take the shape given. A stalk is painted; in the colours of a peak red is how pale the stone is, green how much it glows. */
  constructor(ctx: RenderContext, uniforms: Record<string, IUniform>, kind: 'stalk' | 'peak', capacity: number, shape: BufferGeometry);
  constructor(ctx: RenderContext, uniforms: Record<string, IUniform>, kind: GrowthKind, capacity: number, shape?: BufferGeometry) {
    const material = new ShaderMaterial({
      name: `vfx.${kind}`,
      uniforms: { ...uniforms, uHeat: { value: HEAT[kind] } },
      vertexShader: VERTEX.replace('__MOTION__', MOTION[kind]),
      fragmentShader: FRAGMENT,
      side: DoubleSide,
    });
    const given = kind === 'peak' || kind === 'stalk';
    if (given) {
      material.defines = kind === 'peak' ? { STONE: 1 } : { PAINTED: 1 };
      material.vertexColors = true;
    }
    this.batch = new RingBatch(ctx.scene, { name: kind, shape: given ? shape! : SHAPES[kind](), material, layout: LAYOUT, capacity, order: 0, reflect: true });
  }

  /** `lean` tips it over in the direction of `heading`. `birth` may lie ahead. */
  grow(birth: number, life: number, x: number, z: number, heading: number, lean: number, height: number, girth: number, tint: Color, glow: number): void {
    const { data } = this.batch;
    let i = this.batch.next(birth + life);
    data[i++] = x;
    data[i++] = z;
    data[i++] = birth;
    data[i++] = life;
    data[i++] = heading;
    data[i++] = lean;
    data[i++] = height;
    data[i++] = girth;
    data[i++] = tint.r;
    data[i++] = tint.g;
    data[i++] = tint.b;
    data[i++] = glow;
  }

  flush(now: number): void {
    this.batch.flush(now);
  }

  dispose(): void {
    this.batch.dispose();
  }
}
