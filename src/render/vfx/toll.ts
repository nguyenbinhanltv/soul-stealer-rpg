/** The voice of Hồng Chung: rings that run out over the pond as far as they have been heard, and what still rings in the ears of the foe. */
import { PlaneGeometry, Vector3 } from 'three';
import { TOLL } from '../../game/config';
import type { GameEvent } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { BELL_HEART } from '../world/greatBell';
import { LiveBatch } from './batch';
import type { Kit } from './kit';
import { clamp01, rand } from './math';
import { COLORS, effectMaterial, ORDER } from './shading';
import type { SparkRecipe } from './sparks';

type Toll = Extract<GameEvent, { type: 'toll' }>;

const FLAKES: SparkRecipe = { kind: 'spark', life: [0.2, 0.5], size: [0.04, 0.09], speed: [3, 9], spread: 0.8, lift: [0.5, 3.5], scatter: 0.12, drag: 4, gravity: 9, glow: 2.2, cover: 0.5 };
const MOTES: SparkRecipe = { kind: 'spark', life: [0.5, 1.1], size: [0.04, 0.08], speed: [1.5, 4], spread: 0.35, lift: [0.4, 1.6], scatter: 0.3, drag: 2, gravity: -0.6, glow: 1.8, cover: 0.3 };

/** The swells behind the first one: metres behind it, and their share of its strength. */
const SWELLS = [
  { behind: 0, share: 1, width: 1.7, height: 0.85 },
  { behind: 1.9, share: 0.6, width: 1.3, height: 0.5 },
  { behind: 3.5, share: 0.35, width: 1.1, height: 0.32 },
] as const;
/** Bronze is this far from its axis at the height where blows land. */
const BRONZE = 0.55;

