/**
 * Trúc Lâm, the bamboo grove: stalks that shoot out of the pond, sway in the wind, bend before whoever brushes past, and part
 * where something has gone through them. A stalk that is cut is drawn twice: what stands, and what comes down.
 */
import { Color, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, MeshDepthMaterial, Quaternion, Vector3, Vector4, type BufferGeometry, type IUniform, type Material, type MeshStandardMaterial } from 'three';
import { GROVE, TICK } from '../../game/config';
import type { BiomeId, GameEvent, SimState, StalkState } from '../../game/types';
import { LAYER_REFLECT, type RenderContext, type SceneSystem } from '../contracts';
import { WATER_LEVEL } from '../environment';
import { SOUL_COLOR } from '../palette';
import { stylize } from '../stylized';
import { groundAt } from '../vfx/ground';
import { hash } from '../vfx/math';
import { addAfter, extendShader } from './patch';

/** How tall the model is, and how many there can be. */
const TALL = 6;
const MOST = (GROVE.clumps.near + GROVE.clumps.far) * GROVE.stalks;
/** How steeply a sword goes through bamboo, in radians, and how long the teeth are where it is broken instead. */
const SLOPE = 0.9;
const TEETH = 0.24;
/** The tip swings this fast, in radians a second, and comes to rest slowly. Metres that a wind of strength 1 takes it along. */
const SWINGS = 6.4;
const CALMS = 0.1;
const LEANS = 0.34;
/** Whoever comes this close to a stalk pushes it aside, by so many metres at the tip. */
const BRUSH = { near: 0.8, push: 1.5 };
/** The cut can be seen before anything moves; then it slides, and then it topples. */
const PARTS = { waits: 0.07, slides: 0.2, topples: 2.3 };
/** Seconds for which it lies there, and those in which it goes. Before a lord it is quicker. */
const LIES = { cut: [1.3, 2.3], lord: [0.35, 1.35] } as const;
/** The rest of the grove goes at the end of the time that a lord leaves it. */
const LEAVES = [GROVE.fades - 1, GROVE.fades - 0.1] as const;
/** How far around him, as a share of half the height of the picture, the leaves before him are thinned out, and by how much. */
const CLEARS = 0.3;
const THINS = 0.82;
/** The seasons lie on it as on every other leaf. Snow comes by itself. */
const TINTS: Record<BiomeId, Color> = { spring: new Color(1, 1, 1), summer: new Color(0.78, 0.94, 0.8), autumn: new Color(1.42, 1.02, 0.5), winter: new Color(0.86, 0.96, 1) };

const smooth = MathUtils.smoothstep;
const { clamp, lerp } = MathUtils;

const VERTEX_PARS = /* glsl */ `
attribute vec4 aCut;   // the plane at which it ends: where it points, and how far from the foot it lies
attribute vec4 aBend;  // how far its tip is out of line (x and z), from which height on (y), and how hot the cut is
attribute vec3 aStalk; // how much of it has gone, 1 if it was broken and not cut, 1 while its leaves have yet to open
varying vec3 vStalkAt;
varying vec4 vStalkCut;
varying vec4 vStalk;   // heat, how much has gone, broken, a leaf
`;

const VERTEX_BEND = /* glsl */ `
vStalkAt = position;
vStalkCut = aCut;
vStalk = vec4(aBend.w, aStalk.xy, smoothstep(0.0, 0.02, uv.x));
{
  // Leaves lie close to the stalk until they are out of the ground.
  float stalkFree = smoothstep(0.1, 1.9, (instanceMatrix * vec4(transformed, 1.0)).y);
  transformed.xz *= 1.0 - 0.92 * vStalk.w * aStalk.z * (1.0 - stalkFree);
  float stalkUp = max(0.0, transformed.y - aBend.y);
  float stalkShare = min(1.0, stalkUp / (${TALL.toFixed(1)} - aBend.y));
  vec2 stalkOut = aBend.xz * (stalkShare * stalkShare * (1.5 - 0.5 * stalkShare));
  transformed.xz += stalkOut;
  // It gets no longer by bending.
  transformed.y -= dot(stalkOut, stalkOut) * 0.62 / max(stalkUp, 0.6);
}
`;

