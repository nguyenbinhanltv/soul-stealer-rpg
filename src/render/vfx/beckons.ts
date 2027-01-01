/**
 * A round sign at the edge of the picture for what is worth going to beyond it, see ../beckons.ts: a bell, or a boat with its lantern. It is round
 * and of the colour of souls, where the arrows of whoever is about to strike are sharp and red, and it steps back as soon as there is one of those.
 */
import { MathUtils, PlaneGeometry, Vector2 } from 'three';
import { beckonsOf, laneOf, placeOf, type Beckon, type BeckonId } from '../beckons';
import { reachOf, Sight, spread, threatsOf, type Threat } from '../beyond';
import type { SceneSystem } from '../contracts';
import { LiveBatch } from './batch';
import type { Kit } from './kit';
import { clamp01, easeOut } from './math';
import { COLORS, effectMaterial, ORDER } from './shading';

const VERTEX = /* glsl */ `
attribute vec4 aPlace; // middle, from -1 to 1; which way it points, clockwise from straight up; half its size in pixels
attribute vec4 aState; // 0 for the bell and 1 for the boat, how much of it is there, seconds it has been there, nothing
uniform vec2 uScreen;
varying vec2 vAt;
varying vec4 vState;
varying float vWay;
void main() {
  vAt = position.xy * 2.0 * 1.5;
  vState = aState;
  vWay = aPlace.z;
  gl_Position = vec4(aPlace.xy + vAt * aPlace.w * 2.0 / uScreen, 0.0, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec4 vState;
varying float vWay;
uniform vec3 uTint;

/** A bell of the pagodas: nearly straight sides, a round shoulder, a lip, and the loop it hangs by. */
float bell(vec2 p) {
  p.x = abs(p.x);
  float sides = max(p.x - 0.30 - 0.07 * smoothstep(0.05, -0.45, p.y), max(p.y - 0.16, -0.46 - p.y));
  float shoulder = max(length((p - vec2(0.0, 0.16)) * vec2(1.0, 1.15)) - 0.30, 0.16 - p.y);
  float lip = max(p.x - 0.42, abs(p.y + 0.44) - 0.05);
  float loop = abs(length(p - vec2(0.0, 0.54)) - 0.085) - 0.04;
  return min(min(sides, shoulder), min(lip, loop));
}

/** A hull that turns up at both ends, a round roof over the middle of it, and the pole of the ferryman at the stern. */
float boat(vec2 p) {
  float x = abs(p.x);
  float keel = -0.56 + 0.50 * x * x;
  float deck = -0.26 + 0.42 * x * x;
  float hull = max(max(keel - p.y, p.y - deck), x - 0.72);
  float roof = max(length((p - vec2(-0.06, -0.19)) * vec2(1.0, 0.82)) - 0.36, -0.15 - p.y);
  float pole = max(abs(p.x - 0.50 - 0.16 * p.y) - 0.035, abs(p.y - 0.18) - 0.36);
  return min(hull, min(roof, pole));
}

void main() {
  float l = length(vAt);
  float px = max(fwidth(vAt.y), 1e-4);
  float s = sin(vWay);
  float c = cos(vWay);
  // Turned so that up is where it points.
  vec2 q = vec2(vAt.x * c - vAt.y * s, vAt.x * s + vAt.y * c);

  float disc = 1.0 - smoothstep(-px, px, l - 1.0);
  float rim = 1.0 - smoothstep(-px, px, abs(l - 0.93) - 0.055);
  float point = 1.0 - smoothstep(-px, px, max(abs(q.x) * 0.9 + q.y - 1.40, 1.07 - q.y));
  float d = vState.x < 0.5 ? bell(vAt) : boat(vAt);
  float shape = 1.0 - smoothstep(-px, px, d);

  // One breath of light runs out over the rim when it comes.
  float breath = 1.0 + 0.9 * exp(-3.0 * vState.z);
  float line = max(max(rim * 0.85, point), shape);
  float dark = max(disc * 0.74, 0.62 * (1.0 - smoothstep(0.0, 0.10 + px, max(abs(q.x) * 0.9 + q.y - 1.40, 1.07 - q.y))));
  paint(mix(deepen(uTint) * 0.5 * disc, uTint * breath, line) * vState.y, max(dark, line * 0.92) * vState.y);
}
`;

