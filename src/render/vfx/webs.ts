/**
 * Webs of the silk spider: threads across the pond with dew on them, which give under every blade that sticks in them and fly apart
 * where they are cut. The threads on which she lets herself down and with which she casts them are drawn here as well.
 */
import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { SPIDER } from '../../game/config';
import type { GameEvent, SimState, WebState } from '../../game/types';
import { footOf } from '../../game/webs';
import type { SceneSystem } from '../contracts';
import { LiveBatch } from './batch';
import type { Kit } from './kit';
import { rand } from './math';
import { effectMaterial, ORDER } from './shading';
import type { SparkRecipe } from './sparks';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

const { half: HALF, hangs: HANGS, height: HEIGHT, sinks: SINKS, holds: HOLDS } = SPIDER.web;
/** The threads that hold it go on beyond it, to the sides and up into the dark. */
const SHEET = { half: HALF + 0.5, height: HEIGHT + 1.7, across: 26, up: 18 };
/** The middle of the net above the water, and how much wider than high it is. */
const HUB = 1.12;
const WIDE = 2.05;

const VERTEX = /* glsl */ `
attribute vec4 aWeb;    // foot of its middle, heading, seconds since it was hung
attribute vec4 aTear;   // seconds since it tore or -1, where, which way, seed
attribute vec4 aDent0;  // a blade in it: where across and up, how deep, how much it trembles
attribute vec4 aDent1;
uniform float uTime;
uniform vec3 uKeyDir;
varying vec2 vAt;
varying vec4 vTear;
varying float vAge;
varying float vStrain;
varying float vShade;

float dent(vec4 blade, vec2 at) {
  vec2 off = (at - blade.xy) / vec2(0.62, 0.5);
  return blade.z * exp(-dot(off, off)) * (1.0 + 0.5 * blade.w * sin(uTime * 46.0 + blade.x * 9.0));
}

void main() {
  vec2 at = position.xy;
  vec2 side = vec2(cos(aWeb.z), -sin(aWeb.z));
  vec2 ahead = vec2(sin(aWeb.z), cos(aWeb.z));
  // It is held at the rim, and gives most in the middle.
  float slack = max(0.0, 1.0 - pow(abs(at.x) / ${SHEET.half.toFixed(2)}, 2.0)) * smoothstep(0.0, 0.9, at.y);
  float through = slack * (0.045 * sin(uTime * 1.25 + at.x * 1.3 + aTear.w * 20.0) + 0.03 * sin(uTime * 2.1 - at.y * 2.4 + aTear.w * 9.0));
  through += 0.35 * exp(-aWeb.w * 7.0) * sin(aWeb.w * 34.0) * slack;
  vStrain = abs(dent(aDent0, at)) + abs(dent(aDent1, at));
  through += dent(aDent0, at) + dent(aDent1, at);
  vec2 moved = at;
  float torn = aTear.x;
  if (torn >= 0.0) {
    // Both halves fly back from the cut and fall, still held at the sides.
    float away = at.x - aTear.y;
    float near = exp(-abs(away) * 0.75);
    float gust = 1.0 - exp(-torn * 7.0);
    through += aTear.z * near * gust * (0.95 + 0.4 * sin(at.y * 3.1 + aTear.w * 30.0));
    moved.x += sign(away) * near * gust * 0.8;
    moved.y -= at.y * near * min(1.0, 1.9 * torn * torn);
  }
  vAt = at;
  vTear = aTear;
  vAge = aWeb.w;
  vec2 ground = aWeb.xy + side * moved.x + ahead * through;
  // The second sheet is its shadow, laid down where the light would throw it: by that it is seen to stand.
  vShade = position.z;
  if (position.z > 0.5) {
    ground -= uKeyDir.xz / max(uKeyDir.y, 0.35) * moved.y;
    moved.y = 0.035;
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(ground.x, moved.y, ground.y, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
uniform float uTime;
uniform vec3 uKey;
uniform vec3 uHemi;
varying vec2 vAt;
varying vec4 vTear;
varying float vAge;
varying float vStrain;
varying float vShade;

float dice(float a) { return fract(sin(a) * 43758.5453); }
/** A line wherever f is a whole number, so many pixels wide on each side. */
float thread(float f, float wide) {
  float off = abs(fract(f + 0.5) - 0.5) / max(fwidth(f), 1e-5);
  return 1.0 - smoothstep(wide - 0.5, wide + 0.6, off);
}

void main() {
  float metre = max(length(fwidth(vAt)) * 0.7, 1e-5);
  float wide = max(0.62, 0.0055 / metre);
  float seed = vTear.w;
  vec2 off = vec2(vAt.x / ${WIDE.toFixed(2)}, vAt.y - ${HUB.toFixed(2)});
  float angle = atan(off.y, off.x);
  angle += 0.11 * sin(3.0 * angle + seed * 40.0) + 0.07 * sin(5.0 * angle - seed * 23.0);
  float turn = angle / 6.28318;
  float spoke = turn * 17.0;
  float between = fract(spoke);
  // The rings hang a little between two spokes.
  float r = length(off) * (1.0 + 0.16 * 4.0 * between * (1.0 - between) * 0.8);
  float rim = 1.02 + 0.05 * sin(spoke * 2.4 + seed * 11.0);
  float inside = 1.0 - smoothstep(rim - 0.012, rim + 0.012, r);
  float hub = smoothstep(0.07, 0.10, r);
  float ring = r / 0.112 - turn;
  float skipped = step(0.10, dice(floor(ring + 0.5) * 7.13 + floor(spoke) * 3.71 + seed * 91.0));
  float rings = thread(ring, wide * 0.85) * inside * hub * skipped;
  float spokes = thread(spoke, wide) * inside;
  // Every third spoke goes on to what holds it.
  float holds = step(0.5, 1.0 - mod(floor(spoke + 0.5), 3.0)) * thread(spoke, wide * 1.1) * (1.0 - inside);
  holds *= 1.0 - smoothstep(${HEIGHT.toFixed(2)} * 0.9, ${SHEET.height.toFixed(2)}, vAt.y);
  float frame = (1.0 - smoothstep(wide * 1.3 - 0.4, wide * 1.3 + 0.6, abs(r - rim) / max(fwidth(r), 1e-5)));
  float silk = max(max(rings * 0.72, spokes * 0.9), max(holds * 0.75, frame));

  // Dew where two threads meet: drops that light up one after another.
  float drop = dice(floor(ring + 0.5) * 12.9898 + floor(spoke + 0.5) * 78.233 + seed * 5.0);
  float bead = thread(ring, wide * 2.3) * thread(spoke, wide * 2.3) * inside * hub * step(0.45, drop);
  float glint = pow(0.5 + 0.5 * sin(uTime * (1.2 + 1.6 * drop) + drop * 40.0), 6.0);

  // She casts it from the middle outwards.
  float here = smoothstep(0.0, 0.12, vAge / ${HANGS.toFixed(2)} * 1.35 - r / 1.35);
  float fresh = exp(-vAge * 4.5);
  float torn = vTear.x;
  if (torn >= 0.0) {
    float ragged = spread(texture2D(uNoise, vec2(vAt.y * 0.33 + seed, seed * 3.0)).r) - 0.5;
    float gap = abs(vAt.x - vTear.y + ragged * 0.5) - 0.06 - 1.1 * (1.0 - exp(-torn * 5.0)) * (0.55 + 0.45 * ragged);
    here *= smoothstep(-0.05, 0.05, gap);
    float grain = spread(texture2D(uNoise, vAt * 0.23 + seed).r);
    float gone = torn / ${SINKS.toFixed(2)};
    here *= smoothstep(gone * 1.25 - 0.25, gone * 1.25, grain + 0.02) * (1.0 - smoothstep(0.85, 1.0, gone));
  }
  if (here <= 0.003) discard;
  if (vShade > 0.5) {
    paint(vec3(0.0), (silk * 0.42 + inside * 0.1) * here * (1.0 - smoothstep(1.6, 2.6, vAt.y)));
    return;
  }
  // White silk in the light there is, never quite dark, and bright where something strains it.
  vec3 light = min(uHemi * 0.5 + uKey * 0.24, vec3(0.62)) + vec3(0.17, 0.18, 0.2);
  light *= 1.0 + 1.1 * fresh + 1.6 * min(vStrain, 0.5);
  float film = inside * (0.035 + 0.1 * fresh);
  vec3 sum = light * (silk + film) + vec3(1.5, 1.55, 1.6) * bead * (0.12 + 0.9 * glint);
  paint(sum * here, (silk * 0.85 + film * 0.6 + bead * 0.5) * here);
}
`;

