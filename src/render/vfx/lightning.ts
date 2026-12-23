/** Lightning that leaps from one body to the next: a crooked line of light that jumps to another shape before it dies. */
import { PlaneGeometry, Vector3 } from 'three';
import type { GameEvent } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { BLESSING_COLORS } from '../palette';
import { LiveBatch } from './batch';
import type { Kit } from './kit';
import { rand } from './math';
import { Pool, progress, type Timed } from './pool';
import { effectMaterial, ORDER } from './shading';
import type { SparkRecipe } from './sparks';

/** Each instance is one straight link. The quad is wide enough for round ends, so links join without a seam. */
const VERTEX = /* glsl */ `
attribute vec4 aFrom;  // position, half width of the light
attribute vec4 aTo;    // position, strength
varying vec3 vAt;      // along the link and across it, in half widths; length of the link
varying float vPower;
void main() {
  vec4 a = viewMatrix * vec4(aFrom.xyz, 1.0);
  vec4 b = viewMatrix * vec4(aTo.xyz, 1.0);
  vec2 d = b.xy - a.xy;
  float l = max(length(d), 1e-4);
  d /= l;
  float w = aFrom.w;
  float s = position.x + 0.5;
  vec4 c = mix(a, b, s);
  c.xy += d * (position.x * 2.0 * w) + vec2(-d.y, d.x) * (position.y * 2.0 * w);
  c.xyz *= 1.0 - 0.9 / max(length(c.xyz), 1.0);
  vAt = vec3(s * l / w + position.x * 2.0, position.y * 2.0, l / w);
  vPower = aTo.w;
  gl_Position = projectionMatrix * c;
}
`;

const FRAGMENT = /* glsl */ `
varying vec3 vAt;
varying float vPower;
uniform vec3 uTint;
void main() {
  float d = length(vec2(vAt.x - clamp(vAt.x, 0.0, vAt.z), vAt.y));
  float glow = pow(max(0.0, 1.0 - d), 2.5);
  float core = 1.0 - smoothstep(0.10, 0.24, d);
  paint((kindle(uTint) * core * 2.4 + uTint * glow * 0.9) * vPower, (core * 0.8 + glow * 0.3) * min(1.0, vPower));
}
`;

const CRACKLE: SparkRecipe = { kind: 'spark', life: [0.1, 0.26], size: [0.05, 0.09], speed: [3, 9], spread: 1, lift: [0, 2.5], drag: 5, gravity: 7, glow: 2.4, cover: 0.45 };

const MAX_BOLTS = 14;
const MAX_JOINTS = 12;
/** Metres between two bends, and how far they stray, as a share of the length up to a limit. */
const BEND = { every: 0.55, share: 0.13, most: 0.42 };
/** Shapes a bolt takes one after another, and its side branch. */
const SHAPES = 3;
const LIFE = 0.24;
const TWIG = 3;

interface Bolt extends Timed {
  joints: number;
  shape: number;
  /** From end to end, one after another: x, y, z. */
  readonly path: Float32Array;
  readonly twig: Float32Array;
  readonly from: Vector3;
  readonly to: Vector3;
}

