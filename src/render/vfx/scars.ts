/**
 * Kiếm Ngân: what the fight leaves on the stone, and on the ice in winter.
 * Third cuts, breakers, spears and lightning carve the ground. A scar glows for
 * a moment, stays for a while and wears away. Water keeps none, and where the ice
 * breaks they are gone with it.
 */
import { PlaneGeometry, type Color, type IUniform, type Object3D } from 'three';
import { BLADES, GIANT, ICE, RUSH } from '../../game/config';
import type { EnemyState, GameEvent, SimState } from '../../game/types';
import { cuts } from '../bladed';
import type { SceneSystem } from '../contracts';
import { FAMILY_COLORS, STORM_COLOR } from '../palette';
import { RingBatch } from './batch';
import { placeOf, type Brush } from './brush';
import { DAIS } from './ground';
import type { Kit } from './kit';
import { CRACKS_GLSL } from './marks';
import { rand } from './math';
import { landerAt } from './lanterns';
import { leaperAt, legsOf } from './pounces';
import { rakes } from './rakes';
import { COLORS, effectMaterial, ORDER } from './shading';
import { fingersOf, layerAt } from './handprints';
import { fistsOf, slammerAt } from './slabs';
import { swingOf } from './swings';
import { flags } from '../../flags';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

/**
 * cut     one straight line, or one that bends round somebody
 * arc     part of a circle, or all of it
 * web     cracks around a hole
 * scorch  where lightning went in: soot, with thin veins
 * vein    what ran on through the stone from the point of a thunder sword
 * rake    four nails side by side. There are many of them, so they are the first to wear away. With a minus as its angle it is drawn
 *         the other way round, and bends to the same side
 */
const KIND = { cut: 0, arc: 1, web: 2, scorch: 3, vein: 4, rake: 5 } as const;

/** Above the stone, and below every other mark. */
const LIFT = 0.032;
/** The oldest goes first. */
const MOST = 48;
/** The stone they are in: its middle, how far from there they may run, how many there are at most, the seconds a scar stays, and how long it then takes
 * to wear away. */
export interface Stone {
  readonly x: number;
  readonly z: number;
  readonly edge: number;
  readonly most: number;
  readonly lasts: number;
  readonly wears: number;
}
/** What fingers have combed wears away sooner. */
const RAKE = { lasts: 5, wears: 2.5 };
/** How little the marks of common foes glow: red means danger, and there is none where they have struck already. */
const SPENT = 0.18;
/** Seconds until all are gone when the season changes or the pond rises. */
const GONE = 0.9;
/** The stone ends a little within the outer edge of its last blocks, which are not quite round. */
const EDGE = DAIS - 0.16;
const DAIS_STONE: Stone = { x: 0, z: 0, edge: EDGE, most: MOST, lasts: 17, wears: 5 };

const vertex = ({ lasts, wears }: Stone) => /* glsl */ `
attribute vec4 aPlace;  // x, z, yaw, kind
attribute vec4 aSize;   // half length or radius, half angle of an arc or bend of a cut, line width, seed
attribute vec4 aGlow;   // rgb and strength of its light while it is fresh
attribute vec2 aTime;   // born, seconds until all of it is there
uniform float uNow;
uniform float uCleared;
varying vec2 vAt;
varying vec2 vWorld;
varying vec2 vToKey;
varying vec4 vSize;
varying vec4 vGlow;
varying vec4 vState;    // kind, age, share that is there, share that is left
uniform vec3 uKeyDir;
void main() {
  float age = uNow - aTime.x;
  bool rake = aPlace.w > 4.5;
  float left_ = 1.0 - (rake ? smoothstep(${RAKE.lasts.toFixed(1)}, ${(RAKE.lasts + RAKE.wears).toFixed(1)}, age) : smoothstep(${lasts.toFixed(1)}, ${(lasts + wears).toFixed(1)}, age));
  if (aTime.x < uCleared) left_ *= 1.0 - smoothstep(0.0, ${GONE.toFixed(1)}, uNow - uCleared);
  bool straight = aPlace.w < 0.5;
  vec2 half_ = straight ? vec2(aSize.x * 0.16 + 0.1 + 0.25 * abs(aSize.y) * aSize.x * aSize.x, aSize.x) : rake ? vec2(aSize.x * 0.2 + aSize.z * 9.0, aSize.x) : vec2(aSize.x + 0.15);
  vec2 p = position.xy * 2.0 * half_ * step(0.0, age) * step(1e-3, left_);
  float s = sin(aPlace.z);
  float c = cos(aPlace.z);
  vAt = p;
  vWorld = vec2(aPlace.x + p.x * c + p.y * s, aPlace.y - p.x * s + p.y * c);
  // Towards the light, as the scar sees it.
  vec2 key = normalize(uKeyDir.xz);
  vToKey = vec2(key.x * c - key.y * s, key.x * s + key.y * c);
  vSize = aSize;
  vGlow = aGlow;
  // Whatever was stopped on its way says how far it had come.
  vState = vec4(aPlace.w, age, aTime.y > 0.0 ? clamp(age / aTime.y, 0.0, 1.0) : 1.0 + aTime.y, left_);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld.x, ${LIFT.toFixed(3)}, vWorld.y, 1.0);
}
`;

