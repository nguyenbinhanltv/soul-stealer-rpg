/**
 * Âm Binh, the soldiers of the night. They wade through the mist that they bring along, in step, and look at nobody until their gong
 * sounds. Then every head turns at once, and their eyes burn as long as they are looking. The pond shows nothing of them, and the
 * moon throws no shadow behind them: that is how he knows what they are.
 */
import { BufferAttribute, Color, DoubleSide, DynamicDrawUsage, Euler, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, Quaternion, Vector3, type BufferGeometry, type IUniform, type MeshStandardMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ARENA, ARMY } from '../../game/config';
import { placeOf } from '../../game/army';
import { turnBetween } from '../../game/math';
import type { ArmyState, GameEvent } from '../../game/types';
import { AIR_GLSL } from '../air';
import type { FrameInfo, RenderContext, SceneSystem } from '../contracts';
import { DEAD_COLOR, HOSTILE_COLOR } from '../palette';
import { stylize } from '../stylized';
import { addAfter, extendShader } from './patch';

const { clamp, damp, lerp, smoothstep: smooth } = MathUtils;

const PARTS = ['body', 'head', 'spear', 'pole', 'flag', 'yoke', 'gong', 'mallet', 'horse', 'lord', 'mask'] as const;
type Part = (typeof PARTS)[number];

const { column, gaze, gong } = ARMY;
const SOLDIERS = column.filter(({ who }) => who !== 'gong' && who !== 'lord' && who !== 'horse');
const SPEARS = column.filter(({ who }) => who === 'spear');
const FLAGS = column.filter(({ who }) => who === 'flag');
const behindOf = (one: 'gong' | 'lord' | 'horse') => column.find(({ who }) => who === one)!.behind;
/** The horse takes the room of two. */
const RIDER = (behindOf('horse') + behindOf('lord')) / 2;

/** Spears in the air, and those that stick in the pond. */
const THROWN = 6;
const COUNT: Record<Part, number> = { body: SOLDIERS.length, head: SOLDIERS.length, spear: SPEARS.length + THROWN, pole: FLAGS.length, flag: FLAGS.length, yoke: 1, gong: 1, mallet: 1, horse: 1, lord: 1, mask: 1 };

/** Metres to a step, how far they rise with it, and how far they lean from one foot to the other. */
const STEP = { long: 0.95, lifts: 0.055, rolls: 0.035, leans: 0.07 };
/** Metres from the rim inwards over which they gather out of the mist. */
const GATHERS = 3.6;
/** Radians a head can turn, the rest is for the shoulders; how fast it does so, as one when the gong sounds, and slowly back; and how far it is thrown back, or their hats would hide what looks at him. */
const LOOKS = { most: 1.5, turns: 26, back: 3.5, nods: -0.62 };
/** Metres from the neck to the brim of a hat. */
const BRIM = 0.3;
/** Height of the hook the gong hangs from, as in scripts/blender/models/army.py; how far it swings, and how fast. */
const HOOK = 1.4;
const SWINGS = { far: 0.42, pace: 5.2, dies: 1.1 };
/** The mallet: how it is held, how far it is drawn back, and how it lies on the bronze. */
const MALLET = { rests: 0.5, back: -1.05, strikes: 1.92, follows: 9 };
/** Spears are lowered at him: how far, and how fast. */
const AIMS = { low: 1.18, rate: 7 };
/** Seconds in which the one who leads them goes down and comes up again. */
const BOW = { down: 0.9, stays: 1.5, up: 2.6, deep: 0.42, nods: 0.5 };
/** A thrown spear: how high it flies, and seconds until it has gone after it has struck. */
const FLIES = { high: 5.5, sticks: 1.1 };

const VERTEX_PARS = /* glsl */ `
attribute float aGlow;
/** How much of him is there, his own number (those on the horse and the horse come last), and how his eyes burn. */
attribute vec3 aWho;
varying float vGlow;
varying vec3 vWho;
#ifndef ST_WIND
uniform float uTime;
#endif
`;