const VERTEX = /* glsl */ `
attribute vec4 aAt;    // place, half the size
attribute vec4 aState; // how much of it is left, seconds since it began, seed, half the width of the head
varying vec2 vAt;
varying vec4 vState;
void main() {
  vec4 c = viewMatrix * vec4(aAt.xyz, 1.0);
  c.xy += position.xy * 2.0 * aAt.w;
  // Towards the eye, so that the head it belongs to does not cut it.
  c.xyz *= 1.0 - 0.6 / length(c.xyz);
  vAt = position.xy * 2.0;
  vState = aState;
  gl_Position = projectionMatrix * c;
}
`;
const FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec4 vState;
uniform vec3 uTint;
void main() {
  // Arcs that leave the head on both sides, the way a child draws a sound.
  float l = length(vAt);
  float side = abs(atan(vAt.y, abs(vAt.x)));
  float px = fwidth(l) + 1e-4;
  float line = 0.0;
  float soft = 0.0;
  for (int i = 0; i < 2; i++) {
    float run = fract(vState.y * 1.35 + float(i) * 0.5 + vState.z);
    float r = mix(vState.w, 0.95, run);
    float reach = 0.72 - 0.16 * run;
    float open = smoothstep(reach, reach - 0.18, side);
    float fades = smoothstep(0.0, 0.2, run) * (1.0 - run);
    float thick = 0.05 * (1.0 - 0.45 * side / reach);
    line += (1.0 - smoothstep(thick - px, thick + px, abs(l - r))) * open * fades;
    soft += (1.0 - smoothstep(0.0, 0.16, abs(l - r))) * open * fades;
  }
  float left = vState.x;
  paint((mix(uTint, vec3(1.0), 0.3) * line * 2.1 + uTint * soft * 0.3) * left, (line * 0.6 + soft * 0.22) * left);
}
`;

export function createTollEffects(kit: Kit): SceneSystem {
  const { ctx, clock, uniforms, walls, marks, glints, sparks, debris } = kit;
  const { env } = ctx;
  const batch = new LiveBatch(ctx.scene, {
    name: 'toll',
    shape: new PlaneGeometry(1, 1),
    material: effectMaterial('toll', { uNoise: uniforms.uNoise, uTint: { value: COLORS.soul } }, VERTEX, FRAGMENT),
    layout: { aAt: 4, aState: 4 },
    capacity: 48,
    order: ORDER.glint,
  });
  const at = new Vector3();
  /** High enough for its light to end above the stone. */
  const heart = new Vector3(TOLL.x, BELL_HEART + 0.3, TOLL.z);
  let seed = 0;

  const strike = ({ full, x, z, dirX, dirZ }: Toll) => {
    const { now } = clock;
    // On the side the blow came from.
    at.set(x - dirX * BRONZE, BELL_HEART + rand(-0.12, 0.12), z - dirZ * BRONZE);
    const star = glints.add('star', now, full ? 0.4 : 0.22, at.x, at.y, at.z, full ? 2.6 : 1);
    star.turn = rand(0, 1.5);
    star.tint.copy(full ? COLORS.soul : COLORS.slash);
    star.power = full ? 1.7 : 0.9;
    star.cover = 0.4;
    star.pull = 1;
    sparks.burst(FLAKES, full ? 26 : 9, at.x, at.y, at.z, -dirX, 0.4, -dirZ, COLORS.slash);
    if (!full) return;
    seed = rand(0, 1);
    for (const [size, life] of [[1.7, 0.34], [2.7, 0.55]] as const) {
      const ring = glints.add('ring', now, life, x, BELL_HEART, z, size);
      ring.start = 0.25;
      ring.line = 0.07;
      ring.stroke = 0.3;
      ring.tint.copy(COLORS.soul);
      ring.power = 1.1;
    }
    const wave = marks.add('ring', now, 0.7, x, z, 6);
    wave.from = 1;
    wave.line = 0.16;
    wave.tint.copy(COLORS.soul);
    wave.power = 0.8;
    wave.cover = 0.3;
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const outX = Math.sin(angle);
      const outZ = Math.cos(angle);
      sparks.burst(MOTES, 2, x + outX * 0.8, BELL_HEART, z + outZ * 0.8, outX, 0.15, outZ, COLORS.soul);
    }
    debris.burst(10, x, z, 1.2, 4.5);
    env.flash(x, BELL_HEART, z, COLORS.soul, 2.6, 0.9, 10);
  };

  return {
    name: 'vfx.toll',
    onEvent(event) {
      if (event.type === 'toll') strike(event);
      else if (event.type === 'tollReady') {
        const { now } = clock;
        const ring = glints.add('ring', now, 0.6, event.x, BELL_HEART, event.z, 1.5);
        ring.start = 0.3;
        ring.line = 0.05;
        ring.stroke = 0.3;
        ring.tint.copy(COLORS.soul);
        ring.power = 0.9;
        for (let i = 0; i < 10; i++) sparks.burst(MOTES, 1, event.x + rand(-0.5, 0.5), BELL_HEART + rand(-0.5, 0.6), event.z + rand(-0.5, 0.5), 0, 1, 0, COLORS.soul);
        env.flash(event.x, BELL_HEART, event.z, COLORS.soul, 1.1, 0.8, 5);
      }
    },
    update({ alpha, foeAlpha, time }, { toll, enemies }) {
      // Behind the bronze, so it stands before its own light.
      if (toll.charge >= 1) glints.draw('halo', heart, 1.9, 0, COLORS.soul, 0.62 + 0.14 * Math.sin(time * 1.9), 0, -0.6);
      if (toll.age >= 0) {
        // The rules look at this very radius, one tick at a time.
        const front = (toll.age + (alpha - 1) / 60) * TOLL.speed;
        for (const { behind, share, width, height } of SWELLS) {
          const radius = front - behind;
          if (radius < 0.9) continue;
          const t = clamp01(radius / TOLL.reach);
          const left = share * (1 - t) ** 0.8 * clamp01((radius - 0.9) / 1.2);
          walls.draw('ripple', TOLL.x, 0, TOLL.z, radius, width, height * (1 - 0.55 * t), 0, COLORS.soul, 0.42 * left, 1.05 * left, 0.4 * t, seed, clock.now);
        }
      }
      const { data } = batch;
      for (const enemy of enemies) {
        if (enemy.tolled <= 0 || enemy.anim === 'death') continue;
        const head = enemy.py + (enemy.y - enemy.py) * foeAlpha + enemy.height * 0.88;
        const size = 0.62 + enemy.radius * 0.55;
        let i = batch.next();
        data[i++] = enemy.px + (enemy.x - enemy.px) * foeAlpha;
        data[i++] = head;
        data[i++] = enemy.pz + (enemy.z - enemy.pz) * foeAlpha;
        data[i++] = size;
        data[i++] = clamp01(enemy.tolled / 0.7);
        data[i++] = TOLL.lasts - enemy.tolled;
        data[i++] = (enemy.id * 0.618) % 1;
        data[i++] = 0.42;
      }
      batch.flush();
    },
    dispose() {
      batch.dispose();
    },
  };
}