export function createLightning(kit: Kit): SceneSystem {
  const { ctx, clock, uniforms, glints, sparks } = kit;
  const { env } = ctx;
  const tint = BLESSING_COLORS.thunder;
  const batch = new LiveBatch(ctx.scene, {
    name: 'lightning',
    shape: new PlaneGeometry(1, 1),
    material: effectMaterial('lightning', { uNoise: uniforms.uNoise, uTint: { value: tint } }, VERTEX, FRAGMENT),
    layout: { aFrom: 4, aTo: 4 },
    capacity: MAX_BOLTS * (MAX_JOINTS + TWIG),
    order: ORDER.glint,
    reflect: true,
  });
  const pool = new Pool<Bolt>(MAX_BOLTS, () => ({
    born: 0, life: LIFE, joints: 0, shape: 0, path: new Float32Array((MAX_JOINTS + 1) * 3), twig: new Float32Array((TWIG + 1) * 3), from: new Vector3(), to: new Vector3(),
  }));
  const along = new Vector3();
  const aside = new Vector3();

  /** Bends a bolt anew. Its ends stay where they are. */
  const bend = (bolt: Bolt) => {
    const { joints, path, twig, from, to } = bolt;
    along.copy(to).sub(from);
    const length = along.length();
    aside.set(-along.z, 0, along.x).normalize();
    const stray = Math.min(BEND.most, length * BEND.share);
    for (let j = 0; j <= joints; j++) {
      const off = j === 0 || j === joints ? 0 : rand(-stray, stray);
      const up = j === 0 || j === joints ? 0 : rand(-stray, stray);
      path[j * 3] = from.x + (along.x * j) / joints + aside.x * off;
      path[j * 3 + 1] = from.y + (along.y * j) / joints + up;
      path[j * 3 + 2] = from.z + (along.z * j) / joints + aside.z * off;
    }
    const root = 1 + Math.floor(rand(0, joints - 1));
    const way = Math.random() < 0.5 ? -1 : 1;
    for (let j = 0; j <= TWIG; j++) {
      const out = j * 0.34;
      twig[j * 3] = path[root * 3] + aside.x * way * out + (along.x / length) * out * 0.8 + (j ? rand(-0.12, 0.12) : 0);
      twig[j * 3 + 1] = path[root * 3 + 1] + (j ? rand(-0.25, 0.2) : 0);
      twig[j * 3 + 2] = path[root * 3 + 2] + aside.z * way * out + (along.z / length) * out * 0.8 + (j ? rand(-0.12, 0.12) : 0);
    }
  };

  const strike = (e: Extract<GameEvent, { type: 'thunder' }>) => {
    const bolt = pool.take(clock.now, LIFE);
    bolt.from.set(e.fromX, e.fromY, e.fromZ);
    bolt.to.set(e.x, e.y, e.z);
    bolt.joints = Math.min(MAX_JOINTS, Math.max(3, Math.round(bolt.from.distanceTo(bolt.to) / BEND.every)));
    bolt.shape = -1;
    const star = glints.add('star', clock.now, 0.24, e.x, e.y, e.z, 1.2);
    star.turn = rand(0, 3);
    star.tint.copy(tint);
    star.power = 1.2;
    star.pull = 1;
    sparks.burst(CRACKLE, 9, e.x, e.y, e.z, 0, 0.2, 0, tint);
    env.flash(e.x, e.y + 0.4, e.z, tint, 1.2, 0.24, 5);
  };

  const draw = (path: Float32Array, links: number, width: number, power: number, thins: boolean) => {
    const { data } = batch;
    for (let j = 0; j < links; j++) {
      let i = batch.next();
      data[i++] = path[j * 3];
      data[i++] = path[j * 3 + 1];
      data[i++] = path[j * 3 + 2];
      data[i++] = width * (thins ? 1 - j / (links + 0.5) : 1);
      data[i++] = path[j * 3 + 3];
      data[i++] = path[j * 3 + 4];
      data[i++] = path[j * 3 + 5];
      data[i++] = power;
    }
  };

  return {
    name: 'vfx.lightning',
    onEvent(event) {
      if (event.type === 'thunder') strike(event);
    },
    update() {
      for (const bolt of pool.items) {
        const t = progress(bolt, clock.now);
        if (t < 0) continue;
        const shape = Math.floor(t * SHAPES);
        if (shape !== bolt.shape) {
          bolt.shape = shape;
          bend(bolt);
        }
        // Every new shape flares up and is a little fainter than the last.
        const flare = 1 - (t * SHAPES - shape) * 0.55;
        const power = flare * (1 - 0.65 * t);
        draw(bolt.path, bolt.joints, 0.3 - 0.12 * t, power, false);
        draw(bolt.twig, TWIG, 0.2, power * 0.7, true);
      }
      batch.flush();
    },
    dispose() {
      batch.dispose();
    },
  };
}