const FRAGMENT_PARS = /* glsl */ `
varying vec3 vStalkAt;
varying vec4 vStalkCut;
varying vec4 vStalk;
`;

/** Leaves out what lies beyond the cut. Broken bamboo ends in teeth, and those above fit those below. */
const FRAGMENT_CUT = /* glsl */ `
float stalkDeep = dot(vStalkAt, vStalkCut.xyz) - vStalkCut.w;
if (vStalk.z > 0.5) {
  float stalkRound = atan(vStalkAt.z, vStalkAt.x);
  float stalkTooth = abs(fract(stalkRound * 0.955) - 0.5) * 1.3 + abs(fract(stalkRound * 2.546 + 0.3) - 0.5) * 0.7 - 0.5;
  stalkDeep += sign(vStalkCut.y) * stalkTooth * ${TEETH.toFixed(3)};
}
if (stalkDeep < 0.0) discard;
`;

const FRAGMENT_THIN = /* glsl */ `
// The pond hides what is still below, in its mirror as well.
if (vStWorld.y < ${(WATER_LEVEL - 0.1).toFixed(3)}) discard;
{
  // The same at every pixel of a picture, and never in stripes.
  float stalkGrain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  if (vStalk.y > 0.0 && texture2D(uNoise, vStWorld.xy * 0.4 + vStWorld.z * 0.27).r * 0.6 + stalkGrain * 0.4 < vStalk.y * 1.05) discard;
  // Leaves between him and the eye give way. The mirror looks from below, where he is somewhere else.
  if (uStalkEye.w > 0.0 && cameraPosition.y > 0.0) {
    vec2 stalkOff = (vStalkSeen.xy / vStalkSeen.w - uStalkEye.xy) * vec2(uStalkWide, 1.0);
    float stalkNear = (1.0 - smoothstep(0.45, 1.0, length(stalkOff) / uStalkEye.w)) * step(vStalkSeen.w + 0.5, uStalkEye.z);
    if (stalkGrain < stalkNear * ${THINS.toFixed(2)}) discard;
  }
}
`;

/** Leaves are lit as part of their spray, wherever they point: none turns its back on the eye, or the light of the sky behind it would make it grey. */
const FRAGMENT_FACE = /* glsl */ `
{
  vec3 stalkEye = normalize(vViewPosition);
  normal = normalize(normal + stalkEye * max(0.0, 0.45 - dot(normal, stalkEye)) * vStalk.w);
}
`;

/** The wall of the culm is pale all through, and it is dark inside. */
const FRAGMENT_WOOD = /* glsl */ `
if (vStalk.w < 0.5) {
  vec3 stalkWood = vec3(0.83, 0.76, 0.50);
  if (!gl_FrontFacing) diffuseColor.rgb = stalkWood * mix(0.9, 0.1, smoothstep(0.0, 0.28, stalkDeep));
  diffuseColor.rgb = mix(stalkWood, diffuseColor.rgb, smoothstep(0.012, 0.03, stalkDeep));
}
`;

const FRAGMENT_HEAT = /* glsl */ `
totalEmissiveRadiance += mix(uStalkTint, vec3(1.0), 0.45) * (vStalk.x * exp(-stalkDeep * 24.0) * (1.0 - vStalk.w));
`;

interface Sight {
  /** Where he is on the screen, how far away, and how far around him it clears; and how wide the picture is compared to its height. */
  uStalkEye: IUniform<Vector4>;
  uStalkWide: IUniform<number>;
}