const LAYOUT = { aWeb: 4, aTear: 4, aDent0: 4, aDent1: 4 };

function sheet(): BufferGeometry {
  const { across, half, height, up } = SHEET;
  const position: number[] = [];
  const index: number[] = [];
  // The shadow first, so that the threads are drawn over it.
  for (const shade of [1, 0]) {
    const first = position.length / 3;
    for (let j = 0; j <= up; j++) {
      for (let i = 0; i <= across; i++) position.push(half * ((2 * i) / across - 1), (height * j) / up, shade);
      if (j === up) break;
      for (let i = 0; i < across; i++) {
        const k = first + j * (across + 1) + i;
        index.push(k, k + 1, k + across + 1, k + 1, k + across + 2, k + across + 1);
      }
    }
  }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(position, 3)).setIndex(index);
}

const SILK = new Color('#dfe6ea');
const LINT: SparkRecipe = { kind: 'wisp', life: [0.5, 1.2], size: [0.05, 0.13], speed: [0.5, 2.6], spread: 0.8, lift: [0.2, 1.4], scatter: 0.5, drag: 3, gravity: 0.7, glow: 0.7, cover: 0.4 };
const DEW: SparkRecipe = { kind: 'drop', life: [0.3, 0.7], size: [0.018, 0.04], speed: [0.6, 2.8], spread: 0.8, lift: [0.4, 2.2], scatter: 0.5, drag: 0.8, gravity: 11, glow: 1, cover: 0.4 };
const CLINGING: SparkRecipe = { ...LINT, life: [0.25, 0.6], size: [0.04, 0.1], speed: [0.1, 0.8], lift: [0.1, 0.8], scatter: 0.3 };
/** How deep a blade goes in, how deep it hangs in the end, and how quickly it calms down. */
const DENTS = { first: 0.55, last: 0.2, calms: 5 };