const fragment = (vein: string, tall: number, { x, z, edge }: Stone) => /* glsl */ `
uniform sampler2D uBrush;
uniform vec3 uKey;
uniform vec3 uKeyDir;
uniform vec3 uHemi;
uniform float uIce;
uniform vec4 uHoles[${ICE.hole.most}];
varying vec2 vAt;
varying vec2 vWorld;
varying vec2 vToKey;
varying vec4 vSize;
varying vec4 vGlow;
varying vec4 vState;
${CRACKS_GLSL}
/** A furrow that a blade has drawn: along runs from -1 to 1 over reach metres to either side, off is the way to its middle. */
float furrow(float along, float reach, float off, float wide, float seed, float there) {
  float px = fwidth(off) * 0.8;
  float taper = pow(saturate(1.0 - along * along), 0.55) * mix(1.0, 0.55, along * 0.5 + 0.5);
  // The edge skips where the stone is hard, and tears chips out where it is not. The two sides differ.
  float at = along * reach;
  float bite = spread(texture2D(uNoise, vec2(at * 0.19 + seed * 3.0, seed)).r);
  float chips = spread(texture2D(uNoise, vec2(at * 1.3 + seed * 5.0, off > 0.0 ? seed * 7.0 : seed * 9.0 + 0.4)).r);
  float w = wide * taper * (0.15 + 0.75 * smoothstep(0.08, 0.6, bite) + 0.5 * chips * chips);
  return (1.0 - smoothstep(w - px, w + px, abs(off))) * step(along * 0.5 + 0.5, there) * step(0.004, w);
}

/** How deep the ground is cut here. It has one way out: Direct3D takes a function that returns from within its branches for one that may return nothing. */
float carved(vec2 p) {
  float seed = vSize.w;
  float wide = vSize.z;
  float deep = 0.0;
  if (vState.x < 0.5) {
    float along = p.y / vSize.x;
    // Nobody cuts along a ruler; and a second, thinner line runs beside the first for a while.
    float bend = (seed - 0.5) * 0.09 * vSize.x * (1.0 - along * along) + 0.5 * vSize.y * vSize.x * vSize.x * (along * along - 0.5);
    float main_ = furrow(along, vSize.x, p.x - bend, wide, seed, vState.z);
    deep = max(main_, furrow(along * 1.7 + 0.25, vSize.x * 0.6, p.x - bend - wide * 2.6, wide * 0.4, seed + 0.31, vState.z));
  } else if (vState.x < 1.5) {
    float along = atan(p.x, p.y) / vSize.y;
    if (abs(along) <= 1.0) deep = furrow(along, vSize.x * vSize.y, length(p) - vSize.x * (1.0 + 0.012 * sin(along * 5.0 + seed * 6.28)), wide, seed, vState.z);
  } else if (vState.x < 2.5) {
    float line = max(cracks(p, vSize.x, wide, 8.0, 0.0, seed), cracks(p, vSize.x * 0.8, wide * 0.5, 15.0, 0.28, seed + 0.37));
    float pit = 1.0 - smoothstep(0.10, 0.14, length(p) / vSize.x + (texture2D(uNoise, p * 0.5 + seed).r - 0.5) * 0.14);
    deep = max(line, pit);
  } else if (vState.x < 3.5) {
    deep = max(cracks(p, vSize.x, wide, 5.0, 0.0, seed), cracks(p, vSize.x * 0.9, wide * 0.55, 13.0, 0.16, seed + 0.61));
  } else if (vState.x > 4.5) {
    // The hand swings round whoever it belongs to, and the long finger digs deepest.
    float along = p.y / vSize.x * (vSize.y < 0.0 ? -1.0 : 1.0);
    float lane = (p.x - (along * along - 0.35) * vSize.x * 0.2) / (wide * 4.2) + 2.0;
    float n = clamp(floor(lane), 0.0, 3.0);
    float own = abs(n - 1.3);
    deep = furrow(along * (1.0 + 0.16 * own) + 0.07 * (n - 1.5), vSize.x, (lane - n - 0.5) * wide * 4.2, wide * (1.15 - 0.22 * own), seed + n * 0.23, vState.z);
  } else {
    // Drawn with the brush, and mirrored for every other one. It runs from the point outwards.
    vec4 place = ${vein};
    vec2 at = vec2(p.y / vSize.x * 0.5 + 0.5, 0.5 + (seed < 0.5 ? 1.0 : -1.0) * p.x / vSize.x * 0.5 * (place.z - place.x) / (place.w - place.y) / ${tall.toFixed(3)});
    if (at.y >= 0.0 && at.y <= 1.0 && at.x >= 0.0 && at.x <= vState.z) deep = smoothstep(0.25, 0.6, textureLod(uBrush, mix(place.xy, place.zw, at), 0.0).r);
  }
  return deep;
}

void main() {
  float far = length(vWorld${x || z ? ` - vec2(${x.toFixed(3)}, ${z.toFixed(3)})` : ''});
  float stone = 1.0 - smoothstep(${(edge - 0.04).toFixed(3)}, ${edge.toFixed(3)}, far);
  float ground = max(stone, uIce);
  if (ground <= 0.0) discard;
  if (uIce > 0.0) {
    for (int i = 0; i < ${ICE.hole.most}; i++) if (length(vWorld - uHoles[i].xy) < uHoles[i].z * uHoles[i].w) discard;
  }
  float hole = carved(vAt);
  // The lip that faces the light catches it, the other one lies in the shade.
  float lip = clamp(vSize.z * 0.45, 0.011, 0.022);
  float lit = saturate(carved(vAt + vToKey * lip) - hole);
  float dim = saturate(carved(vAt - vToKey * lip) - hole);
  float soot = 0.0;
  if (vState.x > 1.5 && vState.x < 4.5) {
    float l = length(vAt) / vSize.x;
    float grain = spread(texture2D(uNoise, vAt * 0.33 + vSize.w).r);
    soot = pow(saturate(1.0 - l), 1.5) * grain * (vState.x > 2.5 && vState.x < 3.5 ? 0.85 : 0.4);
  }
  // Its edges crumble first.
  float left_ = vState.w;
  float worn = smoothstep(1.0 - left_, 1.0 - left_ + 0.3, spread(texture2D(uNoise, vWorld * 0.41).r) * 0.7 + 0.31);
  vec3 day = uKey * (0.35 + 0.65 * uKeyDir.y) + uHemi;
  vec3 pale = mix(vec3(0.62, 0.78, 0.86), vec3(0.50, 0.46, 0.41), stone);
  vec3 deep = mix(pale * 0.8, vec3(0.030, 0.029, 0.032), stone) * day;
  // It cools in patches, and a vein sooner than the others: there are many of them.
  float patch_ = spread(texture2D(uNoise, vWorld * 0.9 + vSize.w).r);
  float cool = vState.y * (vState.x > 3.5 ? 2.5 : 1.0);
  float heat = exp(-cool * mix(2.6, 0.9, patch_)) * vGlow.a;
  float flare = exp(-cool * 7.0) * vGlow.a;
  vec3 light = deep * hole * 0.86 + pale * day * lit * 0.5;
  light += (mix(vGlow.rgb, kindle(vGlow.rgb), saturate(flare)) * (heat + flare * 0.8) * hole + vGlow.rgb * heat * 0.25 * (lit + dim + soot)) * ground;
  float cover = hole * 0.86 + lit * 0.5 + (dim * 0.4 + soot * 0.6) * stone;
  paint(light * worn * ground, cover * worn * ground);
}
`;

