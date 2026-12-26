/** Sát Khí: an arrowhead at the edge of the picture for everybody who is about to strike from beyond it, filling up until the blow falls. */
import { Color, MathUtils, PlaneGeometry, Vector2 } from 'three';
import { MOST, reachOf, Sight, spread, threatsOf, type Threat } from '../beyond';
import type { SceneSystem } from '../contracts';
import { LiveBatch } from './batch';
import type { Kit } from './kit';
import { clamp01, easeOut, lerp } from './math';
import { COLORS, effectMaterial, ORDER } from './shading';

const VERTEX = /* glsl */ `
attribute vec4 aPlace;  // middle, from -1 to 1; which way it points, clockwise from straight up; half its size in pixels
attribute vec4 aState;  // how full, how much of it is there, how sharp a warning, blaze
uniform vec2 uScreen;
varying vec2 vAt;
varying vec4 vState;
void main() {
  vAt = position.xy * 2.0 * 1.3;
  vState = aState;
  float s = sin(aPlace.z);
  float c = cos(aPlace.z);
  vec2 p = vec2(vAt.x * c + vAt.y * s, vAt.y * c - vAt.x * s) * aPlace.w;
  gl_Position = vec4(aPlace.xy + p * 2.0 / uScreen, 0.0, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec4 vState;
uniform vec3 uTint;
uniform vec3 uCalm;
uniform float uNow;

/** Signed distance to a blade with its point ahead and two barbs behind, like the head of an arrow. */
float head(vec2 p) {
  p.x = abs(p.x);
  // Its edges curve like those of a leaf.
  p.x -= 0.10 * smoothstep(-0.7, 0.3, p.y) * (1.0 - smoothstep(0.3, 1.0, p.y));
  float outer = dot(p - vec2(0.0, 1.0), normalize(vec2(1.62, 0.66)));
  float inner = dot(p - vec2(0.0, -0.26), normalize(vec2(-0.40, -0.66)));
  return max(outer, inner);
}

void main() {
  float full = vState.x;
  float sharp = vState.z;
  float blaze = vState.w;
  float d = head(vAt);
  float px = max(fwidth(vAt.y), 1e-4);
  float inside = 1.0 - smoothstep(-px, px, d);
  // From the barbs to the point. It gets there when the blow falls.
  float front = vAt.y - mix(-0.68, 1.02, full);
  float filled = (1.0 - smoothstep(-px, px, front)) * inside * sharp;
  float line = (1.0 - smoothstep(0.035, 0.035 + px * 1.5, abs(front + 0.03))) * inside * sharp;
  float grain = spread(texture2D(uNoise, vAt * 0.21 + uNow * 0.05).r);
  float rim = inside * smoothstep(-0.13 - px, -0.07, d);
  // The ink it is painted on, which bleeds a little.
  float bleed = 1.0 - smoothstep(0.0, 0.20 + 0.12 * grain, d);

  vec3 tint = mix(uCalm, uTint, sharp);
  vec3 light = deepen(tint) * inside * (0.35 + 0.25 * grain);
  light += tint * filled * (0.42 + 0.22 * grain + 0.25 * full);
  light = mix(light, tint * (0.78 + 0.45 * full * sharp), rim);
  light += (tint * 0.9 + kindle(tint) * 0.35) * line;
  light += (tint + kindle(tint) * 0.6) * blaze * (inside + 0.5 * bleed);
  float cover = max(bleed * 0.62, inside * 0.9);
  paint(light * vState.y, cover * vState.y);
}
`;

/** Half the size of an arrow in CSS pixels: as a share of the shorter side of the picture, and between which limits. */
const SIZE = { share: 0.026, least: 13, most: 34 };
/** How it grows until the blow falls, and how small one is that only says where somebody is. */
const GROWS = [0.92, 1.4] as const;
const FAINT = { size: 0.7, presence: 0.6 };
/** Room around the largest arrow, as a share of its size. */
const ROOM = 1.5;
/** Seconds in which one appears, and one that only says where somebody is; in which it goes; and in which the blow burns out. */
const APPEARS = 0.12;
const SETTLES = 0.7;
const GOES = 0.16;
const BLAZE = 0.3;
/** How quickly it follows on its way along the edge. */
const FOLLOWS = 16;

interface View {
  id: number;
  seen: boolean;
  /** Seconds it has been there, and how much of it is there. */
  age: number;
  presence: number;
  angle: number;
  reach: number;
  sharp: number;
  due: number;
  blaze: number;
}

