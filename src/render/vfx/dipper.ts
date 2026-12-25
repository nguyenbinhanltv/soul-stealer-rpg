/** Đẩu Chuyển Tinh Di: he stands where the pole star is, and the sky turns round him as his cut turns the fire. */
import { PlaneGeometry } from 'three';
import { DIPPER } from '../../game/config';
import type { GameEvent, ProjectileState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { LiveBatch } from './batch';
import type { Kit } from './kit';
import { easeOut, rand, smooth } from './math';
import { Pool, progress, type Timed } from './pool';
import { COLORS, effectMaterial, ORDER } from './shading';
import type { SparkRecipe } from './sparks';

/** Seconds from the first star to the last trace, and the angle the sky turns by. */
const LIFE = 1.25;
const TURN = 1.25;
/** Half the side of the patch of ground it is drawn on. */
const REACH = 4.7;

/** The seven stars, from the lip of the bowl to the tip of the handle: metres from the pole, and angle from their middle. */
const STARS = [
  [2.42, -0.47],
  [3.18, -0.46],
  [3.58, -0.16],
  [3.04, -0.05],
  [3.24, 0.17],
  [3.42, 0.36],
  [4.16, 0.5],
] as const;

const VERTEX = /* glsl */ `
attribute vec4 aPlace; // x, z, heading, seed
attribute vec4 aPhase; // progress, how far the sky has turned, way, light
varying vec2 vAt;
varying vec4 vPhase;
varying float vSeed;
varying vec4 vStars[4];
vec2 star(vec2 polar) {
  float a = aPlace.z + aPhase.z * polar.y + aPhase.y;
  return vec2(sin(a), cos(a)) * polar.x;
}
void main() {
  vAt = position.xy * ${(REACH * 2).toFixed(2)};
  vPhase = aPhase;
  vSeed = aPlace.w;
  vStars[0] = vec4(star(vec2(${STARS[0].join(', ')})), star(vec2(${STARS[1].join(', ')})));
  vStars[1] = vec4(star(vec2(${STARS[2].join(', ')})), star(vec2(${STARS[3].join(', ')})));
  vStars[2] = vec4(star(vec2(${STARS[4].join(', ')})), star(vec2(${STARS[5].join(', ')})));
  vStars[3] = vec4(star(vec2(${STARS[6].join(', ')})), 0.0, 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(aPlace.x + vAt.x, 0.05, aPlace.y + vAt.y, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec4 vPhase;
varying float vSeed;
varying vec4 vStars[4];
uniform vec3 uTint;
float dice(float a, float b) { return fract(sin(a * 91.7 + b * 47.3) * 4375.5); }
/** A star with four points, the long ones along the ground axes. */
float glitter(vec2 p, float size) {
  vec2 q = abs(p) / size;
  float d = dot(p, p) / (size * size);
  return exp(-d * 26.0) * 2.4 + exp(-d * 3.4) * 0.35 + (exp(-q.x * 5.0 - q.y * 46.0) + exp(-q.y * 5.0 - q.x * 46.0)) * 0.9;
}
/** The line from star to star stops short of both. */
float thread(vec2 p, vec2 a, vec2 b, float wide) {
  vec2 ab = b - a;
  float l = length(ab);
  float s = clamp(dot(p - a, ab) / (l * l), 0.16 / l, 1.0 - 0.16 / l);
  float d = length(p - a - ab * s) / wide;
  return exp(-d * d);
}
void main() {
  float r = length(vAt);
  if (r > ${REACH.toFixed(2)}) discard;
  float t = vPhase.x;
  float turned = vPhase.y;
  float way = vPhase.z;
  float px = fwidth(r);
  vec3 hot = kindle(uTint);

  // The other stars, as a plate left open all night would show them: each has drawn an arc as long as the sky has turned.
  float at = r * 5.0;
  float ring = floor(at);
  float arms = 2.0 + floor(dice(ring, vSeed) * 2.0);
  float start = dice(ring, vSeed + 3.0);
  float angle = atan(vAt.x, vAt.y);
  float cell = fract((angle * way / 6.28318 + 0.5) * arms - start);
  float behind = fract(turned * way / 6.28318 * arms - cell + 1.0) / arms * 6.28318;
  float arc = step(behind, abs(turned) + 0.02) * exp(-behind * 1.5);
  float hair = max(0.022, px * 0.8) * 5.0;
  float line_ = exp(-pow((at - ring - 0.5 - (dice(ring, vSeed + 7.0) - 0.5) * 0.5) / hair, 2.0));
  float sky = line_ * (arc * 0.8 + step(behind, 0.03) * 1.2) * (0.35 + 0.65 * dice(ring, vSeed + 5.0)) * smoothstep(0.7, 1.3, r) * (1.0 - smoothstep(3.6, 4.6, r));

  vec2 s[7];
  s[0] = vStars[0].xy; s[1] = vStars[0].zw; s[2] = vStars[1].xy; s[3] = vStars[1].zw;
  s[4] = vStars[2].xy; s[5] = vStars[2].zw; s[6] = vStars[3].xy;
  float wide = max(0.026, px * 0.9);
  float stars = 0.0;
  float lines = 0.0;
  for (int i = 0; i < 7; i++) {
    float lit = smoothstep(0.0, 0.05, t - float(i) * 0.018);
    stars += glitter(vAt - s[i], i == 3 ? 0.36 : 0.5) * lit;
    if (i > 0) lines = max(lines, thread(vAt, s[i - 1], s[i], wide) * lit);
  }
  lines = max(lines, thread(vAt, s[0], s[3], wide) * smoothstep(0.05, 0.12, t));

  float light = vPhase.w;
  float wash = exp(-pow((r - 3.2) / 1.1, 2.0)) * 0.05;
  paint((hot * (stars * 1.25 + lines * 0.8) + uTint * (lines * 0.6 + sky * 0.95 + wash)) * light, (stars * 0.3 + lines * 0.4 + sky * 0.25 + wash * 1.6) * light);
}
`;

const BACK: SparkRecipe = { kind: 'spark', life: [0.16, 0.36], size: [0.05, 0.1], speed: [6, 13], spread: 0.35, lift: [0.2, 2], scatter: 0.1, drag: 4.5, gravity: 5, glow: 2.4, cover: 0.45 };
const LAST_EMBERS: SparkRecipe = { kind: 'spark', life: [0.2, 0.4], size: [0.04, 0.08], speed: [1.5, 5], spread: 1, lift: [0.5, 2.5], drag: 4, gravity: 9, glow: 2, cover: 0.4 };
const BURST: SparkRecipe = { kind: 'wisp', life: [0.4, 0.75], size: [0.3, 0.5], speed: [1, 3], spread: 1, lift: [0.4, 1.6], drag: 2.4, gravity: -0.6, glow: 1.1, cover: 0.3 };
const TAIL: SparkRecipe = { kind: 'mote', life: [0.25, 0.55], size: [0.03, 0.065], speed: [0.2, 1], spread: 1, lift: [0.1, 0.7], scatter: 0.12, drag: 1.5, gravity: -0.4, glow: 2.2, cover: 0.4 };
/** Sparks per metre of its way. */
const SHEDS = 2.6;

interface Sky extends Timed {
  x: number;
  z: number;
  heading: number;
  way: number;
  seed: number;
}

export function createDipper(kit: Kit): SceneSystem {
  const { ctx, clock, glints, marks, sparks, uniforms } = kit;
  const { env } = ctx;
  const batch = new LiveBatch(ctx.scene, {
    name: 'dipper',
    shape: new PlaneGeometry(1, 1),
    material: effectMaterial('dipper', { uNoise: uniforms.uNoise, uTint: { value: COLORS.soul } }, VERTEX, FRAGMENT),
    layout: { aPlace: 4, aPhase: 4 },
    capacity: 3,
    order: ORDER.mark,
  });
  const skies = new Pool<Sky>(3, () => ({ born: 0, life: 1, x: 0, z: 0, heading: 0, way: 1, seed: 0 }));
  /** The cut that has just turned something; where he stands is only known once the frame is drawn. */
  let cut: Extract<GameEvent, { type: 'boltTurned' }> | null = null;
  let way = 1;
  let shed = 0;

  const turn = (e: Extract<GameEvent, { type: 'boltTurned' }>) => {
    cut = e;
    const star = glints.add('star', clock.now, 0.34, e.x, 1.15, e.z, 1.7);
    star.turn = rand(0.2, 0.7);
    star.tint.copy(COLORS.soul);
    star.power = 1.5;
    star.cover = 0.45;
    star.pull = 0.8;
    const ring = glints.add('ring', clock.now, 0.3, e.x, 1.15, e.z, 1.1);
    ring.start = 0.2;
    ring.line = 0.08;
    ring.tint.copy(COLORS.soul);
    ring.power = 1;
    // What the blade knocks out of it is still red.
    sparks.burst(LAST_EMBERS, 6 + 3 * e.count, e.x, 1.15, e.z, 0, 0.4, 0, COLORS.hostile);
    sparks.burst(BACK, 8 + 4 * e.count, e.x, 1.15, e.z, Math.sin(e.facing), 0.1, Math.cos(e.facing), COLORS.soul);
    env.flash(e.x, 1.4, e.z, COLORS.soul, 1.8, 0.4, 6);
  };

  const end = (e: Extract<GameEvent, { type: 'returnEnd' }>) => {
    sparks.burst(LAST_EMBERS, e.hit ? 12 : 5, e.x, e.y, e.z, 0, 0.2, 0, COLORS.soul);
    if (!e.hit) return;
    sparks.burst(BURST, 7, e.x, e.y, e.z, 0, 0.4, 0, COLORS.soul);
    const halo = glints.add('halo', clock.now, 0.3, e.x, e.y, e.z, 1.5);
    halo.tint.copy(COLORS.soul);
    halo.power = 1.4;
    const ring = marks.add('ring', clock.now, 0.45, e.x, e.z, 2);
    ring.from = 0.3;
    ring.line = 0.2;
    ring.tint.copy(COLORS.soul);
    ring.power = 0.8;
    ring.cover = 0.3;
    env.flash(e.x, 1.4, e.z, COLORS.soul, 1.4, 0.35, 5);
  };

  const burn = ({ x, y, z, vx, vz }: Readonly<ProjectileState>) => {
    const back = rand(0, clock.dt);
    sparks.burst(TAIL, 1, x - vx * back, y, z - vz * back, 0, 0, 0, COLORS.soul);
  };

  return {
    name: 'vfx.dipper',
    onEvent(event) {
      if (event.type === 'boltTurned') turn(event);
      else if (event.type === 'returnEnd') end(event);
    },
    update(_, { player, returned }) {
      if (cut) {
        way = -way;
        Object.assign(skies.take(clock.now, LIFE), { x: player.x, z: player.z, heading: cut.facing - way * TURN * 0.72, way, seed: Math.floor(rand(0, 90)) });
        cut = null;
      }
      const { data } = batch;
      for (const sky of skies.items) {
        const t = progress(sky, clock.now);
        if (t < 0) continue;
        let i = batch.next();
        data[i++] = sky.x;
        data[i++] = sky.z;
        data[i++] = sky.heading;
        data[i++] = sky.seed;
        data[i++] = t;
        data[i++] = sky.way * TURN * easeOut(t / 0.85, 2.6);
        data[i++] = sky.way;
        data[i++] = 1 - smooth(0.5, 1, t);
      }
      batch.flush();
      shed += returned.length * SHEDS * DIPPER.speed * clock.dt;
      for (; shed >= 1 && returned.length; shed--) burn(returned[Math.floor(Math.random() * returned.length)]);
      if (!returned.length) shed = 0;
    },
    dispose() {
      batch.dispose();
    },
  };
}