const LAYOUT = { aPlace: 4, aSize: 4, aGlow: 4, aTime: 2 } as const;
/** Where the time of its birth stands in the numbers of a scar. */
const BORN = LAYOUT.aPlace + LAYOUT.aSize + LAYOUT.aGlow;
/** A new scar shines so many times as brightly as its glow says: its heat and its flare. */
const FLARES = 1.8;

export interface Scar {
  kind: keyof typeof KIND;
  x: number;
  z: number;
  yaw?: number;
  /** Half the length of a cut, or the radius of the others. */
  size: number;
  /** Half the angle of an arc, or for a cut that bends one over the radius of its bend: to its left as it runs, or with a minus to its right. */
  angle?: number;
  wide: number;
  delay?: number;
  /** Seconds until all of it is there. */
  drawn?: number;
  tint: Color;
  glow: number;
}

/** The scars of one floor of stone. `uniforms`: besides those of every effect whether it is ice, `uIce`, and since when all are gone, `uCleared`. */
export class Scars {
  readonly batch: RingBatch;
  constructor(scene: Object3D, uniforms: Record<string, IUniform>, brush: Brush, private readonly stone: Stone) {
    const { uNoise, uNow, uKey, uKeyDir, uHemi, uCleared, uIce, uHoles } = uniforms;
    this.batch = new RingBatch(scene, {
      name: 'scars',
      shape: new PlaneGeometry(1, 1),
      material: effectMaterial('scars', { uNoise, uNow, uKey, uKeyDir, uHemi, uCleared, uIce, uHoles, uBrush: brush.uniform }, vertex(stone), fragment(placeOf(brush, 'vein'), brush.tall, stone)),
      layout: LAYOUT,
      capacity: stone.most,
      order: ORDER.scar,
    });
  }
  /** Where its numbers begin. */
  add(now: number, { kind, x, z, yaw = 0, size, angle = 0, wide, delay = 0, drawn = 0, tint, glow }: Scar): number {
    const born = now + delay,
      { lasts, wears } = kind === 'rake' ? RAKE : this.stone,
      { data } = this.batch,
      first = this.batch.next(born + lasts + wears);
    let i = first;
    data[i++] = x;
    data[i++] = z;
    data[i++] = yaw;
    data[i++] = KIND[kind];
    data[i++] = size;
    data[i++] = angle;
    data[i++] = wide;
    data[i++] = Math.random();
    data[i++] = tint.r;
    data[i++] = tint.g;
    data[i++] = tint.b;
    data[i++] = glow;
    data[i++] = born;
    data[i++] = drawn;
    return first;
  }
}