const { clamp } = MathUtils;

export function createBeyond(kit: Kit): SceneSystem {
  const { ctx, clock, uniforms } = kit;
  const screen = new Vector2(1600, 900);
  const batch = new LiveBatch(ctx.scene, {
    name: 'beyond',
    shape: new PlaneGeometry(1, 1),
    material: effectMaterial('beyond', { uNoise: uniforms.uNoise, uNow: uniforms.uNow, uScreen: { value: screen }, uTint: { value: COLORS.hostile }, uCalm: { value: new Color(0.96, 0.9, 0.82) } }, VERTEX, FRAGMENT, { depthTest: false }),
    layout: { aPlace: 4, aState: 4 },
    // Those that are on their way out may still be there when others come.
    capacity: MOST * 2,
    order: ORDER.edge,
  });
  const views: View[] = [];
  const threats: Threat[] = [];
  const angles: number[] = [];
  const order: number[] = [];
  const sight = new Sight();
  const home = { x: 0, y: 0 };
  const isBeyond = (x: number, y: number, z: number, id: number) => sight.isBeyond(x, y, z, views.some((view) => view.id === id));

  return {
    name: 'vfx.beyond',
    onEvent(event) {
      if (event.type === 'runStart') views.length = 0;
    },
    update(frame, sim) {
      const { dt } = clock;
      ctx.renderer.getSize(screen);
      sight.look(ctx.camera, ctx.anchors.root, screen, ctx.panels);
      threatsOf(sim, frame.foeAlpha, isBeyond, threats);
      const base = clamp(Math.min(screen.x, screen.y) * SIZE.share, SIZE.least, SIZE.most);
      for (const view of views) view.seen = false;
      if (threats.length > 0) {
        const radius = base * ROOM;
        sight.whereHeIs(home);
        angles.length = 0;
        for (const { x, y, z } of threats) angles.push(sight.wayTo(x, y, z));
        const reachAt = (angle: number) => reachOf(home, Math.sin(angle), -Math.cos(angle), screen.x, screen.y, radius, ctx.panels);
        spread(angles, base * 2, reachAt, order);
        const share = 1 - Math.exp(-FOLLOWS * frame.dt);
        threats.forEach(({ id, due, faint }, i) => {
          const angle = angles[i];
          const reach = reachAt(angle);
          let view = views.find((other) => other.id === id);
          if (!view) views.push((view = { id, seen: true, age: 0, presence: 0, angle, reach, sharp: faint ? 0 : 1, due: 0, blaze: 0 }));
          view.seen = true;
          view.angle += Math.atan2(Math.sin(angle - view.angle), Math.cos(angle - view.angle)) * share;
          view.reach += (reach - view.reach) * share;
          view.sharp += ((faint ? 0 : 1) - view.sharp) * share;
          if (due >= 1 && view.due < 1) view.blaze = 1;
          view.due = due;
        });
      }
      const { data } = batch;
      for (let i = views.length - 1; i >= 0; i--) {
        const view = views[i];
        view.age += dt;
        view.blaze = Math.max(0, view.blaze - dt / BLAZE);
        const most = lerp(FAINT.presence, 1, view.sharp);
        view.presence = view.seen ? Math.min(most, view.presence + dt / lerp(SETTLES, APPEARS, view.sharp)) : view.presence - dt / GOES;
        if (view.presence <= 0 && !view.seen) {
          views.splice(i, 1);
          continue;
        }
        const settled = easeOut(view.age / 0.22);
        // It comes from outside, and knocks against the edge as the blow falls.
        const away = view.reach + base * (0.8 * (1 - settled) + 0.35 * view.blaze);
        const x = home.x + Math.sin(view.angle) * away;
        const y = home.y - Math.cos(view.angle) * away;
        let at = batch.next();
        data[at++] = (x / screen.x) * 2 - 1;
        data[at++] = 1 - (y / screen.y) * 2;
        data[at++] = view.angle;
        data[at++] = base * lerp(FAINT.size, lerp(GROWS[0], GROWS[1], view.due * view.due), view.sharp) * (1 + 0.5 * (1 - settled));
        data[at++] = view.due;
        data[at++] = clamp01(view.presence);
        data[at++] = view.sharp;
        data[at++] = view.blaze * view.blaze;
      }
      batch.flush();
    },
    dispose() {
      batch.dispose();
    },
  };
}