const VERTEX = /* glsl */ `
vGlow = aGlow;
vWho = aWho;
// From afar two eyes are two points: they grow as they burn.
transformed += normal * step(0.9, aGlow) * 0.034 * max(0.0, aWho.z - 0.6);
#ifdef ARMY_FLAG
{
  float fOut = position.x;
  float fBeat = FLUTTERS * 3.4 + aWho.y * 2.7;
  float fBlown = fOut * BLOWN;
  transformed.z += fBlown * (0.20 * sin(position.x * 4.6 - fBeat) + 0.09 * sin(position.x * 8.3 + position.y * 3.0 - fBeat * 1.7));
  transformed.y += fBlown * 0.05 * sin(position.x * 3.1 - fBeat * 0.8);
}
#endif
`;

/** What the flags flutter by: a clock and a force. With a wind of its own the scenery gives them both, see air.ts. */
const PLAIN_WIND = /* glsl */ `
#define FLUTTERS uTime
#define BLOWN 1.0
`;
const OPEN_WIND = /* glsl */ `
${AIR_GLSL}
#define FLUTTERS uAirTime
#define BLOWN (0.45 + 1.1 * bendAt((modelMatrix * instanceMatrix[3]).xz, 0.0))
`;

const FRAGMENT_PARS = /* glsl */ `
varying float vGlow;
varying vec3 vWho;
uniform float uTime;
uniform vec3 uMoon;
uniform vec3 uEyes;
`;

/** Nobody has feet: below the knees there is only mist, and where they come from and go to there is nothing else. */
const FRAGMENT_MIST = /* glsl */ `
float gThick = min(smoothstep(0.04, 1.3, vStWorld.y), vWho.x);
float gGrain = texture2D(uNoise, vec2(vStWorld.x * 0.42 + vStWorld.z * 0.31, vStWorld.y * 0.34 - uTime * 0.055) + vWho.y * 0.17).r;
float gEdge = gGrain + 0.14 - (1.0 - gThick) * 1.2;
if (gEdge < 0.0) discard;
`;

const FRAGMENT = /* glsl */ `
{
  float gGrey = dot(diffuseColor.rgb, vec3(0.30, 0.59, 0.11));
  // The moon has washed them out, all but their flags.
  #ifdef ARMY_FLAG
  float gWashed = 0.05;
  #else
  float gWashed = 0.32;
  #endif
  diffuseColor.rgb = mix(diffuseColor.rgb, gGrey * vec3(0.84, 0.93, 1.08), gWashed);
  float gFacing = saturate(dot(normalize(normal), normalize(vViewPosition)));
  float gRim = pow(1.0 - gFacing, 2.4) * (gWashed > 0.1 ? 1.0 : 0.25);
  // What burns in his skull falls on his own shoulders.
  totalEmissiveRadiance += uEyes * (0.034 * max(0.0, vWho.z - 0.6) * step(vWho.y, 20.5) * smoothstep(1.05, 1.45, vStWorld.y));
  totalEmissiveRadiance += uMoon * (gRim * 0.5 + 0.04 + 0.4 * (1.0 - smoothstep(0.0, 0.16, gEdge)) * step(gThick, 0.99));
  totalEmissiveRadiance += uEyes * (vGlow * vWho.z);
}
`;

interface Flight {
  fromX: number;
  fromZ: number;
  x: number;
  z: number;
  duration: number;
  age: number;
}

