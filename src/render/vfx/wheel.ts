/** Kiếm Luân: the ring of strokes that the blade wheel writes on the pond, one for each blade, what it stirs up, and how it breaks apart. */
import { Color, PlaneGeometry } from 'three';
import { MAX_BLADES, WHEEL } from '../../game/config';
import type { GameEvent } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { FAMILY_COLORS } from '../palette';
import { LiveBatch } from './batch';
import { inkGlsl, marksGlsl, type Brush } from './brush';
import type { Kit } from './kit';
import { lerp, rand } from './math';
import { COLORS, effectMaterial, ORDER } from './shading';
import type { SparkRecipe } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

const VERTEX = /* glsl */ `
attribute vec4 aPlace; // x, z, presence, angle of the first blade
attribute vec2 aTurn;  // number of blades, brightness
varying vec2 vAt;
varying vec4 vPlace;
varying vec2 vTurn;
void main() {
  vAt = position.xy * 2.0 * ${WHEEL.draw.toFixed(2)};
  vPlace = aPlace;
  vTurn = aTurn;
  gl_Position = projectionMatrix * viewMatrix * vec4(aPlace.x + vAt.x, 0.048, aPlace.y + vAt.y, 1.0);
}
`;

const fragment = (brush: Brush) => /* glsl */ `
varying vec2 vAt;
varying vec4 vPlace;
varying vec2 vTurn;
uniform float uNow;
uniform vec3 uTint;
uniform vec3 uBlades[${MAX_BLADES}];
${inkGlsl(brush)}
${marksGlsl(brush, ['split', 'torn', 'wet'])}
const float TURN = 6.28318;
const float GRIP = ${WHEEL.radius.toFixed(2)};
const float REACH = ${WHEEL.reach.toFixed(2)};
const float DRAW = ${WHEEL.draw.toFixed(2)};
/** The strokes reach from here to here. */
const float INNER = GRIP * 0.55;
const float OUTER = REACH * 1.04;
void main() {
  float l = length(vAt);
  if (l > DRAW) discard;
  float here = vPlace.z;
  float a = atan(vAt.x, vAt.y);
  float px = fwidth(l);

  // It opens from the ronin outwards and closes the same way.
  float open = 1.0 - smoothstep(here * 1.5 - 0.35, here * 1.5, l / DRAW);
  float whole = open * smoothstep(0.0, 0.25, here);

  // Every blade writes one stroke on the water, wet where it is now and dry at the end; the points trail behind the grips.
  float lag = 0.34 * max(0.0, l - GRIP);
  float turned = (vPlace.w - lag - a) / TURN * vTurn.x;
  float behind = fract(turned);
  int blade = int(mod(-floor(turned) + 0.5, vTurn.x));
  float arc = TURN / vTurn.x * mix(GRIP, REACH, 0.6);
  vec2 p = vec2(0.02 + 0.98 * behind, (OUTER - l) / (OUTER - INNER));
  vec3 s = inkAt(MARKS[blade % 3], p, vAt / vec2(arc, OUTER - INNER)) * step(0.0, p.y) * step(p.y, 1.0);
  float fresh = exp(-behind * 4.0);
  float hair = lasts(1.0, behind * arc + float(blade) * 2.3, p.y) - 0.45;
  float off = (p.y - 0.36) / 0.05;
  float core = exp(-off * off) * (0.35 + 1.3 * hair);
  written(s, uBlades[blade] * vTurn.y, 0.85, 0.25 + 0.65 * fresh, core * (0.15 + 1.1 * fresh), whole * stays(lasts(s.y, behind * arc + float(blade) * 1.7, p.y), smoothstep(0.35, 1.0, behind)));
  vec4 strokes = gl_FragColor;

  // The rim: how far the edges cut. One dry stroke that runs round with the wheel.
  float round_ = fract((a - vPlace.w) / TURN + 1.0);
  float press = 0.35 + 0.65 * round_;
  float dry = spread(texture2D(uNoise, vec2(round_ * 2.0, (l - REACH) * 0.35 + 0.5)).r);
  float far = (l - REACH) / (0.06 * press + px);
  float rim = exp(-far * far) * smoothstep(0.02, 0.30, dry + press * 0.45 - 0.2);

  // Beyond the rim the water runs inwards, winding up as it comes.
  float wind = a + 1.9 * log(max(l, 0.1)) + uNow * 0.9;
  float flow = texture2D(uNoise, vec2(wind / TURN * 8.0, l * 0.085 + uNow * 0.42)).r;
  float strand = pow(spread(flow), 5.0) * smoothstep(REACH, REACH + 0.5, l) * (1.0 - smoothstep(REACH + 0.8, DRAW, l));
  paint((uTint * (rim * 0.4 + strand * 0.1) * vTurn.y + INK * (rim * 0.4 + strand * 0.3)) * whole, saturate(rim * 0.6 + strand * 0.35) * whole);
  gl_FragColor += strokes * (1.0 - gl_FragColor.a);
}
`;

