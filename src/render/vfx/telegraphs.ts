/** Warnings on the ground: a crisp rim, ink drifting inside, and a fill that touches the rim when the blow lands. */
import { PlaneGeometry, type IUniform, type Scene } from 'three';
import { threats } from './threatPriority';
import { Foils } from '../../engine/foils';
import { flags } from '../../flags';
import { TICK } from '../../game/config';
import type { TelegraphState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { LiveBatch } from './batch';
import type { Kit } from './kit';
import { clamp01, hash } from './math';
import { COLORS, effectMaterial, ORDER } from './shading';

/** The lords of the open world also strike along an arc, which nobody in the Tower does. Its radius is that of the middle line. */
export type Sign = Omit<TelegraphState, 'shape'> & { shape: TelegraphState['shape'] | 'band' };
const SHAPES = { circle: 0, sector: 1, line: 2, band: 3 } as const;
const MAX_SHOWN = 28;
const APPEAR = 0.14;
/** Flash when the blow lands, and the quieter end when its owner was stopped first. */
const SNAP = 0.17;
const CANCEL = 0.16;
/** A blow has stopped him: the line springs apart. Or it has not: the sign flares up once more. */
const BREAK = 0.28;
const FLARE = 0.3;
/** Kept clear of the ground by this much; ground marks lie just above. */
const LIFT = 0.03;
/** Room around the shape for the outer glow, in metres. */
const MARGIN = 0.35;

const VERTEX = /* glsl */ `
attribute float aPattern;
varying float vPattern;
attribute vec4 aPlace;  // x, z, facing, shape
attribute vec4 aSize;   // radius or length, half angle, width, seed
attribute vec4 aState;  // fill, snap (below 0: broken off), presence (above 1: it flares), seconds alive
varying vec2 vAt;       // metres, y forward
varying vec4 vSize;
varying vec4 vState;
varying float vShape;
void main() {
  bool line = aPlace.w > 1.5 && aPlace.w < 2.5;
  float out_ = aSize.x + (aPlace.w > 2.5 ? aSize.z * 0.5 : 0.0);
  vec2 half_ = line ? vec2(aSize.z * 0.5, aSize.x * 0.5) + ${MARGIN.toFixed(2)} : vec2(out_ + ${MARGIN.toFixed(2)});
  vec2 p = position.xy * 2.0 * half_ + vec2(0.0, line ? aSize.x * 0.5 : 0.0);
  float s = sin(aPlace.z);
  float c = cos(aPlace.z);
  vPattern = aPattern;
  vAt = p;
  vSize = aSize;
  vState = aState;
  vShape = aPlace.w;
  vec3 world = vec3(aPlace.x + p.x * c + p.y * s, ${LIFT.toFixed(3)}, aPlace.y - p.x * s + p.y * c);
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

/**
 * Red on stone is as light as the stone, and in black and white it was gone. An even line of bone runs along the edge, with a brush of ink
 * outside it that swells and thins, so that the edge can be seen without its colour.
 */
const EDGED = /* glsl */ `
  float bone = inside * smoothstep(-0.062 - px, -0.046 + px, d);
  light = mix(light, vec3(0.98, 0.90, 0.74), bone);
  cover = mix(cover, 1.0, bone);
  float drawn = mix(0.035, 0.135, swell);
  float ink_ = (1.0 - inside) * (1.0 - smoothstep(drawn - px, drawn + px, d));
  light *= 1.0 - ink_;
  cover = max(cover, ink_ * 0.9);
`;

const FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec4 vSize;
varying vec4 vState;
varying float vShape;
varying float vPattern;
uniform vec3 uTint;
uniform vec3 uOwn;
uniform vec2 uSnow;

/** Signed distance to a slice of a circle that opens forward. */
float slice(vec2 p, float half_, float r) {
  vec2 edge = vec2(sin(half_), cos(half_));
  p.x = abs(p.x);
  float outer = length(p) - r;
  float side = length(p - edge * clamp(dot(p, edge), 0.0, r));
  return max(outer, side * sign(edge.y * p.x - edge.x * p.y));
}
/** Distance to the middle line of an arc that opens forward. */
float arc(vec2 p, float half_, float r) {
  vec2 edge = vec2(sin(half_), cos(half_));
  p.x = abs(p.x);
  return edge.y * p.x > edge.x * p.y ? length(p - edge * r) : abs(length(p) - r);
}

void main() {
  float r = vSize.x;
  float seed = vSize.w;
  float fill = vState.x;
  float snap = vState.y;
  float alive = vState.w;
  float d;       // signed distance to the outline, negative inside
  float front;   // how far this spot is from being reached by the fill, in metres
  if (vShape < 0.5) {
    d = length(vAt) - r;
    front = length(vAt) - r * fill;
  } else if (vShape < 1.5) {
    d = slice(vAt, vSize.y, r);
    front = length(vAt) - r * fill;
  } else if (vShape > 2.5) {
    // The fill grows out of the middle line and reaches both rims at once.
    front = arc(vAt, vSize.y, r);
    d = front - vSize.z * 0.5;
    front -= vSize.z * 0.5 * fill;
  } else {
    vec2 q = abs(vAt - vec2(0.0, r * 0.5)) - vec2(vSize.z, r) * 0.5;
    d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
    front = vAt.y - r * fill;
  }
  float px = max(fwidth(d), 1e-4);
  float inside = 1.0 - smoothstep(-px, px, d);
  if (d > ${MARGIN.toFixed(2)}) discard;

  // Ink adrift on water: broad soft wisps, and slow ripples that follow the outline inwards.
  vec2 warp = texture2D(uNoise, vAt * 0.035 + seed + alive * 0.012).ba - 0.5;
  float cloud = spread(texture2D(uNoise, vAt * 0.060 + warp * 0.55 + seed * 3.0 - alive * 0.02).r);
  float wisp = smoothstep(0.42, 0.95, cloud);
  float ripple = 0.5 + 0.5 * cos((d + (cloud - 0.5) * 0.9) * 7.5 + alive * 5.0);
  ripple = pow(ripple, 5.0) * exp(min(d, 0.0) * 1.1);

  // One line of a loaded brush: sharp on the outside, where it matters, swelling and bleeding inwards.
  float swell = spread(texture2D(uNoise, vAt * 0.13 + seed * 7.0).r);
  float width = mix(0.045, 0.115, swell);
  float rim = inside * smoothstep(-width - px, -width * 0.35 + px, d);
  float near = (d + 0.022) / (0.014 + px * 0.5);
  float spark = inside * exp(-near * near);
  float inner = exp(min(d + width, 0.0) * 2.4) * inside;
  float outline = (1.0 - smoothstep(0.0, 0.12, d)) * (1.0 - inside);

  float px2 = max(fwidth(front), 1e-4);
  float started = step(0.001, fill);
  float filled = (1.0 - smoothstep(-px2, px2, front)) * inside * started;
  float edge = exp(min(front, 0.0) * 3.2) * filled;
  float line = (1.0 - smoothstep(0.022, 0.022 + px2 * 1.5, abs(front + 0.025))) * inside * started;
  float urgency = fill * fill;

  // On snow the ink has to be thicker to stay red instead of turning pink.
  float thick = 1.0 + 0.55 * uSnow.y;
  vec3 ink = deepen(uTint);
  float cover = inside * (0.13 + 0.12 * wisp + 0.10 * ripple) * thick + inner * 0.20 * thick + filled * (0.07 + 0.16 * wisp + 0.08 * urgency * urgency) * thick;
  vec3 light = ink * cover * 1.15 + uTint * inside * (ripple * 0.10 + wisp * 0.045 + inner * 0.14);
  light += uTint * (filled * (0.02 + 0.09 * wisp + 0.05 * urgency) + edge * (0.10 + 0.20 * urgency) + line * (0.80 + 0.35 * urgency));
  cover += line * 0.5;
  light = mix(light, uTint * (0.62 + 0.25 * urgency), rim) + (uTint * 0.75 + kindle(uTint) * 0.12) * spark * (0.7 + 0.6 * urgency);
  cover = mix(cover, 0.96, rim);
  // A dark line outside keeps the rim readable where the ground itself is bright or red.
  cover = max(cover, outline * 0.5);
${flags.savage ? EDGED : ''}

  if (snap > 0.0) {
    // The blow: the shape blazes up and burns away from the middle, with a hot edge where it goes.
    float burn = saturate(1.0 + d / (0.6 * (vShape > 2.5 ? vSize.z : r))) * 0.62 + cloud * 0.38;
    float gone = snap * 1.2 - 0.06;
    float left_ = smoothstep(gone - 0.02, gone + 0.05, burn);
    float brand = exp(-max(burn - gone, 0.0) * 16.0) * left_ * smoothstep(0.0, 0.2, snap);
    float heat = (1.0 - snap) * (1.0 - snap);
    light = (ink * 0.45 + uTint * (0.03 + 0.22 * heat + 0.16 * wisp) + kindle(uTint) * brand * 0.9) * left_;
    light = mix(light, uTint * (0.75 + 0.7 * heat) + kindle(uTint) * heat * 0.5, rim) * inside;
    cover = mix((0.34 + 0.20 * wisp) * thick * left_, 0.9 * (1.0 - snap), rim) * inside;
    light *= 1.0 - snap * snap;
    cover *= 1.0 - snap * snap;
  }
  float flare = max(0.0, vState.z - 1.0);
  light += (uTint + kindle(uTint) * 0.9) * (rim * 2.0 + inner * 0.45) * flare;
  cover = max(cover, (rim + inner * 0.5) * flare);
  if (snap < 0.0) {
    // His blow has broken it off: the line parts into splinters in his own colour, which grow short and thin as they fly out.
    float age = -snap;
    float along = (vShape > 1.5 && vShape < 2.5 ? vAt.y + vAt.x : atan(vAt.x, vAt.y) * r) * 1.45 + seed * 5.0;
    float middle = abs(fract(along) - 0.5) * 2.0;
    float uneven = fract(sin(floor(along) * 12.9898 + seed * 78.233) * 43758.5453);
    float taper = saturate(1.0 - middle / (1.0 - 0.55 * age));
    float out_ = d + 0.04 - age * (0.10 + 0.20 * uneven) - (fract(along) - 0.5) * 0.16 * age;
    float thin = (0.075 - 0.035 * age) * sqrt(taper);
    float shown = (1.0 - smoothstep(thin - px, thin + px, abs(out_))) * step(0.01, taper) * (1.0 - age * age);
    float hot = (1.0 - age) * (1.0 - age);
    light = (uOwn * 0.9 + vec3(0.55) * hot) * shown;
    cover = shown * 0.9;
  }
  if (vPattern > 0.5 && snap == 0.0) {
    float mark = vPattern > 2.5 ? abs(fract(length(vAt) * 1.8) - 0.5)
      : vPattern > 1.5 ? length(fract(vAt * 1.7) - 0.5)
      : abs(fract((vAt.x + vAt.y) * 1.5) - 0.5);
    float stroke = (1.0 - smoothstep(0.07, 0.14, mark)) * inside * (1.0 - rim);
    light += vec3(0.48, 0.40, 0.25) * stroke;
    cover = max(cover, 0.55 * stroke);
  }
  paint(light * vState.z, cover * vState.z);
}
`;

interface View {
  pattern: number;
  id: number;
  owner: number;
  /** Whether a blow has just broken it off, and when one last failed to. */
  foiled: boolean;
  struck: number;
  seen: boolean;
  /** Seconds it still had to run when last seen. */
  left: number;
  /** Clock time the warning ended, or -1 while it runs, and whether the blow landed. */
  ended: number;
  landed: boolean;
  time: number;
  fill: number;
  shape: number;
  x: number;
  z: number;
  facing: number;
  radius: number;
  halfAngle: number;
  width: number;
}

export function createTelegraphs(kit: Kit): SceneSystem {
  const { ctx, clock, uniforms } = kit;
  const layer = createTelegraphLayer(ctx.scene, uniforms.uNoise, ctx.env.uniforms.uSnow);
  const foils = new Foils();
  return {
    name: 'vfx.telegraphs',
    onEvent(event, sim) {
      if (event.type === 'runStart') layer.clear();
      const foil = flags.foils ? foils.read(event, sim.enemies) : null;
      if (foil && event.type === 'hit') layer.struck(event.enemyId, foil === 'foiled', clock.now);
    },
    update(frame, sim) {
      if (flags.foils) foils.look(sim.enemies);
      layer.draw(sim.telegraphs, sim.player, frame, clock.now, ctx.env.patterns);
    },
    dispose: layer.dispose,
  };
}

/** Same ink, wind-up timing and hit flash for the arena and the persistent world. */
export function createTelegraphLayer(scene: Scene, noise: IUniform, snow: IUniform) {
  const batch = new LiveBatch(scene, {
    name: 'telegraphs',
    shape: new PlaneGeometry(1, 1),
    material: effectMaterial('telegraphs', { uNoise: noise, uSnow: snow, uTint: { value: COLORS.hostile }, uOwn: { value: COLORS.soul } }, VERTEX, FRAGMENT),
    layout: { aPlace: 4, aSize: 4, aState: 4, aPattern: 1 },
    capacity: MAX_SHOWN,
    order: ORDER.telegraph,
  });
  const views: View[] = Array.from({ length: MAX_SHOWN }, () => ({ pattern: 0, id: 0, owner: 0, foiled: false, struck: -1, seen: false, left: 0, ended: -1, landed: false, time: 0, fill: 0, shape: 0, x: 0, z: 0, facing: 0, radius: 1, halfAngle: 1, width: 1 }));

  const viewOf = (t: Sign): View | null => {
    let free: View | null = null;
    for (const view of views) {
      if (view.id === t.id) return view;
      if (!view.id && !free) free = view;
    }
    if (free) {
      free.id = t.id;
      free.owner = t.ownerId;
      free.foiled = false;
      free.struck = -1;
      free.ended = -1;
    }
    return free;
  };

  return {
    mesh: batch.mesh,
    clear() {
      for (const view of views) view.id = 0;
    },
    /** A blow has met whoever strikes here, and has broken his attack off, or has not. */
    struck(owner: number, foiled: boolean, now: number) {
      for (const view of views) {
        if (!view.id || view.owner !== owner) continue;
        view.foiled = foiled;
        view.struck = now;
      }
    },
    draw(
      list: readonly Sign[],
      player: { threatId: number; x: number; z: number },
      frame: { foeAlpha: number; simDt: number },
      now: number,
      patterns: boolean,
      aboveEffects = false,
    ) {
      batch.mesh.renderOrder = aboveEffects ? ORDER.glint + 1 : ORDER.telegraph;
      const { data } = batch;
      for (const view of views) view.seen = false;
      const selected = threats(list, player.threatId, player.x, player.z, MAX_SHOWN);
      for (const t of selected) {
        let view = viewOf(t);
        // A fading marker must never deny a live attack its slot.
        if (!view) {
          const obsolete = views.find(v => !v.seen && !selected.some(s => s.id === v.id));
          if (obsolete) { obsolete.id = 0; view = viewOf(t); }
        }
        if (!view) continue;
        view.seen = true;
        view.time = Math.max(0, t.time - TICK * (1 - frame.foeAlpha));
        view.fill = clamp01(view.time / t.duration);
        view.left = t.duration - t.time;
        view.pattern = !patterns ? 0 : t.ownerId > 0 && player.threatId === t.ownerId ? 3 : t.shape === 'circle' ? 2 : 1;
        view.shape = SHAPES[t.shape];
        view.x = t.x;
        view.z = t.z;
        view.facing = t.facing;
        view.radius = t.radius;
        view.halfAngle = t.halfAngle;
        view.width = t.width;
      }
      for (const view of views) {
        if (!view.id) continue;
        let snap = 0;
        let presence = Math.min(1, view.time / APPEAR);
        if (!view.seen) {
          if (view.ended < 0) {
            view.ended = now;
            // It is taken off the field on the very tick it runs out, or earlier if its owner was stopped.
            view.landed = view.left <= frame.simDt + TICK * 0.5;
          }
          const since = now - view.ended;
          const broken = view.foiled && !view.landed;
          if (since >= (view.landed ? SNAP : broken ? BREAK : CANCEL)) {
            view.id = 0;
            continue;
          }
          if (view.landed) {
            view.fill = 1;
            snap = Math.max(0.001, since / SNAP);
          } else if (broken) {
            presence = 1;
            snap = -Math.max(0.001, since / BREAK);
          } else presence *= 1 - since / CANCEL;
        } else if (view.struck >= 0 && !view.foiled && now - view.struck < FLARE) presence += (1 - (now - view.struck) / FLARE) ** 2;
        let i = batch.next();
        data[i++] = view.x;
        data[i++] = view.z;
        data[i++] = view.facing;
        data[i++] = view.shape;
        data[i++] = view.radius;
        data[i++] = view.halfAngle;
        data[i++] = view.width;
        data[i++] = hash(view.id);
        data[i++] = view.fill;
        data[i++] = snap;
        data[i++] = presence;
        data[i++] = view.time;
        data[i++] = view.pattern;
      }
      batch.flush();
    },
    dispose() {
      batch.dispose();
    },
  };
}