/** One geometry out of all the materials of a node, so that a whole company is one draw call. What glows is marked. */
function weld(ctx: RenderContext, node: string): BufferGeometry {
  const pieces = ctx.assets.parts('army', node).map((part) => {
    const piece = part.geometry.clone();
    for (const name of Object.keys(piece.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'color') piece.deleteAttribute(name);
    const glows = (part.material as MeshStandardMaterial).name === 'M_Glow' ? 1 : 0;
    const { position } = piece.attributes;
    const light = new Float32Array(position.count).fill(glows);
    // The brim of a hat catches what burns under it, and is seen from above.
    if (node === 'army_head') for (let i = 0; i < light.length; i++) if (Math.hypot(position.getX(i), position.getZ(i)) > BRIM) light[i] = 0.3;
    return piece.setAttribute('aGlow', new BufferAttribute(light, 1));
  });
  const whole = mergeGeometries(pieces);
  for (const piece of pieces) piece.dispose();
  return whole;
}

export function createArmy(ctx: RenderContext): SceneSystem {
  const { assets, env, scene } = ctx;
  const eyes: IUniform<Color> = { value: new Color() };
  const cloth = (assets.parts('army', 'army_body')[0].material as MeshStandardMaterial).clone();
  const materialFor = (flag: boolean) => {
    const base = cloth.clone();
    Object.assign(base, { roughness: 0.74, metalness: 0.12, vertexColors: true, side: flag ? DoubleSide : cloth.side });
    if (flag) base.defines = { ...base.defines, ARMY_FLAG: '' };
    // `detail` brings the noise along, which the mist is made of.
    return extendShader(stylize(base, env, { rim: 0.9, detail: 0.35 }), flag ? 'armyFlag' : 'army', (shader) => {
      Object.assign(shader.uniforms, { uMoon: { value: DEAD_COLOR }, uEyes: eyes });
      addAfter(shader, 'vertexShader', '#include <common>', flag ? VERTEX_PARS + (env.air ? OPEN_WIND : PLAIN_WIND) : VERTEX_PARS);
      addAfter(shader, 'vertexShader', '#include <begin_vertex>', VERTEX);
      addAfter(shader, 'fragmentShader', '#include <common>', FRAGMENT_PARS);
      addAfter(shader, 'fragmentShader', '#include <clipping_planes_fragment>', FRAGMENT_MIST);
      addAfter(shader, 'fragmentShader', '#include <emissivemap_fragment>', FRAGMENT);
    });
  };
  const plain = materialFor(false);
  const waving = materialFor(true);
  cloth.dispose();

  const build = (part: Part) => {
    const count = COUNT[part];
    const who = new InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage);
    const geometry = weld(ctx, `army_${part}`).setAttribute('aWho', who);
    const mesh = new InstancedMesh(geometry, part === 'flag' ? waving : plain, count);
    mesh.name = `army_${part}`;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return { mesh, who };
  };
  const drawn = Object.fromEntries(PARTS.map((part) => [part, build(part)])) as Record<Part, ReturnType<typeof build>>;
  const all = PARTS.map((part) => drawn[part]);

  const read = (node: string) => assets.node('army', node).userData as { hand: [number, number, number]; saddle: [number, number, number]; neck: number };
  const { hand, neck } = read('army_body');
  const { saddle } = read('army_horse');
  const crown = read('army_lord').neck;

  const flights: Flight[] = Array.from({ length: THROWN }, () => ({ fromX: 0, fromZ: 0, x: 0, z: 0, duration: 1, age: Infinity }));
  let next = 0;
  const euler = new Euler(0, 0, 0, 'YXZ');
  const turn = new Quaternion();
  const one = new Vector3(1, 1, 1);
  const spot = new Vector3();
  const up = new Vector3(0, 1, 0);
  const way = new Vector3();
  const local = new Matrix4();
  const base = new Matrix4();
  const joint = new Matrix4();
  const calm = DEAD_COLOR.clone().multiplyScalar(1.1);
  const wild = new Color();
  let id = 0;
  /** How far the heads have turned, how far the spears have come down, and how they burn. */
  let looks = 0;
  let aims = 0;
  let burns = 0;
  let mallet: number = MALLET.rests;
  /** Seconds since the gong sounded. */
  let rung = Infinity;

  /** From the parent `from`: moved, then turned. */
  const put = (into: Matrix4, from: Matrix4, x: number, y: number, z: number, pitch = 0, yaw = 0, roll = 0) =>
    into.multiplyMatrices(from, local.compose(spot.set(x, y, z), turn.setFromEuler(euler.set(pitch, yaw, roll)), one));

  const set = (part: Part, index: number, matrix: Matrix4, here: number, number_: number, eye = 0.55) => {
    const { mesh, who } = drawn[part];
    mesh.setMatrixAt(index, matrix);
    who.setXYZ(index, here, number_, eye);
  };

  /** How much of whoever goes there has come out of the mist. */
  const hereAt = (x: number, z: number) => 1 - smooth(Math.hypot(x, z), ARENA.radius - GATHERS, ARENA.radius + ARMY.beyond * 0.6);

  /** Which way he is from there, as far as a neck can turn. */
  const lookFrom = (x: number, z: number, heading: number, player: { x: number; z: number }) => clamp(turnBetween(heading, Math.atan2(player.x - x, player.z - z)), -LOOKS.most, LOOKS.most);

  const march = (army: Readonly<ArmyState>, frame: FrameInfo, player: { x: number; z: number }) => {
    const { heading } = army;
    const at = lerp(army.pat, army.at, frame.foeAlpha);
    const line = { at, heading };
    const eye = 0.55 + 0.75 * burns;
    let flag = 0;
    let spear = 0;
    SOLDIERS.forEach(({ who, behind, aside }, i) => {
      const { x, z } = placeOf(line, behind, aside);
      const here = hereAt(x, z);
      // In step, but nobody quite like the next.
      const foot = ((at - behind * 0.02) / STEP.long) * Math.PI + aside * 0.12;
      const sway = Math.sin(foot);
      const far = clamp(turnBetween(heading, Math.atan2(player.x - x, player.z - z)), -Math.PI, Math.PI);
      const twist = far * 0.4 * aims;
      base.makeTranslation(x, STEP.lifts * Math.abs(sway) - 0.04, z);
      put(base, base, 0, 0, 0, STEP.leans * (1 - looks), heading + twist, STEP.rolls * sway);
      set('body', i, base, here, i);
      const yaw = lookFrom(x, z, heading + twist, player) * looks;
      put(joint, base, 0, neck - 0.02, 0.01, 0.1 + LOOKS.nods * looks, yaw, 0.06 * Math.sin(i * 2.3) * (1 - looks));
      set('head', i, joint, here, i, eye);
      if (who === 'spear') {
        const level = AIMS.low * aims;
        put(joint, base, hand[0], hand[1] + 0.32 * aims, hand[2], level + 0.03 * Math.sin(foot + 0.6), clamp(far * 0.6, -0.9, 0.9) * aims, 0.03 * sway);
        set('spear', spear++, joint, here, i);
      } else if (who === 'flag') {
        put(joint, base, hand[0], hand[1], hand[2], 0.05 + 0.03 * sway, 0, 0.035 * Math.sin(foot + 0.9));
        set('pole', flag, joint, here, i);
        put(joint, joint, 0, 2.0, 0, 0, 0.35 + 0.12 * Math.sin(frame.time * 1.3 + i), 0);
        set('flag', flag++, joint, here, i);
      } else if (who === 'mallet') {
        put(joint, base, hand[0], hand[1], hand[2], 0, 0, mallet);
        set('mallet', 0, joint, here, i);
      }
    });

    // The gong swings on its yoke, more than ever once it has been struck.
    const middle = placeOf(line, behindOf('gong'), 0);
    const step = Math.sin((at / STEP.long) * Math.PI);
    const here = hereAt(middle.x, middle.z);
    base.makeTranslation(middle.x, STEP.lifts * Math.abs(step) - 0.04, middle.z);
    put(base, base, 0, 0, 0, 0, heading, 0);
    set('yoke', 0, base, here, 20);
    const swing = 0.05 * step + SWINGS.far * Math.exp(-rung * SWINGS.dies) * Math.sin(rung * SWINGS.pace);
    put(joint, base, 0, HOOK, 0, 0, 0, swing);
    set('gong', 0, joint, here, 20, 0.4 + 2.2 * Math.exp(-rung * 1.6));

    // And the one who leads them.
    const seat = placeOf(line, RIDER, 0);
    const there = hereAt(seat.x, seat.z);
    const hoof = (at / STEP.long) * Math.PI * 0.8;
    const bows = army.bows < 0 ? 0 : smooth(army.bows, 0, BOW.down) * (1 - smooth(army.bows, BOW.stays, BOW.up));
    base.makeTranslation(seat.x, 0.03 * Math.sin(hoof * 2) - 0.02, seat.z);
    put(base, base, 0, 0, 0, 0.018 * Math.sin(hoof), heading, 0.014 * Math.sin(hoof * 0.5));
    set('horse', 0, base, there, 21, eye);
    put(joint, base, saddle[0], saddle[1], saddle[2], 0.03 * Math.sin(hoof + 0.8) + BOW.deep * bows, 0, 0);
    set('lord', 0, joint, there, 22);
    const turned = lookFrom(seat.x, seat.z, heading, player);
    put(joint, joint, 0, crown - 0.02, 0.01, 0.06 + LOOKS.nods * looks + BOW.nods * bows, turned * Math.max(looks, smooth(army.bows, 0, 0.5) * (1 - smooth(army.bows, BOW.up, BOW.up + 0.6))), 0);
    set('mask', 0, joint, there, 22, eye * 1.15);
  };

  /** Up from their ranks, over the top, and point first into the pond. */
  const fly = (dt: number) => {
    let some = false;
    flights.forEach((flight, i) => {
      flight.age += dt;
      const { age, duration, fromX, fromZ, x, z } = flight;
      const t = Math.min(1, age / duration);
      const gone = smooth(age, duration + 0.35, duration + FLIES.sticks);
      if (gone >= 1) {
        joint.makeScale(0, 0, 0);
        set('spear', SPEARS.length + i, joint, 0, i);
        return;
      }
      some = true;
      const height = (s: number) => lerp(1.6, 0, s) + FLIES.high * 4 * s * (1 - s);
      const rises = height(Math.min(1, t + 0.01)) - height(t - 0.01);
      const share = t < 1 ? 0.02 : 0.01;
      way.set((x - fromX) * share, rises, (z - fromZ) * share).normalize();
      turn.setFromUnitVectors(up, way);
      // Its point is 1.9 m from the hand.
      spot.set(lerp(fromX, x, t), height(t), lerp(fromZ, z, t)).addScaledVector(way, t < 1 ? -1.9 * t : -1.55);
      joint.compose(spot, turn, one);
      set('spear', SPEARS.length + i, joint, 1 - gone, i);
    });
    return some;
  };

  // Everything is drawn once behind the loading screen, too small for any eye.
  for (const { mesh } of all) {
    for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, local.makeScale(1e-4, 1e-4, 1e-4));
  }
  for (const { who } of all) who.array.fill(1);
  let rehearsed = false;

  return {
    name: 'army',
    onEvent(event: GameEvent) {
      if (event.type === 'gongSound') rung = 0;
      else if (event.type === 'runStart') for (const flight of flights) flight.age = Infinity;
      else if (event.type === 'spearThrow') {
        Object.assign(flights[next], { fromX: event.from.x, fromZ: event.from.z, x: event.x, z: event.z, duration: event.duration, age: 0 });
        next = (next + 1) % THROWN;
      }
    },
    update(frame, { army, player }) {
      if (!rehearsed) {
        rehearsed = true;
        return;
      }
      const flies = fly(frame.foeDt);
      const comes = army !== null && army.waits <= 0;
      for (const { mesh } of all) mesh.visible = comes || (flies && mesh === drawn.spear.mesh);
      if (!comes) {
        id = 0;
        if (!flies) return;
        for (let i = 0; i < SPEARS.length; i++) drawn.spear.mesh.setMatrixAt(i, local.makeScale(0, 0, 0));
      } else {
        if (id !== army.id) {
          id = army.id;
          looks = aims = burns = 0;
          rung = Infinity;
          mallet = MALLET.rests;
        }
        // While they look, the time of his foes stands still, but theirs does not.
        const dt = frame.simDt;
        rung += dt;
        const watching = army.gazes >= 0;
        const angry = army.roused >= 0 && army.roused < ARMY.glares + 1;
        looks = damp(looks, watching || angry ? 1 : 0, watching ? LOOKS.turns : LOOKS.back, dt);
        burns = damp(burns, watching || angry ? 1 : 0, watching ? 18 : 3, dt);
        aims = damp(aims, angry ? 1 : 0, angry ? AIMS.rate : 2.5, dt);
        // Drawn far back, slowly, and then it comes down in the last tenth of a second.
        const lifted = army.lifts < 0 ? 0 : 1 - army.lifts / gong.lifts;
        const wants = army.lifts >= 0 ? (army.lifts < 0.1 ? MALLET.strikes : lerp(MALLET.rests, MALLET.back, smooth(lifted, 0, 0.75))) : MALLET.rests;
        mallet = rung < 0.05 ? MALLET.strikes : damp(mallet, wants, army.lifts >= 0 && army.lifts < 0.1 ? 40 : MALLET.follows, dt);
        eyes.value.lerpColors(calm, wild.copy(HOSTILE_COLOR).multiplyScalar(3.4), burns);
        if (watching) eyes.value.multiplyScalar(0.92 + 0.08 * Math.sin((army.gazes / gaze.lasts) * 40));
        march(army, frame, player);
      }
      for (const { mesh, who } of all) {
        mesh.instanceMatrix.needsUpdate = true;
        who.needsUpdate = true;
      }
    },
    dispose() {
      for (const { mesh } of all) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
        mesh.dispose();
      }
      plain.dispose();
      waving.dispose();
    },
  };
}