export function createWebs(kit: Kit): SceneSystem {
  const { clock, ctx, glints, marks, scraps, sparks, uniforms } = kit;
  const { env, scene } = ctx;
  const batch = new LiveBatch(scene, {
    name: 'webs',
    shape: sheet(),
    material: effectMaterial('webs', { uNoise: uniforms.uNoise, uTime: uniforms.uNow, uKeyDir: uniforms.uKeyDir, uKey: uniforms.uKey, uHemi: uniforms.uHemi }, VERTEX, FRAGMENT),
    layout: LAYOUT,
    capacity: SPIDER.web.most * 3,
    order: ORDER.wall,
    reflect: true,
  });

  const line = (x: number, y: number, z: number, toX: number, toY: number, toZ: number, life: number, power: number) => {
    const streak = glints.add('cut', clock.now, life, x, y, z, 0.022);
    streak.to.set(toX, toY, toZ);
    streak.tint.copy(SILK);
    streak.power = power;
    streak.cover = 0.5;
    streak.pull = 0.1;
  };

  /** Four threads fly from her front legs to where its corners will be. */
  const cast = ({ heading, x, z }: Event<'webSpun'>) => {
    const fromX = x - Math.sin(heading) * 1;
    const fromZ = z - Math.cos(heading) * 1;
    for (const [side, y] of [[-1, 0.1], [1, 0.1], [-0.85, HEIGHT], [0.85, HEIGHT]] as const) {
      const to = footOf({ x, z, heading }, side * HALF);
      line(fromX, 0.95, fromZ, to.x, y, to.z, 0.2, 1);
    }
    sparks.burst(LINT, 6, x, 1, z, Math.sin(heading), 0.2, Math.cos(heading), SILK);
  };

  const snare = ({ dirX, dirZ, x, y, z }: Event<'snared'>) => {
    const ring = glints.add('ring', clock.now, 0.28, x, y, z, 0.8);
    ring.start = 0.12;
    ring.line = 0.035;
    ring.stroke = 0.2;
    ring.tint.copy(SILK);
    ring.power = 0.9;
    ring.cover = 0.35;
    sparks.burst(DEW, 14, x, y, z, dirX, 0.4, dirZ, SILK);
    sparks.burst(LINT, 4, x, y, z, dirX, 0.2, dirZ, SILK);
  };

  const tear = ({ at, blown, by, freed, heading, x, z }: Event<'webTorn'>) => {
    const dirX = Math.sin(heading) * blown;
    const dirZ = Math.cos(heading) * blown;
    const foot = footOf({ x, z, heading }, at);
    const quiet = by === 'age' || by === 'widow';
    sparks.burst(LINT, quiet ? 6 : 12, foot.x, 1.1, foot.z, dirX, 0.3, dirZ, SILK);
    sparks.burst(DEW, quiet ? 6 : 18, foot.x, 1.2, foot.z, dirX, 0.4, dirZ, SILK);
    if (quiet) return;
    scraps.burst(6, foot.x, 1.2, foot.z, dirX, 0.4, dirZ, 2.6, 0.07, SILK);
    if (by === 'step' || by === 'body') return;
    // The cut itself, slantwise from above.
    const lean = 0.45;
    line(foot.x - Math.cos(heading) * lean, HEIGHT + 0.1, foot.z + Math.sin(heading) * lean, foot.x + Math.cos(heading) * lean, 0.15, foot.z - Math.sin(heading) * lean, 0.18, 1.6);
    if (freed > 0) env.flash(foot.x, 1.1, foot.z, kit.ctx.env.palette.lantern, 0.6, 0.25, 4);
  };

  const cling = ({ x, z }: Event<'webbed'>) => {
    const net = marks.add('crack', clock.now, SPIDER.clings + 0.3, x, z, 1.05);
    net.tint.copy(SILK);
    net.power = 0.5;
    net.cover = 0.4;
    sparks.burst(LINT, 10, x, 0.9, z, 0, 0.4, 0, SILK);
  };

  const dents = (data: Float32Array, start: number, web: Readonly<WebState>, { blades }: SimState) => {
    for (let k = 0; k < HOLDS; k++) {
      const i = start + 4 * k;
      const blade = web.torn < 0 ? blades.find(({ id }) => id === web.held[k]) : undefined;
      if (!blade) {
        data[i] = data[i + 1] = data[i + 2] = data[i + 3] = 0;
        continue;
      }
      const dx = blade.x - web.x;
      const dz = blade.z - web.z;
      const way = blade.dx * Math.sin(web.heading) + blade.dz * Math.cos(web.heading) >= 0 ? 1 : -1;
      const calm = Math.exp(-DENTS.calms * blade.phaseTime);
      data[i] = dx * Math.cos(web.heading) - dz * Math.sin(web.heading);
      data[i + 1] = blade.y;
      data[i + 2] = way * (DENTS.last + (DENTS.first - DENTS.last) * calm * Math.cos(blade.phaseTime * 17));
      data[i + 3] = 0.12 + calm;
    }
  };

  return {
    name: 'vfx.webs',
    onEvent(event) {
      if (event.type === 'webSpun') cast(event);
      else if (event.type === 'snared') snare(event);
      else if (event.type === 'webTorn') tear(event);
      else if (event.type === 'webbed') cling(event);
      // She comes down on a thread.
      else if (event.type === 'enemySpawn' && event.kind === 'spider') line(event.x, 11, event.z, event.x, 0.8, event.z, 0.75, 0.9);
    },
    update({ simDt }, sim) {
      const { player, webs } = sim;
      const { data } = batch;
      for (const web of webs) {
        let i = batch.next();
        const start = i + 8;
        data[i++] = web.x;
        data[i++] = web.z;
        data[i++] = web.heading;
        data[i++] = web.age;
        data[i++] = web.torn;
        data[i++] = web.at;
        data[i++] = web.blown;
        data[i++] = (web.id * 0.618) % 1;
        dents(data, start, web, sim);
      }
      batch.flush();
      if (player.webbed > 0 && rand() < simDt * 22) sparks.burst(CLINGING, 1, player.x, rand(0.2, 1.3), player.z, 0, 0.3, 0, SILK);
    },
    dispose: () => batch.dispose(),
  };
}