/** The drum of light that turns under him: its size, brightness, and how much slower than the blades it goes round, the other way. */
const DRUM = { radius: WHEEL.radius * 0.82, power: 0.2, cover: 0.1, turn: -0.35 };

const DROPS: SparkRecipe = { kind: 'drop', life: [0.3, 0.6], size: [0.025, 0.055], speed: [2.4, 5], spread: 0.25, lift: [0.9, 2.6], scatter: 0.25, drag: 0.8, gravity: 11, glow: 1, cover: 0.4 };
const MOTES: SparkRecipe = { kind: 'mote', life: [0.5, 1.1], size: [0.03, 0.06], speed: [0.4, 1.4], spread: 0.6, lift: [0.8, 2.2], scatter: 0.4, drag: 1.2, gravity: -0.4, glow: 2, cover: 0.35 };
const BURST: SparkRecipe = { kind: 'spark', life: [0.2, 0.42], size: [0.05, 0.1], speed: [7, 15], spread: 0.35, lift: [0, 2], scatter: 0.3, drag: 4, gravity: 6, glow: 2.3, cover: 0.5 };

/** Drops thrown off the rim per second at full speed. */
const SPRAY = 46;
/** Sparks that rise from him per second while the wheel only waits to be called. */
const PROMISE = 9;

