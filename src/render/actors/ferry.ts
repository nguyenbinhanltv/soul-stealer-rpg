/**
 * Vong Thuyền, the boat of the dead: it gathers out of the mist, rides a little on the water, and thins into mist again on the
 * far side. The souls in its lanterns are what lights them, so a lantern that is cut down goes dark as it falls. The ferryman
 * leans on his pole, watches whoever comes near, and bows once there is nothing left on his hooks.
 */
import { Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, Mesh, Quaternion, Vector3, Vector4, type BufferGeometry, type IUniform, type MeshBasicMaterial, type MeshStandardMaterial } from 'three';
import { FERRY, TICK } from '../../game/config';
import { lampAt, lampsLeft } from '../../game/ferry';
import { turnBetween } from '../../game/math';
import type { FerryState, GameEvent } from '../../game/types';
import { LAYER_REFLECT, type FrameInfo, type RenderContext, type SceneSystem } from '../contracts';
import { HOSTILE_COLOR, SOUL_COLOR } from '../palette';
import { fxOf, glowMaterial, stylize } from '../stylized';
import { addAfter, extendShader } from './patch';

const { damp, lerp, smoothstep: smooth } = MathUtils;

const LAMPS = FERRY.lamps.length;
/** Metres of its way over which it gathers, and over which it goes. */
const GATHERS = 3.4;
/** How it rides: metres up and down, radians from side to side and from end to end, and radians a second. */
const RIDES = { lifts: 0.035, rolls: 0.028, pitches: 0.014, pace: 1.15 };
/** Height of the hooks, as in scripts/blender/models/ferry.py, and how far a lantern swings from one. */
const HOOK = 1.62;
const SWINGS = 0.13;
/** A lantern that is cut down: how it falls, when it goes under, and when nothing is left of it. */
const FALLS = { pull: 9.5, push: 1.5, up: 0.7, tumbles: 4.2, floats: 0.12, sinks: [1.1, 2.3] } as const;
/** Seconds in which its light leaves it. */
const DIES = 0.28;
/** Where the ferryman stands, along the boat and above the water, and how far he turns after the ronin. */
const STANDS = { along: -2.62, deck: 0.24, turns: 0.55 };
const BOWS = 0.5;
/** The pole: how it leans over the side, how he pushes with it, how high he lifts it and how deep he drives it. */
const POLE = { leans: 0.3, pushes: 0.3, strides: 1.5, lifts: 1.05, drives: 0.75, back: 5 };
/**
 * Three of them come up where the ring was, thicker than the one he holds, shoes first: how high the first of them stands
 * and the others against it, seconds until they are up, how long they stay, and until they have gone.
 */
const STAB = { high: 2.1, share: 0.7, apart: 0.6, leans: 0.16, thick: 1.8, up: 0.07, stays: 0.3, gone: 0.8 };
const GONE = new Matrix4().makeScale(0, 0, 0);
/** From its hook to the middle of a lantern. */
const MIDDLE = new Matrix4().makeTranslation(0, 0.38, 0);

/** Every lantern lights what is around it on the boat: in the axes of the boat, from the middle of its paper. */
const LAMPLIGHT = /* glsl */ `
{
  vec3 bAt = (uAboard * vec4(vStWorld, 1.0)).xyz;
  vec3 bNormal = mat3(uAboard) * stNormal;
  float bSum = 0.0;
  for (int i = 0; i < ${LAMPS}; i++) {
    vec3 bTo = uHung[i].xyz - bAt;
    float bNear = dot(bTo, bTo);
    bSum += uHung[i].w * (0.3 + 0.7 * max(0.0, dot(bNormal, bTo) / sqrt(bNear + 1e-3))) / (1.0 + 2.6 * bNear);
  }
  totalEmissiveRadiance += min((min(diffuseColor.rgb, 0.4) + 0.035) * uSoul * (bSum * 2.3), vec3(0.8));
}
`;