const bends = <M extends Material>(material: M, name: string, sight: Sight | null): M =>
  extendShader(material, name, (shader) => {
    addAfter(shader, 'vertexShader', '#include <common>', VERTEX_PARS + (sight ? 'varying vec4 vStalkSeen;' : ''));
    addAfter(shader, 'vertexShader', '#include <begin_vertex>', VERTEX_BEND);
    addAfter(shader, 'fragmentShader', '#include <common>', FRAGMENT_PARS);
    addAfter(shader, 'fragmentShader', '#include <clipping_planes_fragment>', FRAGMENT_CUT + (sight ? FRAGMENT_THIN : ''));
    if (!sight) return;
    Object.assign(shader.uniforms, sight, { uStalkTint: { value: SOUL_COLOR } });
    addAfter(shader, 'vertexShader', '#include <project_vertex>', 'vStalkSeen = gl_Position;');
    addAfter(shader, 'fragmentShader', '#include <common>', 'varying vec4 vStalkSeen;\nuniform vec4 uStalkEye;\nuniform float uStalkWide;\nuniform vec3 uStalkTint;\n#ifndef ST_SNOW\nuniform sampler2D uNoise;\n#endif');
    addAfter(shader, 'fragmentShader', '#include <color_fragment>', FRAGMENT_WOOD);
    addAfter(shader, 'fragmentShader', 'normal *= faceDirection;\n#endif', FRAGMENT_FACE);
    addAfter(shader, 'fragmentShader', '#include <emissivemap_fragment>', FRAGMENT_HEAT);
  });

/** What only the eye knows of a stalk. */
interface Sway {
  /** Metres that its tip is out of line, and how fast it moves. */
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  phase: number;
  /** It is still there. */
  seen: boolean;
}