export function createWheel(kit: Kit): SceneSystem {
  const { brush, ctx, clock, uniforms, walls, marks, glints, seals, sparks, debris } = kit;
  const { anchors, env } = ctx;
  const tints = Array.from({ length: MAX_BLADES }, () => new Color());
  const batch = new LiveBatch(ctx.scene, {
    name: 'wheel',
    shape: new PlaneGeometry(1, 1),
    material: effectMaterial('wheel', { uNoise: uniforms.uNoise, uNow: uniforms.uNow, uTint: { value: COLORS.soul }, uBrush: brush.uniform, uBlades: { value: tints } }, VERTEX, fragment(brush)),
    layout: { aPlace: 4, aTurn: 2 },
    capacity: 1,
    // Beneath the warnings, like all ink.
    order: ORDER.stroke,
  });
  let owed = 0;
  /** Blades counted when it formed or last had any, so the strokes do not jump as they leave one by one. */
  let arms = 1;
  let flash = 0;

  const groundRing = (x: number, z: number, from: number, to: number, life: number, line: number, power: number) => {
    const ring = marks.add('ring', clock.now, life, x, z, to);
    ring.from = from;
    ring.line = line;
    ring.tint.copy(COLORS.soul);
    ring.power = power;
    ring.cover = 0.35;
  };

  const swell = (x: number, z: number, from: number, to: number, height: number, life: number, power: number) => {
    const wall = walls.add('ripple', clock.now, life, x, 0, z);
    wall.from = from;
    wall.to = to;
    wall.width = 1.1;
    wall.height = height;
    wall.tint.copy(COLORS.soul);
    wall.power = power;
    wall.cover = 0.4;
  };

  const circle = (radius: number, start: number, life: number, line: number, power: number) => {
    const ring = glints.add('ring', clock.now, life, 0, 0, 0, radius);
    ring.follow = anchors.chest;
    ring.start = start;
    ring.line = line;
    ring.stroke = 0.45;
    ring.tint.copy(COLORS.soul);
    ring.power = power;
    ring.cover = 0.4;
  };

  const promise = () => {
    circle(1.05, 0.5, 0.5, 0.08, 0.95);
    sparks.burst(MOTES, 10, anchors.back.x, anchors.back.y, anchors.back.z, 0, 0.5, 0, COLORS.soul);
  };

  const form = (e: Event<'wheelForm'>) => {
    arms = Math.max(1, e.count);
    flash = 1;
    groundRing(e.x, e.z, 0.5, WHEEL.reach * 1.25, 0.6, 0.24, 0.9);
    swell(e.x, e.z, 0.6, WHEEL.reach * 1.2, 0.55, 0.6, 0.9);
    debris.burst(16, e.x, e.z, 2.2, 5);
    env.flash(e.x, 1.4, e.z, COLORS.soul, 1.3, 0.6, 7);
  };

  const release = (e: Event<'wheelRelease'>) => {
    flash = 1;
    groundRing(e.x, e.z, WHEEL.reach * 0.9, WHEEL.draw * 1.05, 0.55, 0.3, 1);
    swell(e.x, e.z, WHEEL.reach * 0.8, WHEEL.draw, 0.7, 0.6, 1);
    circle(2.1, 0.8, 0.4, 0.13, 1.1);
    const start = rand(0, 6.28);
    for (let i = 0; i < 18; i++) {
      const angle = start + (i / 18) * Math.PI * 2;
      const dx = Math.sin(angle);
      const dz = Math.cos(angle);
      sparks.burst(BURST, 1, e.x + dx * WHEEL.radius, 1, e.z + dz * WHEEL.radius, dx, 0.1, dz, COLORS.soul);
    }
    debris.burst(18, e.x, e.z, 3, 6.5);
    env.flash(e.x, 1.4, e.z, COLORS.soul, 1.7, 0.45, 8);
  };

  /** Water off the rim, flying the way the blades go. */
  const spray = (x: number, z: number) => {
    const angle = rand(0, Math.PI * 2);
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    const r = WHEEL.reach * rand(0.8, 1);
    sparks.burst(DROPS, 1, x + sin * r, 0.1, z + cos * r, cos + sin * 0.35, 0.2, -sin + cos * 0.35, COLORS.slash);
    if (Math.random() < 0.3) sparks.burst(MOTES, 1, x + sin * r * 0.7, 0.5, z + cos * r * 0.7, cos, 0.4, -sin, COLORS.soul);
  };

  return {
    name: 'vfx.wheel',
    onEvent(event) {
      switch (event.type) {
        case 'wheelReady':
          promise();
          break;
        case 'wheelForm':
          form(event);
          break;
        case 'wheelTurn':
          debris.burst(3, event.x, event.z, WHEEL.reach, 3.4);
          env.flash(event.x, 1.2, event.z, COLORS.soul, 0.55, 0.5, 6);
          break;
        case 'wheelRelease':
          release(event);
          break;
        default:
      }
    },
    update(frame, { wheel, blades, volley, phase }) {
      const { dt } = clock;
      flash *= Math.exp(-5 * dt);
      const turning = volley.phase === 'wheel';
      if (turning) {
        arms = Math.max(1, blades.length);
        for (const { archetype, slot } of blades) tints[slot]?.copy(FAMILY_COLORS[archetype]);
      }
      const x = lerp(wheel.px, wheel.x, frame.alpha);
      const z = lerp(wheel.pz, wheel.z, frame.alpha);
      if (wheel.presence > 0) {
        const angle = lerp(wheel.pangle, wheel.angle, frame.alpha);
        seals.show(x, 0.052, z, DRUM.radius, 0, Math.PI / 2, angle * DRUM.turn, wheel.presence, COLORS.soul, DRUM.power * wheel.presence * (1 + flash), DRUM.cover * wheel.presence);
        const { data } = batch;
        let i = batch.next();
        data[i++] = x;
        data[i++] = z;
        data[i++] = wheel.presence;
        data[i++] = angle;
        data[i++] = arms;
        data[i++] = 1 + 0.9 * flash;
      }
      batch.flush();

      const promising = wheel.ready && phase === 'playing';
      owed = turning || promising ? owed + dt * (turning ? SPRAY * wheel.presence : PROMISE) : 0;
      for (; owed >= 1; owed--) {
        if (turning) spray(x, z);
        else sparks.burst(MOTES, 1, anchors.back.x, anchors.back.y - 0.4, anchors.back.z, 0, 0.6, 0, COLORS.soul, 0.8);
      }
    },
    dispose() {
      batch.dispose();
    },
  };
}