export function createScars(kit: Kit): SceneSystem {
  const { blades, brush, clear, ctx, clock, uniforms } = kit;
  const { env } = ctx;
  const cleared = { value: -1 };
  const ice = { value: 0 };
  const scars = new Scars(ctx.scene, { ...uniforms, uCleared: cleared, uIce: ice, uHoles: env.uniforms.uHoles }, brush, DAIS_STONE);
  const { batch } = scars;

  /** Where its numbers begin, or -1: none stays on open water. */
  const leave = (scar: Scar): number => {
    const { x, z, size } = scar;
    if (ctx.dragon.present || (env.biome !== 'winter' && Math.hypot(x, z) - size > EDGE)) return -1;
    if (env.uniforms.uHoles.value.some((hole) => hole.w > 0 && Math.hypot(x - hole.x, z - hole.y) < hole.z)) return -1;
    return scars.add(clock.now, scar);
  };

  /** The ice they were in is no more. */
  const lose = ({ radius, x, z }: Event<'iceBreak'>) => {
    const { data } = batch;
    for (let i = 0; i < data.length; i += batch.stride) if (Math.hypot(data[i] - x, data[i + 1] - z) < radius) data[i + BORN] = -1e4;
    batch.touch();
  };

  /** Where the last veins began. Swords that come down side by side leave one of them and not a sheaf. */
  const veins = Array.from({ length: 6 }, () => ({ x: 0, z: 0, born: -100 }));
  let latest = 0;
  const crowded = (x: number, z: number): boolean => veins.some((vein) => clock.now - vein.born < APART.seconds && Math.hypot(x - vein.x, z - vein.z) < APART.metres);

  /** Only the third cut and the drawn one go deep enough. */
  const slash = (e: Event<'slash'>) => {
    if (e.combo !== 2 && !e.drawn) return;
    const { start, travel } = swingOf(e);
    const delay = e.duration * start;
    const drawn = e.duration * travel;
    const [dx, dz] = [Math.sin(e.facing), Math.cos(e.facing)];
    const line = (from: number, to: number, wide: number, yaw = e.facing) =>
      leave({ kind: 'cut', x: e.x + (dx * (from + to)) / 2, z: e.z + (dz * (from + to)) / 2, yaw, size: (to - from) / 2, wide, delay, drawn, tint: COLORS.soul, glow: 1 });
    const arc = (middle: number, angle: number, share: number, wide: number) =>
      leave({ kind: 'arc', x: e.x, z: e.z, yaw: e.facing + middle, size: e.range * share, angle, wide, delay, drawn, tint: COLORS.soul, glow: 0.8 });
    if (e.drawn) arc(0, e.halfAngle * 0.9, 0.9, 0.03);
    else if (e.form === 'whirl') arc(1.16, 2.7, 0.86, 0.032);
    else if (e.form === 'thrust') line(0.7, e.range + 0.6, 0.035);
    else if (e.form === 'rise') line(-0.9, e.range * 0.8, 0.045, e.facing - 0.12);
    else line(0.8, e.range + 0.9, 0.055);
  };

  const landed = (e: Event<'bladeImpact'>) => {
    const { archetype, x, z } = e;
    if (archetype === 'slash') return;
    const tint = FAMILY_COLORS[archetype];
    const pose = blades.find(e.bladeId);
    if (pose && archetype === 'pierce') {
      if (crowded(x, z)) return;
      latest = (latest + 1) % veins.length;
      Object.assign(veins[latest], { x, z, born: clock.now });
      const { x: dx, z: dz } = pose.direction;
      const flat = Math.hypot(dx, dz) || 1;
      leave({ kind: 'vein', x: x + (dx / flat) * VEIN, z: z + (dz / flat) * VEIN, yaw: Math.atan2(dx, dz), size: VEIN, wide: 0.03, drawn: 0.07, tint, glow: Math.min(1.6, clear.light / FLARES) });
      return;
    }
    const crush = archetype === 'crush';
    leave({ kind: 'web', x, z, size: crush ? (e.radius || BLADES.crush.impactRadius) * 0.72 : 0.62, wide: crush ? 0.05 : 0.026, tint, glow: crush ? 1 : 0.8 });
  };

  /** The furrow of a long blade that is dragged round him, from one side to the other. */
  const cleft = (foe: EnemyState, sim: Readonly<SimState>) => {
    const facing = sim.telegraphs.find((t) => t.ownerId === foe.id && t.shape === 'sector')?.facing ?? foe.facing;
    const way = foe.encore ? -1 : 1;
    const away = CLEFT.radius - 0.25 * (CLEFT.half * CLEFT.half) / CLEFT.radius;
    leave({ kind: 'cut', x: foe.x + Math.sin(facing) * away, z: foe.z + Math.cos(facing) * away, yaw: facing + (way * Math.PI) / 2, size: CLEFT.half, angle: way / CLEFT.radius, wide: 0.16, delay: 0.03, drawn: 0.19, tint: COLORS.hostile, glow: 0.6 });
  };

  /** The ronin's reflection cuts as deep as he does, and round himself where he goes round. */
  const mirrored = (foe: EnemyState, combo: 0 | 1 | 2, sim: Readonly<SimState>) => {
    const warning = sim.telegraphs.find((t) => t.ownerId === foe.id), facing = warning?.facing ?? foe.facing, reach = warning?.radius ?? 3.1;
    const way = combo === 2 ? 0 : combo === 0 ? 1 : -1, size = combo === 2 ? reach * 0.42 : reach * 0.62, radius = reach * 0.84;
    const away = way ? radius - (0.25 * size * size) / radius : reach * 0.6;
    leave({ kind: 'cut', x: foe.x + Math.sin(facing) * away, z: foe.z + Math.cos(facing) * away, yaw: facing + (way * Math.PI) / 2, size, angle: way / radius, wide: way ? 0.04 : 0.07, delay: 0.02, drawn: 0.08, tint: COLORS.hostile, glow: 0.6 });
  };

  /** The drowned woman holds on to the rim with both hands, and is dragged back from where she reached him. */
  const dragged = ({ x, z, enemyId }: Event<'grasp'>, sim: Readonly<SimState>) => {
    const foe = sim.enemies.find(({ id }) => id === enemyId);
    if (!foe) return;
    for (const side of [1, -1]) {
      const back = foe.facing + Math.PI + side * 0.3;
      const [px, pz] = [Math.cos(foe.facing) * side * 0.42, -Math.sin(foe.facing) * side * 0.42];
      leave({ kind: 'rake', x: x + px + Math.sin(foe.facing) * 0.15, z: z + pz + Math.cos(foe.facing) * 0.15, yaw: back, size: 0.62, wide: 0.036, delay: 0.1, drawn: 0.22, tint: COLORS.hostile, glow: SPENT });
    }
  };

  /** The ends of an umbrella's ribs drag over the ground all the way it has before it. */
  const scratched = (foe: EnemyState, sim: Readonly<SimState>) => {
    const strip = sim.telegraphs.find((t) => t.ownerId === foe.id && t.shape === 'line');
    if (!strip) return;
    const size = (strip.radius - strip.width / 2) / 2;
    if (size > 0.4) leave({ kind: 'rake', x: foe.x + Math.sin(foe.facing) * size, z: foe.z + Math.cos(foe.facing) * size, yaw: foe.facing, size, wide: 0.034, drawn: (2 * size) / RUSH.speed, tint: COLORS.hostile, glow: SPENT });
  };

  /** What a claw takes out of the stone, on the side where the hand comes down. */
  const clawed = (e: Event<'enemyAttack'>, sim: Readonly<SimState>) => {
    const foe = sim.enemies.find(({ id }) => id === e.enemyId);
    if (foe && e.attack === 'sweep' && sim.giant?.enemyId === foe.id) return combed(sim.giant.bearing);
    if (foe && e.attack === 'cleave') return cleft(foe, sim);
    if (foe && e.attack === 'cut' && sim.rival) return mirrored(foe, sim.rival.combo, sim);
    if (foe?.kind === 'kasa' && e.attack === 'rush') return scratched(foe, sim);
    if (!foe || e.attack !== 'claw') return;
    const way = foe.facing + CLAW.turn;
    const away = (foe.height / CLAW.tall) * CLAW.away;
    leave({ kind: 'rake', x: foe.x + Math.sin(way) * away, z: foe.z + Math.cos(way) * away, yaw: way + CLAW.slant, size: 0.9, wide: 0.042, delay: CLAW.lands, drawn: 0.07, tint: COLORS.hostile, glow: SPENT });
  };

  /** Who comes down on claws tears the stone open where they are, and does not shatter it. Whether it did. */
  const pounced = ({ x, z, radius }: Event<'groundImpact'>, sim: Readonly<SimState>): boolean => {
    const foe = leaperAt({ x, z }, sim);
    if (foe?.kind === 'spider') {
      legsOf(foe.facing, (angle) => leave({ kind: 'cut', x: x + Math.sin(angle) * radius * 0.8, z: z + Math.cos(angle) * radius * 0.8, yaw: angle, size: radius * 0.24, wide: 0.05, tint: COLORS.hostile, glow: SPENT }));
      return true;
    }
    if (foe?.kind !== 'fox') return false;
    // Both of her forepaws, which she draws back towards her.
    for (const side of [1, -1]) {
      const way = foe.facing + side * 0.42;
      leave({ kind: 'rake', x: x + Math.sin(way) * radius * 0.62, z: z + Math.cos(way) * radius * 0.62, yaw: way + Math.PI, size: radius * 0.5, wide: 0.045, drawn: 0.1, tint: COLORS.hostile, glow: 0.8 });
    }
    return true;
  };

  /** The four long fingers of Vạn Cốt go over the stone with his arm. If that is stopped, so are they. */
  let raked = -1;
  let rakedFor = 0;
  let rakedAt = 0;
  const combed = (bearing: number) => {
    const { gathers, halfAngle, time, z } = GIANT.sweep;
    // The arm is quicker at the end, and the stone is only the middle of its way.
    const when = (angle: number) => ((1 - angle / halfAngle) / 2) ** (1 / gathers) * time;
    const half = COMB.half / COMB.radius;
    rakedFor = when(-half) - when(half);
    rakedAt = clock.now + when(half);
    raked = leave({ kind: 'rake', x: GIANT.home.x, z: z + COMB.radius, yaw: Math.PI / 2, size: COMB.half, angle: -Math.sign(bearing), wide: COMB.wide, delay: when(half), drawn: rakedFor, tint: COLORS.hostile, glow: 0.9 });
  };
  const hold = (sim: Readonly<SimState>) => {
    if (raked < 0 || rakes(sim)) return;
    const share = (clock.now - rakedAt) / rakedFor;
    if (share < 1) {
      batch.data[raked + BORN + 1] = Math.max(0, share) - 1;
      batch.touch();
    }
    raked = -1;
  };

  /** Two feet of stone as wide as a man, and four cracks from corner to corner. */
  const trodden = ({ x, z, radius }: Event<'groundImpact'>, { facing }: EnemyState) => {
    for (const side of [1, -1]) leave({ kind: 'web', x: x + Math.cos(facing) * side * 0.6, z: z - Math.sin(facing) * side * 0.6, yaw: facing + side, size: radius * 0.34, wide: 0.07, tint: COLORS.hostile, glow: 1 });
    for (let i = 0; i < 4; i++) {
      const way = facing + Math.PI / 4 + (i * Math.PI) / 2, size = radius * 0.3;
      leave({ kind: 'cut', x: x + Math.sin(way) * radius * 0.6, z: z + Math.cos(way) * radius * 0.6, yaw: way, size, wide: 0.085, drawn: 0.08, tint: COLORS.hostile, glow: 1.1 });
    }
  };

  /** Under the hand of Vạn Cốt the stone bursts from every fingertip on, and where his palms meet it splits along the seam. */
  const sealed = ({ x, z, radius }: Event<'groundImpact'>, { giant }: Readonly<SimState>, blow: 'palm' | 'clap') => {
    const crack = (from: number, way: number, size: number, wide: number, fx = x, fz = z) =>
      leave({ kind: 'cut', x: fx + Math.sin(way) * (from + size), z: fz + Math.cos(way) * (from + size), yaw: way, size, angle: rand(-0.12, 0.12), wide, drawn: 0.09, tint: COLORS.hostile, glow: 1 });
    if (!giant) return;
    if (blow === 'clap') for (const way of [1, -1]) crack(0.25, giant.along + (way * Math.PI) / 2, radius * 0.95, 0.1);
    else {
      leave({ kind: 'web', x, z, yaw: 0, size: radius * 0.42, wide: 0.06, tint: COLORS.hostile, glow: 1 });
      fingersOf(ctx.giant.hands[giant.side === 1 ? 0 : 1], (tip, heading) => crack(0.1, heading, radius * rand(0.24, 0.34), 0.075, tip.x, tip.z));
    }
  };

  /** Two fists leave two pits, and from each the stone splits on ahead. Whether it was they, the feet of a lantern or the hands of a giant. */
  const pounded = (e: Event<'groundImpact'>, sim: Readonly<SimState>): boolean => {
    const laid = layerAt(e, sim);
    if (laid) {
      sealed(e, sim, laid);
      return true;
    }
    const lander = landerAt(e, sim);
    if (lander) trodden(e, lander);
    const foe = slammerAt(e, sim);
    if (!foe) return !!lander;
    fistsOf(e, foe.facing, (x, z, side) => {
      leave({ kind: 'web', x, z, yaw: foe.facing + side, size: e.radius * 0.46, wide: 0.06, tint: COLORS.hostile, glow: 1.1 });
      const way = foe.facing + side * 0.55;
      const size = e.radius * 0.34;
      leave({ kind: 'cut', x: x + Math.sin(way) * (size + 0.35), z: z + Math.cos(way) * (size + 0.35), yaw: way, size, angle: side * 0.2, wide: 0.08, drawn: 0.06, tint: COLORS.hostile, glow: 1 });
    });
    return true;
  };

  /** A tail that comes down like a whip: one long furrow, and none of them is straight. */
  const whipped = ({ x, z, facing, length }: Event<'lash'>) => {
    const size = length * 0.42;
    const middle = length - size;
    leave({ kind: 'cut', x: x + Math.sin(facing) * middle, z: z + Math.cos(facing) * middle, yaw: facing, size, angle: (Math.random() - 0.5) * 0.06, wide: 0.075, drawn: 0.05, tint: COLORS.hostile, glow: 0.8 });
  };

  return {
    name: 'vfx.scars',
    onEvent(event, sim) {
      switch (event.type) {
        case 'enemyAttack':
          return flags.savage ? clawed(event, sim) : undefined;
        case 'projectileEnd':
          // Burning oil runs down from where the ball of a lantern bursts.
          if (flags.savage && event.kind === 'wisp') leave({ kind: 'scorch', x: event.x, z: event.z, yaw: event.x * 3 + event.z, size: 0.5, wide: 0.024, delay: 0.06, tint: COLORS.hostile, glow: SPENT });
          return;
        case 'grasp':
          return flags.savage ? dragged(event, sim) : undefined;
        case 'slash':
          return cuts(sim) ? slash(event) : undefined;
        case 'bladeImpact':
          return landed(event);
        case 'recallCleave':
          return leave({ kind: 'arc', x: event.x, z: event.z, yaw: event.x + event.z, size: event.radius * 0.9, angle: Math.PI, wide: 0.03, drawn: 0.17, tint: COLORS.soul, glow: 0.8 });
        case 'issen': {
          const [dx, dz] = [event.toX - event.x, event.toZ - event.z];
          return leave({ kind: 'cut', x: event.x + dx / 2, z: event.z + dz / 2, yaw: Math.atan2(dx, dz), size: Math.hypot(dx, dz) / 2, wide: 0.04, drawn: 0.1, tint: COLORS.soul, glow: 1 });
        }
        case 'thunder':
          // What leaps from one to the next never touches the ground.
          if (event.fromY > SKY) leave({ kind: 'scorch', x: event.x, z: event.z, size: 1.35, wide: 0.03, tint: STORM_COLOR, glow: 1.2 });
          return;
        case 'groundImpact':
          // Those of his own breakers are told by `bladeImpact`.
          if (flags.savage && event.hostile && (pounced(event, sim) || pounded(event, sim))) return;
          if (event.hostile) leave({ kind: 'web', x: event.x, z: event.z, size: Math.min(3.2, event.radius * 0.8), wide: 0.055, tint: COLORS.hostile, glow: 1 });
          return;
        case 'lash':
          return flags.savage ? whipped(event) : undefined;
        case 'iceBreak':
          return lose(event);
        case 'biome':
        case 'runStart':
          cleared.value = clock.now;
          return;
        default:
      }
    },
    update(_, sim) {
      ice.value = env.biome === 'winter' ? 1 : 0;
      hold(sim);
      if (ctx.dragon.present) cleared.value = clock.now;
      batch.flush(clock.now);
    },
    dispose: () => batch.dispose(),
  };
}

/** Lightning that begins above this height comes from the clouds. */
const SKY = 9;
/** The warden's: metres from him to the furrow, and half its length. */
const CLEFT = { radius: 4.2, half: 3.1 };
/** The middle of his hand when it goes round, half the way it has over the stone, and how wide one finger digs. */
const COMB = { radius: 10.1, half: 4.6, wide: 0.1 };
/** Where the nails of a husk so many metres tall meet the ground: how far to its left and ahead, across that way, and seconds after it lets go. */
const CLAW = { tall: 1.6, away: 1.35, turn: 0.22, slant: Math.PI / 2 + 0.3, lands: 0.065 };
/** Half the length of a vein, in metres, and how far and how long another one keeps away from it. */
const VEIN = 1.1;
const APART = { metres: 0.7, seconds: 1 };