/** The flame stands in the lower half, and shows most where the paper is looked straight through. */
const PAPER = /* glsl */ `
{
  float sFace = saturate(dot(normalize(normal), normalize(vViewPosition)));
  float sFlame = exp(-pow((vHigh + 0.42) / 0.12, 2.0));
  // The grain of the paper is all that is left of its own colour.
  float sGrain = 0.55 + 0.75 * diffuseColor.g;
  diffuseColor.rgb *= 1.0 - 0.7 * min(vLit, 1.0);
  totalEmissiveRadiance += (uSoul * (0.42 + 1.05 * sFlame * sFace) + vec3(1.0) * sFlame * pow(sFace, 4.0) * 0.8) * sGrain * vLit;
}
`;

interface Fall {
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
}

export function createFerry(ctx: RenderContext): SceneSystem {
  const { assets, env, scene } = ctx;
  const own: { dispose(): void }[] = [];
  const solid = new Map<string, MeshStandardMaterial>();
  const aboard: IUniform<Matrix4> = { value: new Matrix4() };
  const hung: IUniform<Vector4[]> = { value: FERRY.lamps.map((along) => new Vector4(0, FERRY.height + 0.05, along, 0)) };
  const styled = (part: Mesh, options: Parameters<typeof stylize>[2]) => {
    const material = stylize((part.material as MeshStandardMaterial).clone(), env, { fx: true, ...options });
    fxOf(material).edge.value.copy(env.palette.fog).multiplyScalar(0.5);
    extendShader(material, 'lamplight', (shader) => {
      Object.assign(shader.uniforms, { uSoul: { value: SOUL_COLOR }, uAboard: aboard, uHung: hung });
      addAfter(shader, 'fragmentShader', '#include <common>', `uniform vec3 uSoul;\nuniform mat4 uAboard;\nuniform vec4 uHung[${LAMPS}];`);
      addAfter(shader, 'fragmentShader', '#include <emissivemap_fragment>', LAMPLIGHT);
    });
    own.push(material);
    return material;
  };
  const glow = () => {
    const material = glowMaterial(SOUL_COLOR, 1);
    own.push(material);
    return material;
  };
  // What burns on the boat itself, and what tells of his temper: his eyes and the sun on his pole.
  const fires = glow();
  const temper = glow();

  const boat = new Group();
  const crew = new Group();
  const pole = new Group();
  const stab = new Group();
  boat.name = 'ferry';
  boat.add(crew);
  crew.add(pole);
  scene.add(boat, stab);

  const show = (node: string, into: Group, light: MeshBasicMaterial) => {
    for (const part of assets.parts('ferry', node)) {
      const kind = (part.material as MeshStandardMaterial).name;
      let material: MeshStandardMaterial | MeshBasicMaterial = light;
      if (kind !== 'M_Glow') {
        material = solid.get(kind) ?? styled(part, { rim: kind === 'M_Cloth' ? 0.85 : 0.6, detail: kind === 'M_Wood' ? 0.7 : 0.3, wet: kind !== 'M_Cloth', snow: kind === 'M_Wood' });
        solid.set(kind, material);
      }
      const mesh = new Mesh(part.geometry, material);
      mesh.name = node;
      mesh.castShadow = mesh.receiveShadow = kind !== 'M_Glow';
      mesh.layers.enable(LAYER_REFLECT);
      into.add(mesh);
    }
  };
  show('ferry_body', boat, fires);
  show('ferry_man', crew, temper);
  show('ferry_pole', pole, temper);
  // Its shoe is 3 m below his hands, and points up here.
  const stakes = [0, 1, 2].map((i) => {
    const stake = new Group();
    show('ferry_pole', stake, temper);
    // The tall one behind him, as the eye sees it, and the others to either side.
    const turn = Math.PI + (i * Math.PI * 2) / 3;
    stake.position.set(Math.sin(turn) * STAB.apart, 0, Math.cos(turn) * STAB.apart);
    stake.rotation.set(Math.PI - Math.cos(turn) * STAB.leans, 0, Math.sin(turn) * STAB.leans);
    stake.scale.set(STAB.thick, 1, STAB.thick);
    stab.add(stake);
    return stake;
  });
  // The man is modelled where he stands, and turns on his feet.
  const { grip } = assets.node('ferry', 'ferry_pole').userData as { grip: [number, number, number] };
  for (const mesh of crew.children) if (mesh !== pole) mesh.position.set(0, -STANDS.deck, -STANDS.along);
  const held = new Vector3(grip[0], grip[1] - STANDS.deck, grip[2] - STANDS.along);
  crew.position.set(0, STANDS.deck, STANDS.along);

  // --- The lanterns ---
  const lit = new InstancedBufferAttribute(new Float32Array(LAMPS), 1).setUsage(DynamicDrawUsage);
  const lamps = assets.parts('ferry', 'ferry_lamp').map((part) => {
    const geometry = part.geometry.clone().setAttribute('aLit', lit);
    const paper = (part.material as MeshStandardMaterial).name === 'M_Leaf';
    const material = extendShader(styled(part, { rim: 0.4, lamp: 0.6 }), paper ? 'soulPaper' : 'soulTrim', (shader) => {
      addAfter(shader, 'vertexShader', '#include <common>', 'attribute float aLit;\nvarying float vLit;\nvarying float vHigh;');
      addAfter(shader, 'vertexShader', '#include <begin_vertex>', 'vLit = aLit;\nvHigh = position.y;');
      addAfter(shader, 'fragmentShader', '#include <common>', 'varying float vLit;\nvarying float vHigh;');
      addAfter(shader, 'fragmentShader', '#include <emissivemap_fragment>', paper ? PAPER : 'totalEmissiveRadiance += uSoul * diffuseColor.rgb * 0.35 * vLit;');
    });
    const mesh = new InstancedMesh<BufferGeometry, MeshStandardMaterial>(geometry, material, LAMPS);
    mesh.name = 'ferry_lamp';
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.layers.enable(LAYER_REFLECT);
    scene.add(mesh);
    return mesh;
  });

  const falls: Fall[] = FERRY.lamps.map(() => ({ x: 0, z: 0, dirX: 0, dirZ: 1 }));
  const at = new Vector3();
  const axis = new Vector3();
  const size = new Vector3();
  const turn = new Quaternion();
  const swing = new Quaternion();
  const place = new Matrix4();
  const calm = SOUL_COLOR.clone().lerp(new Color(1, 1, 1), 0.35).multiplyScalar(1.15);
  const wild = new Color();
  let id = 0;
  /** How far he has lifted the pole, how deep it has gone, how far he looks after the ronin, and how low he bows. */
  let lift = 0;
  let drive = 0;
  let looks = 0;
  let bow = 0;
  let anger = 0;
  /** Seconds since the shoe came up. */
  let struck = Infinity;

  const setSolid = (gone: number) => {
    for (const material of solid.values()) fxOf(material).dissolve.value = gone;
    for (const { material } of lamps) fxOf(material).dissolve.value = gone;
  };

  const hang = (ferry: Readonly<FerryState>, { alpha, time }: FrameInfo, x: number, z: number, facing: number, rise: number, here: number) => {
    let some = false;
    ferry.lamps.forEach((cut, lamp) => {
      const since = cut < 0 ? -1 : Math.max(0, cut + (alpha - 1) * TICK);
      const burns = since < 0 ? here * (0.9 + 0.1 * Math.sin(time * 5.3 + lamp * 2.1) * Math.sin(time * 3.1 + lamp)) : 2.2 * Math.max(0, 1 - since / DIES);
      lit.setX(lamp, burns);
      Object.assign(hung.value[lamp], { x: -ferry.side * FERRY.out, w: burns });
      if (since < 0) {
        const { x: hangsX, z: hangsZ } = lampAt({ x, z, facing, side: ferry.side }, lamp);
        const phase = time * 1.9 + lamp * 1.3;
        // They hang a little behind the way the boat goes, and swing across it.
        turn.setFromAxisAngle(axis.set(0, 1, 0), facing + lamp * 0.7);
        swing.setFromAxisAngle(axis.set(Math.cos(facing), 0, -Math.sin(facing)), 0.07 + SWINGS * 0.5 * Math.sin(phase));
        turn.premultiply(swing).premultiply(swing.setFromAxisAngle(axis.set(Math.sin(facing), 0, Math.cos(facing)), SWINGS * Math.sin(phase * 0.83 + 1)));
        place.compose(at.set(hangsX, HOOK + rise, hangsZ), turn, size.setScalar(1));
        some = true;
      } else if (since < FALLS.sinks[1]) {
        const { dirX, dirZ, x: fromX, z: fromZ } = falls[lamp];
        const drop = FALLS.up * since - 0.5 * FALLS.pull * since * since;
        const down = env.uniforms.uWaterLevel.value + FALLS.floats;
        const lands = (FALLS.up + Math.sqrt(FALLS.up ** 2 + 2 * FALLS.pull * (HOOK - 0.35 - down))) / FALLS.pull;
        const out = FALLS.push * (Math.min(since, lands) + 0.12 * Math.max(0, since - lands));
        const under = smooth(since, ...FALLS.sinks);
        // It turns over once, and then lies on its side in the water.
        const over = Math.min(since * FALLS.tumbles, Math.PI / 2) + (since > lands ? 0.12 * Math.sin((since - lands) * 7) * Math.exp(-(since - lands) * 2) : 0);
        turn.setFromAxisAngle(axis.set(0, 1, 0), lamp * 0.7);
        turn.premultiply(swing.setFromAxisAngle(axis.set(dirZ, 0, -dirX), over));
        // Round its middle, which is what falls.
        place.compose(at.set(fromX + dirX * out, Math.max(down - 0.4 * under, HOOK - 0.35 + drop), fromZ + dirZ * out), turn, size.setScalar(1 - 0.35 * under)).multiply(MIDDLE);
        some = true;
      } else place.copy(GONE);
      for (const mesh of lamps) mesh.setMatrixAt(lamp, place);
    });
    lit.needsUpdate = true;
    for (const mesh of lamps) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.visible = some;
    }
  };

  const wield = (ferry: Readonly<FerryState>, player: { x: number; z: number }, dt: number, x: number, z: number, facing: number) => {
    const winding = ferry.strikes >= 0;
    const free = lampsLeft(ferry) === 0;
    // Up while the ring closes, with the last of it at the very top.
    const wound = winding ? 1 - ferry.strikes / FERRY.pole.winds : 0;
    lift = winding ? smooth(wound, 0, 0.7) + 0.12 * wound : drive > 0.3 ? 0 : damp(lift, 0, POLE.back, dt);
    drive = Math.max(0, drive - dt * 1.9);
    anger = winding ? 0.35 + 0.65 * wound : damp(anger, 0, 6, dt);
    bow = damp(bow, free ? 1 : 0, 2.6, dt);
    const along = Math.sin(facing) * STANDS.along;
    const across = Math.cos(facing) * STANDS.along;
    const rest = -ferry.side * (Math.PI / 2);
    const wants = turnBetween(facing + rest, Math.atan2(player.x - x - along, player.z - z - across));
    looks = damp(looks, MathUtils.clamp(wants, -STANDS.turns, STANDS.turns), 3, dt);
    crew.rotation.set(BOWS * bow, rest + looks, 0, 'YXZ');
    const stride = Math.sin((ferry.way * ferry.side * FERRY.course.radius) / POLE.strides);
    const works = (1 - lift) * (1 - bow);
    pole.position.set(held.x, held.y + POLE.lifts * lift - POLE.drives * drive + 0.1 * works * stride, held.z);
    // He faces the dais, so the boat goes to one side of him: that is the way the foot of the pole stays behind.
    pole.rotation.set(-POLE.leans * (1 - 0.7 * lift), 0, ferry.side * POLE.pushes * works * (0.55 + 0.45 * stride));
  };

  const thrust = (dt: number) => {
    struck += dt;
    stab.visible = struck < STAB.gone;
    if (!stab.visible) return;
    const up = struck < STAB.up ? struck / STAB.up : 1 - smooth(struck, STAB.stays, STAB.gone);
    stakes.forEach((stake, i) => (stake.position.y = -3.15 + (STAB.high * (i === 0 ? 1 : STAB.share) + 0.13) * up));
  };

  const drawn = [boat, stab, ...lamps];
  // Everything is drawn once behind the loading screen, too small for any eye.
  for (const thing of [boat, stab]) thing.scale.setScalar(1e-4);
  for (const mesh of lamps) {
    mesh.setMatrixAt(0, place.makeScale(1e-4, 1e-4, 1e-4));
    mesh.count = 1;
  }
  let rehearsed = false;

  return {
    name: 'ferry',
    onEvent(event: GameEvent) {
      if (event.type === 'runStart') struck = Infinity;
      else if (event.type === 'lampCut') Object.assign(falls[event.lamp], { x: event.x, z: event.z, dirX: event.dirX, dirZ: event.dirZ });
      else if (event.type === 'poleStrike') {
        struck = 0;
        drive = 1;
        lift = 0;
        stab.position.set(event.x, env.uniforms.uWaterLevel.value, event.z);
        stab.rotation.y = 0.5 * Math.sin(event.x * 7);
      }
    },
    update(frame, { ferry, player }) {
      if (!rehearsed) {
        rehearsed = true;
        return;
      }
      stab.scale.setScalar(1);
      thrust(frame.foeDt);
      temper.color.lerpColors(calm, wild.copy(HOSTILE_COLOR).multiplyScalar(4.2), stab.visible && struck < STAB.stays ? 1 : anger);
      if (!ferry || ferry.waits > 0) {
        for (const thing of drawn) if (thing !== stab) thing.visible = false;
        id = 0;
        return;
      }
      if (id !== ferry.id) {
        id = ferry.id;
        lift = drive = looks = bow = anger = 0;
      }
      const k = frame.foeAlpha;
      const [x, z] = [lerp(ferry.px, ferry.x, k), lerp(ferry.pz, ferry.z, k)];
      const facing = ferry.pfacing + turnBetween(ferry.pfacing, ferry.facing) * k;
      const from = (FERRY.course.from - Math.abs(ferry.way)) * FERRY.course.radius;
      const here = smooth(from, 0, GATHERS);
      const beat = frame.time * RIDES.pace;
      const rise = env.uniforms.uWaterLevel.value + RIDES.lifts * Math.sin(beat);
      boat.visible = true;
      boat.scale.setScalar(1);
      boat.position.set(x, rise, z);
      boat.rotation.set(RIDES.pitches * Math.sin(beat * 0.71 + 1), facing, RIDES.rolls * Math.sin(beat * 0.83), 'YXZ');
      boat.updateMatrixWorld();
      aboard.value.copy(boat.matrixWorld).invert();
      setSolid(1 - here);
      fires.color.copy(SOUL_COLOR).multiplyScalar(here * (0.75 + 0.15 * Math.sin(frame.time * 2.2)));
      if (here < 1) temper.color.multiplyScalar(here);
      wield(ferry, player, frame.foeDt, x, z, facing);
      for (const mesh of lamps) mesh.count = LAMPS;
      hang(ferry, frame, x, z, facing, rise, here);
    },
    dispose() {
      for (const thing of drawn) thing.removeFromParent();
      for (const mesh of lamps) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
      for (const material of own) material.dispose();
    },
  };
}