export function createGrove(ctx: RenderContext): SceneSystem {
  const { anchors, assets, camera, env, scene } = ctx;
  const sight: Sight = { uStalkEye: { value: new Vector4() }, uStalkWide: { value: 1 } };

  const herd = (node: string, count: number, material: MeshStandardMaterial, geometry: BufferGeometry) => {
    const mesh = new InstancedMesh<BufferGeometry, MeshStandardMaterial>(geometry, material, count);
    mesh.name = node;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.layers.enable(LAYER_REFLECT);
    scene.add(mesh);
    return mesh;
  };
  const leafy = (options: Parameters<typeof stylize>[2]) => {
    const material = stylize((assets.parts('grove', 'bamboo_stalk')[0].material as MeshStandardMaterial).clone(), env, options);
    material.side = DoubleSide;
    return material;
  };
  const geometry = assets.parts('grove', 'bamboo_stalk')[0].geometry.clone();
  const extra = (size: number) => new InstancedBufferAttribute(new Float32Array(2 * MOST * size), size).setUsage(DynamicDrawUsage);
  const cuts = extra(4);
  const curves = extra(4);
  const states = extra(3);
  geometry.setAttribute('aCut', cuts).setAttribute('aBend', curves).setAttribute('aStalk', states);
  const stalks = herd('bamboo_stalk', 2 * MOST, bends(leafy({ rim: 0.34, wind: 0.26, snow: true, softNormals: true }), 'bamboo', sight), geometry);
  const depth = bends(new MeshDepthMaterial({ side: DoubleSide }), 'bambooShadow', null);
  stalks.customDepthMaterial = depth;
  const shoots = herd('bamboo_shoot', MOST, leafy({ rim: 0.3, wet: true }), assets.parts('grove', 'bamboo_shoot')[0].geometry.clone());

  const sways = new Map<number, Sway>();
  const at = new Vector3();
  const foot = new Vector3();
  const axis = new Vector3();
  const size = new Vector3();
  const turn = new Quaternion();
  const stands = new Matrix4();
  const falls = new Matrix4();
  const step = new Matrix4();
  const tint = new Color();
  const shade = new Color();
  const UP = new Vector3(0, 1, 0);
  let count = 0;

  /** Writes down the next piece, and returns where it stands in the lists. */
  const put = (place: Matrix4, sway: Sway, bendX: number, bendZ: number, from: number, heat: number, gone: number, broken: boolean, opens: number, scale: number): number => {
    const i = count++;
    const [c, s] = [Math.cos(sway.yaw), Math.sin(sway.yaw)];
    stalks.setMatrixAt(i, place);
    stalks.setColorAt(i, shade);
    // Into the model, which is turned and has a size of its own.
    curves.setXYZW(i, (bendX * c - bendZ * s) / scale, from, (bendX * s + bendZ * c) / scale, heat);
    states.setXYZ(i, gone, broken ? 1 : 0, opens);
    cuts.setXYZW(i, 0, 0, 0, -1);
    return i;
  };
  /** The plane of the cut, which falls off the way the upper part goes. `side` is 1 for what lies above it. */
  const part = (i: number, side: 1 | -1, heading: number, high: number) => {
    const slope = SLOPE;
    cuts.setXYZW(i, Math.sin(heading) * Math.sin(slope) * side, Math.cos(slope) * side, Math.cos(heading) * Math.sin(slope) * side, high * Math.cos(slope) * side);
  };

  const swing = (sway: Sway, { x, z }: Readonly<StalkState>, { player, enemies }: Readonly<SimState>, dt: number, time: number) => {
    const { air } = env;
    const wind = air ? { x: air.uniforms.uAir.value.z, z: air.uniforms.uAir.value.w } : env.uniforms.uWind.value;
    // A grove gives way from one side to the other, as its gust runs through it.
    const gust = air ? LEANS * 1.4 * air.bendAt(x, z) : LEANS * (0.75 + 0.45 * Math.sin(time * 0.83 + sway.phase) + 0.2 * Math.sin(time * 2.1 + sway.phase * 3));
    let toX = wind.x * gust;
    let toZ = wind.z * gust;
    const brush = (bodyX: number, bodyZ: number, radius: number) => {
      const [dx, dz] = [x - bodyX, z - bodyZ];
      const away = Math.hypot(dx, dz);
      if (away > radius + BRUSH.near) return;
      const push = BRUSH.push * (1 - away / (radius + BRUSH.near)) / Math.max(away, 0.05);
      toX += dx * push;
      toZ += dz * push;
    };
    brush(player.x, player.z, 0.35);
    for (const enemy of enemies) if (enemy.anim !== 'death' && enemy.kind !== 'gate') brush(enemy.x, enemy.z, enemy.radius);
    sway.vx += ((toX - sway.x) * SWINGS * SWINGS - sway.vx * 2 * CALMS * SWINGS) * dt;
    sway.vz += ((toZ - sway.z) * SWINGS * SWINGS - sway.vz * 2 * CALMS * SWINGS) * dt;
    sway.x += sway.vx * dt;
    sway.z += sway.vz * dt;
  };

  /** What has been cut off slides down the cut, topples, whips and lies there until it goes. Returns how much of it has gone. */
  const topple = (stalk: Readonly<StalkState>, since: number, scale: number, sway: Sway) => {
    const { at: high, by, heading, lands, x, z } = stalk;
    const [dirX, dirZ] = [Math.sin(heading), Math.cos(heading)];
    const waits = by === 'cut' || by === 'body' ? PARTS.waits : 0;
    const p = clamp((since - waits) / (lands - waits), 0, 1);
    const down = since - lands;
    const [stays, goes] = LIES[by === 'lord' ? 'lord' : 'cut'];
    const gone = smooth(down, stays, goes);
    if (gone >= 1) return;
    const lies = groundAt(x + dirX * 2.5, z + dirZ * 2.5, env.biome) === 'water' ? WATER_LEVEL + 0.03 : 0.07;
    const slid = PARTS.slides * smooth(p, 0, 0.35);
    const drops = smooth(p, 0.3, 1);
    const bounce = down > 0 ? Math.abs(Math.sin(down * 11)) * Math.exp(-down * 6) : 0;
    const angle = (Math.PI / 2) * p ** PARTS.topples - 0.075 * bounce;
    foot.set(x + dirX * (slid * 0.6 + 0.25 * drops), lerp(high - slid * 0.75, lies, drops) + 0.1 * bounce - 0.3 * gone, z + dirZ * (slid * 0.6 + 0.25 * drops));
    falls.makeTranslation(foot).multiply(step.makeRotationAxis(axis.set(dirZ, 0, -dirX), angle)).multiply(step.makeTranslation(-x, -high, -z)).multiply(stands);
    // The tip hangs behind while it falls, and swings up once more when the rest has come to lie.
    const lag = down < 0 ? -1.15 * p * p : -1.15 * Math.exp(-down * 5) * Math.abs(Math.cos(down * 12));
    const keeps = 1 - smooth(since, 0, 0.3);
    const i = put(falls, sway, dirX * lag + sway.x * keeps, dirZ * lag + sway.z * keeps, high / scale, by === 'cut' ? 3.2 * Math.exp(-since * 3.2) : 0, gone, by !== 'cut' && by !== 'lord', 0, scale);
    part(i, 1, heading - sway.yaw, high / scale);
  };

  const draw = (stalk: Readonly<StalkState>, { grove }: Readonly<SimState>, alpha: number, foeAlpha: number, sway: Sway): void => {
    const { age, at: high, by, cut, heading, height, stump, x, z } = stalk;
    const scale = height / TALL;
    const leaves = grove.fades < 0 ? 0 : smooth(grove.fades + (alpha - 1) * TICK, ...LEAVES);
    const now = age + (alpha - 1) * TICK;
    turn.setFromAxisAngle(UP, sway.yaw);
    size.setScalar(scale);
    const own = hash(stalk.id * 3 + 1);
    shade.copy(tint).multiplyScalar(0.84 + 0.26 * own);
    shade.r *= 0.92 + 0.2 * hash(stalk.id * 5 + 2);
    const broken = by !== 'cut' && by !== 'lord';
    if (cut >= 0 || (now < 0 && stump > 0)) {
      // What is left of it.
      const sinks = Math.max(leaves, cut < 0 ? smooth(now, -GROVE.sinks, -0.08) : 0);
      const since = cut < 0 ? 9 : Math.max(0, cut + ((by === 'foe' ? foeAlpha : alpha) - 1) * TICK);
      stands.compose(at.set(x, -(high + 0.3) * sinks, z), turn, size);
      const i = put(stands, sway, 0, 0, 0, by === 'cut' ? 3.2 * Math.exp(-since * 2.4) : 0, leaves, broken, 0, scale);
      part(i, -1, heading - sway.yaw, high / scale);
      if (cut < 0) return;
      stands.compose(at.set(x, 0, z), turn, size);
      topple(stalk, since, scale, sway);
      return;
    }
    if (now <= 0) return;
    // It breaks through, shoots up a little too far, and settles.
    const share = clamp((now - 0.1) / (GROVE.grows - 0.1), 0, 1) - 1;
    const grown = 1 + 1.95 * share * share * share + 0.95 * share * share;
    stands.compose(at.set(x, -(1 - grown) * (height + 0.3), z), turn, size);
    put(stands, sway, sway.x, sway.z, 0, 0, leaves, false, 1 - smooth(now, GROVE.grows, GROVE.grows + 0.4), scale);
  };

  /** Its shoot comes first, and is left behind at the foot. */
  const sprout = (list: readonly Readonly<StalkState>[], alpha: number): number => {
    let sprouts = 0;
    for (const { age, cut, height, id, x, z } of list) {
      const now = age + (alpha - 1) * TICK;
      if (cut >= 0 || now <= 0 || now > 2) continue;
      const up = clamp(now / 0.2, 0, 1) - 1;
      const comes = 1 + 2.7 * up * up * up + 1.7 * up * up;
      const goes = smooth(now, 0.7, 2);
      const scale = (height / TALL) * (0.95 + 0.4 * hash(id));
      turn.setFromAxisAngle(UP, hash(id * 7) * 6.28);
      shoots.setMatrixAt(sprouts++, step.compose(at.set(x, -0.55 * (1 - comes) - 0.6 * goes, z), turn, size.set(scale * (1 + 0.5 * goes), scale, scale * (1 + 0.5 * goes))));
    }
    return sprouts;
  };

  const kick = (x: number, z: number, reach: number, strength: number, list: readonly Readonly<StalkState>[], except = 0) => {
    for (const stalk of list) {
      const sway = sways.get(stalk.id);
      const [dx, dz] = [stalk.x - x, stalk.z - z];
      const away = Math.hypot(dx, dz);
      if (!sway || stalk.id === except || away > reach) continue;
      const push = (strength * (1 - away / reach)) / Math.max(away, 0.3);
      sway.vx += dx * push;
      sway.vz += dz * push;
    }
  };
  const feel = (event: GameEvent, list: readonly Readonly<StalkState>[]) => {
    switch (event.type) {
      case 'groundImpact':
      case 'recallCleave':
        return kick(event.x, event.z, event.radius + 4.5, 9, list);
      case 'skyfall':
      case 'coreBurst':
        return kick(event.x, event.z, event.radius + 5, 10, list);
      case 'toll':
        return event.full ? kick(event.x, event.z, 16, 9, list) : undefined;
      case 'myriadFall':
        return kick(event.x, event.z, 18, 14, list);
      case 'bambooCut':
        return kick(event.x, event.z, 1.8, 3.5, list, event.stalkId);
      case 'bambooSpring': {
        const sway = sways.get(event.stalkId);
        if (!sway) return;
        sway.vx += event.dirX * 13;
        sway.vz += event.dirZ * 13;
        return;
      }
      default:
    }
  };

  // Each is drawn once, too small for any eye, so that none arrives with a hitch.
  shade.setScalar(1);
  for (const mesh of [stalks, shoots]) {
    mesh.setMatrixAt(0, step.makeScale(1e-4, 1e-4, 1e-4));
    mesh.count = 1;
  }
  stalks.setColorAt(0, shade);
  stalks.instanceColor!.setUsage(DynamicDrawUsage);
  cuts.setXYZW(0, 0, 0, 0, -1);
  let rehearsed = false;

  return {
    name: 'grove',
    onEvent(event, sim) {
      if (event.type === 'runStart') sways.clear();
      else if (sim.grove.stalks.length > 0) feel(event, sim.grove.stalks);
    },
    update({ alpha, foeAlpha, foeDt, time }, sim) {
      if (!rehearsed) {
        rehearsed = true;
        return;
      }
      const { stalks: list } = sim.grove;
      count = 0;
      if (list.length === 0) sways.clear();
      tint.copy(TINTS[env.previous]).lerp(TINTS[env.biome], env.blend);
      for (const stalk of list) {
        let sway = sways.get(stalk.id);
        if (!sway) {
          sway = { x: 0, z: 0, vx: 0, vz: 0, yaw: hash(stalk.id) * Math.PI * 2, phase: hash(stalk.id * 11) * 6.28, seen: true };
          sways.set(stalk.id, sway);
        }
        if (stalk.cut < 0) swing(sway, stalk, sim, Math.min(foeDt, 0.05), time);
        draw(stalk, sim, alpha, foeAlpha, sway);
      }
      stalks.count = count;
      stalks.visible = count > 0;
      if (count > 0) for (const list_ of [stalks.instanceMatrix, stalks.instanceColor!, cuts, curves, states]) list_.needsUpdate = true;
      const sprouts = sprout(list, alpha);
      shoots.count = sprouts;
      shoots.visible = sprouts > 0;
      shoots.instanceMatrix.needsUpdate = sprouts > 0;
    },
    beforeRender() {
      if (!stalks.visible) return;
      camera.updateMatrixWorld();
      at.copy(anchors.chest).applyMatrix4(camera.matrixWorldInverse);
      const far = -at.z;
      at.applyMatrix4(camera.projectionMatrix);
      sight.uStalkEye.value.set(at.x, at.y, far, far > 0 ? CLEARS : 0);
      sight.uStalkWide.value = camera.aspect;
    },
    dispose() {
      for (const mesh of [stalks, shoots]) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh.dispose();
      }
      depth.dispose();
    },
  };
}