/** Half the size of a sign in CSS pixels: as a share of the shorter side of the picture, and between which limits. */
const SIZE = { share: 0.03, least: 15, most: 28 };
/** Room around it up to the edge, as a share of its size. Its point has to fit in as well. */
const ROOM = 1.55;
/** How much of it is there at first, after it has been seen for so many seconds, and while a blow is coming from beyond the edge. */
const PRESENCE = { fresh: 0.95, settles: 5, later: 0.62, yields: 0.3 };
/** Seconds for which it has to be out of the picture before he is told. Much of that is over sooner. */
const AFTER = 0.5;
const APPEARS = 0.35;
const GOES = 0.25;
/** How quickly it follows on its way along the edge. */
const FOLLOWS = 10;

const KINDS = ['bell', 'boat'] as const satisfies readonly BeckonId[];
const { clamp } = MathUtils;

export function createBeckons(kit: Kit): SceneSystem {
  const { ctx, clock, uniforms } = kit;
  const screen = new Vector2(1600, 900);
  const batch = new LiveBatch(ctx.scene, {
    name: 'beckons',
    shape: new PlaneGeometry(1, 1),
    material: effectMaterial('beckons', { uNoise: uniforms.uNoise, uScreen: { value: screen }, uTint: { value: COLORS.soul } }, VERTEX, FRAGMENT),
    layout: { aPlace: 4, aState: 4 },
    capacity: KINDS.length,
    order: ORDER.edge,
  });
  const views = KINDS.map((id) => ({ id, there: false, gone: 0, age: 0, presence: 0, angle: 0, reach: 0 }));
  const sight = new Sight();
  const home = { x: 0, y: 0 };
  const found: Beckon[] = [];
  const threats: Threat[] = [];
  const angles: number[] = [];
  const arrows: number[] = [];
  const order: number[] = [];
  const known = (x: number, y: number, z: number, id: BeckonId) => sight.isBeyond(x, y, z, views.some((view) => view.id === id && view.there));
  const hidden = (x: number, y: number, z: number) => sight.isBeyond(x, y, z);

  return {
    name: 'vfx.beckons',
    onEvent(event) {
      if (event.type === 'runStart') for (const view of views) view.there = !!(view.presence = 0);
    },
    update(frame, sim) {
      const { dt } = clock;
      ctx.renderer.getSize(screen);
      sight.look(ctx.camera, ctx.anchors.root, screen, ctx.panels);
      sight.whereHeIs(home);
      beckonsOf(sim, known, views[0]!.there, found);
      for (const view of views) view.there = false;
      let most = PRESENCE.fresh;
      const size = clamp(Math.min(screen.x, screen.y) * SIZE.share, SIZE.least, SIZE.most);
      if (found.length > 0) {
        threatsOf(sim, frame.foeAlpha, hidden, threats);
        if (threats.some(({ faint }) => !faint)) most = PRESENCE.yields;
        arrows.length = angles.length = 0;
        for (const { x, y, z } of threats) arrows.push(sight.wayTo(x, y, z));
        for (const { x, y, z } of found) angles.push(sight.wayTo(x, y, z));
        const reachAt = (angle: number) => reachOf(home, Math.sin(angle), -Math.cos(angle), screen.x, screen.y, size * ROOM, ctx.panels);
        spread(angles, size * 2.4, reachAt, order);
        const share = 1 - Math.exp(-FOLLOWS * frame.dt);
        found.forEach(({ id }, i) => {
          const view = views[KINDS.indexOf(id)]!;
          const angle = angles[i]!;
          const reach = laneOf(angle, reachAt(angle), size, arrows);
          if (view.presence <= 0) Object.assign(view, { age: 0, angle, reach });
          view.there = true;
          view.angle += Math.atan2(Math.sin(angle - view.angle), Math.cos(angle - view.angle)) * share;
          view.reach += (reach - view.reach) * share;
        });
      }
      const { data } = batch;
      for (const view of views) {
        view.gone = view.there ? view.gone + dt : 0;
        const wants = view.gone > AFTER ? Math.min(most, view.age > PRESENCE.settles ? PRESENCE.later : 1) : 0;
        view.presence = wants > view.presence ? Math.min(wants, view.presence + dt / APPEARS) : Math.max(wants, view.presence - dt / GOES);
        if (view.presence <= 0) continue;
        view.age += dt;
        const { x, y } = placeOf(home, view.angle, view.reach);
        let at = batch.next();
        data[at++] = (x / screen.x) * 2 - 1;
        data[at++] = 1 - (y / screen.y) * 2;
        data[at++] = view.angle;
        data[at++] = size * (1.25 - 0.25 * easeOut(clamp01(view.age / APPEARS)));
        data[at++] = KINDS.indexOf(view.id);
        data[at++] = view.presence;
        data[at++] = view.age;
        data[at++] = 0;
      }
      batch.flush();
    },
    dispose() {
      batch.dispose();
    },
  };
}
