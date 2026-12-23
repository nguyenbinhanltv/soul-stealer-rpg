/** Spirit flames: how souls hover, stream towards the ronin, and are drawn into his sheath. */
import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import type { OrbState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { LiveBatch } from './batch';
import type { Kit } from './kit';
import { hash, smooth } from './math';
import { RIBBON } from './ribbons';
import { COLORS, effectMaterial, ORDER, SOUL_DEEP } from './shading';
import { Trail, type TrailLook } from './trail';

const MAX_SOULS = 72;
const TAIL_LIFE = 0.3;

const VERTEX = /* glsl */ `
attribute vec4 aPlace;  // position, radius
attribute vec4 aMotion; // velocity, seed
attribute vec2 aLook;   // brightness, seconds alive
varying vec2 vAt;
varying vec3 vLook;     // brightness, time, seed
void main() {
  vec4 c = viewMatrix * vec4(aPlace.xyz, 1.0);
  vec3 v = (viewMatrix * vec4(aMotion.xyz, 0.0)).xyz;
  float speed = length(v.xy);
  // The flame stands upright at rest and streams backwards in flight.
  vec2 tip = mix(vec2(0.0, 1.0), -v.xy / max(speed, 1e-3), smoothstep(0.8, 4.0, speed));
  tip = normalize(tip + vec2(1e-4, 0.0));
  vAt = vec2(position.x * 1.25, position.y);
  c.xy += (tip * vAt.y + vec2(tip.y, -tip.x) * vAt.x) * aPlace.w;
  vLook = vec3(aLook, aMotion.w);
  gl_Position = projectionMatrix * c;
}
`;

/** Unit radius: a round body below, a licking tip above, up to three radii long. */
const FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec3 vLook;
uniform vec3 uTint;
uniform vec3 uDeep;
void main() {
  float power = vLook.x;
  float time = vLook.y;
  float seed = vLook.z;
  float y = vAt.y;
  float up = max(y, 0.0);
  float sway = (texture2D(uNoise, vec2(up * 0.16 - time * 0.55 + seed * 3.0, seed)).r - 0.5) * 2.0;
  float x = vAt.x + sway * up * 0.42;
  // Outline of a drop: a circle that draws out into a point.
  float girth = y < 0.0 ? sqrt(max(0.0, 1.0 - y * y)) : pow(max(0.0, 1.0 - y / 2.9), 1.5);
  float lick = spread(texture2D(uNoise, vec2(vAt.x * 0.22 + seed * 5.0, y * 0.17 - time * 0.8 + seed)).r);
  float f = abs(x) / max(girth * (0.82 + 0.36 * lick), 1e-3);
  float body = 1.0 - smoothstep(0.78, 1.0, f);
  if (body <= 0.0) discard;
  float l = length(vec2(x, y * (y < 0.0 ? 1.0 : 0.62)));
  float core = exp(-l * l * 7.5);
  float shell = pow(saturate(f), 3.0) * body * (1.0 - smoothstep(0.4, 2.6, y));
  float veil = body * (1.0 - f) * (1.0 - smoothstep(0.2, 2.9, y));
  vec3 light = vec3(0.86, 1.0, 1.0) * core * 2.5 + uTint * (shell * 0.85 + veil * 0.45) + uDeep * body * 0.35;
  paint(light * power, body * (0.30 + 0.5 * core + 0.25 * shell) * min(power, 1.0));
}
`;

/** Just enough geometry for the drop: wide at the bottom, narrow at the tip. */
function dropShape(): BufferGeometry {
  const position = [-1, -1.1, 0, 1, -1.1, 0, -1, 0.6, 0, 1, 0.6, 0, -0.55, 3, 0, 0.55, 3, 0];
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(position, 3)).setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5]);
}

interface SoulView {
  id: number;
  seed: number;
  seen: boolean;
  radius: number;
  lastSeen: number;
  readonly trail: Trail;
}

export function createSouls(kit: Kit): SceneSystem {
  const { ctx, clock, ribbons, glints, uniforms } = kit;
  const { anchors, camera, env } = ctx;
  const batch = new LiveBatch(ctx.scene, {
    name: 'souls',
    shape: dropShape(),
    material: effectMaterial('souls', { uNoise: uniforms.uNoise, uTint: { value: COLORS.soul }, uDeep: { value: SOUL_DEEP } }, VERTEX, FRAGMENT),
    layout: { aPlace: 4, aMotion: 4, aLook: 2 },
    capacity: MAX_SOULS,
    order: ORDER.soul,
    reflect: true,
  });
  const views: SoulView[] = Array.from({ length: MAX_SOULS }, () => ({ id: 0, seed: 0, seen: false, radius: 0.1, lastSeen: -10, trail: new Trail(22) }));
  const look: TrailLook = { style: RIBBON.soul, tint: COLORS.soul, strength: 0.8, life: TAIL_LIFE, facing: 0.1, opens: 0, steps: 3, seed: 0 };
  const at = new Vector3();

  /** What the sheath has just swallowed. It rises with every soul and drains by itself, so a stream reads as one swell. */
  let swell = 0;
  let nextRing = 0;
  let nextFlash = 0;

  const viewOf = (orb: OrbState): SoulView | null => {
    let free: SoulView | null = null;
    for (const view of views) {
      if (view.id === orb.id) return view;
      if (!view.seen && clock.now - view.lastSeen > TAIL_LIFE && !free) free = view;
    }
    if (free) {
      free.id = orb.id;
      free.seed = hash(orb.id);
      free.trail.clear();
    }
    return free;
  };

  const devour = (x: number, y: number, z: number, value: number) => {
    const { now } = clock;
    swell = Math.min(9, swell + value);
    // The last stretch: a streak from where the soul was into the mouth of the sheath.
    const dx = x - anchors.sheath.x;
    const dy = y - anchors.sheath.y;
    const dz = z - anchors.sheath.z;
    const reach = 1.15 / Math.max(0.2, Math.hypot(dx, dy, dz));
    const streak = glints.add('comet', now, 0.2, dx * reach, Math.max(dy * reach, -0.4), dz * reach, 0.075);
    streak.to.set(0, 0, 0);
    streak.follow = anchors.sheath;
    streak.tint.copy(COLORS.soul);
    streak.power = 0.9;
    if (now >= nextRing) {
      nextRing = now + 0.09;
      const ring = glints.add('ring', now, 0.17, 0, 0, 0, 0.05);
      ring.follow = anchors.sheath;
      ring.start = 0.42 + swell * 0.03;
      ring.line = 0.022;
      ring.tint.copy(COLORS.soul);
      ring.power = 0.8;
    }
    if (swell > 3 && now >= nextFlash) {
      nextFlash = now + 0.35;
      env.flash(anchors.sheath.x, anchors.sheath.y, anchors.sheath.z, COLORS.soul, 0.9, 0.35, 3.5);
    }
  };

  return {
    name: 'vfx.souls',
    onEvent(event) {
      if (event.type === 'devour') devour(event.x, event.y, event.z, event.value);
      else if (event.type === 'runStart') {
        swell = 0;
        for (const view of views) {
          view.id = 0;
          view.trail.clear();
        }
      }
    },
    update(frame, sim) {
      const { now, dt } = clock;
      const { data } = batch;
      for (const view of views) view.seen = false;
      for (const orb of sim.orbs) {
        const view = viewOf(orb);
        if (!view) continue;
        at.set(orb.px + (orb.x - orb.px) * frame.alpha, orb.py + (orb.y - orb.py) * frame.alpha, orb.pz + (orb.z - orb.pz) * frame.alpha);
        view.seen = true;
        view.lastSeen = now;
        const grown = smooth(0, 0.12, orb.age);
        const pulse = 1 + 0.07 * Math.sin(orb.age * 9 + view.seed * 20);
        view.radius = (0.1 + 0.035 * Math.sqrt(orb.value)) * grown * pulse;
        view.trail.record(now, at, at);
        let i = batch.next();
        data[i++] = at.x;
        data[i++] = at.y;
        data[i++] = at.z;
        data[i++] = view.radius;
        data[i++] = orb.vx;
        data[i++] = orb.vy;
        data[i++] = orb.vz;
        data[i++] = view.seed;
        data[i++] = orb.phase === 'homing' ? 1.1 : 0.95;
        data[i++] = orb.age;
      }
      for (const view of views) {
        if (view.trail.empty) continue;
        look.facing = view.radius * 0.8;
        look.seed = view.seed;
        view.trail.expire(now, TAIL_LIFE);
        view.trail.draw(ribbons, now, camera.position, look);
      }
      batch.flush();

      if (swell > 0.05) {
        const k = Math.min(1, swell / 9);
        glints.draw('halo', anchors.sheath, 0.3 + 0.55 * Math.sqrt(k), 0, COLORS.soul, 0.5 + 1.1 * k, 0.12, 0.6);
        swell *= Math.exp(-dt * 5);
      }
    },
    dispose() {
      batch.dispose();
    },
  };
}
