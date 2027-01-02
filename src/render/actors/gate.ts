/**
 * Quỷ Môn. It has no clips: its doors, its roof and the face on it hang from
 * bones that are moved here. Behind the doors there is a light that turns, and
 * along the ridge burns a flame for every soul it has taken back.
 */
import { Color, Float32BufferAttribute, InstancedMesh, LatheGeometry, MathUtils, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, ShaderMaterial, Vector2, Vector3 } from 'three';
import { flags } from '../../flags';
import { GATE } from '../../game/config';
import { isBroken } from '../../game/enemies/gate';
import type { EnemyState } from '../../game/types';
import { LAYER_REFLECT, type FrameInfo, type RenderContext, type SceneSystem } from '../contracts';
import { HOSTILE_COLOR, REST_COLOR, SOUL_COLOR } from '../palette';
import { Body, Shape } from './body';
import { drawnAge } from './clock';
import { EDGE, FLASH_RIM } from './enemyView';
import { Flinch } from './flinch';
import { RIM, type Rims } from './weld';
import { woundable, Wounds } from './wounds';

/** Only its timber cracks, which is known by its share of the rim light. */
export const GATE_RIMS: Rims = { default: 0.7, M_Wood: 0.8, M_Bronze: 0.95, M_Glow: 0 };
const FABRIC = { height: 3.4, rim: 0.8 };
/** Radians by which the doors stand open, and how much further they are flung at first. */
const WIDE = 1.92;
/** How they hang once they are smashed in: turned, tilted and off their hinges, one worse than the other. */
const HANGS = { left: [1.45, 0.05, -0.02], right: [2.2, -0.17, -0.13] } as const;
/** The spring of the doors: how hard it pulls and how soon it rests. With the flag `savage` the breath blows them open. */
const SPRING = flags.savage ? { pull: 430, rest: 21 } : { pull: 190, rest: 15 };
/** All of it bends forward as it draws breath, and is thrown back by what it breathes out: radians, and seconds. */
const BENDS = flags.savage ? { in: 0.035, out: 0.085, lasts: 0.55 } : { in: 0, out: 0, lasts: 1 };
/** It comes up from this far below the water. */
const BELOW = 5.4;
const FLASH = 0.1;
const BURNS_FROM = 0.42;
/** Strength of the light in its eyes: at rest, with the doors open, and at the end of a windup. */
const EYES = { calm: 1.1, open: 3.2, alarm: 5.5 };
/** The light behind the doors, in metres as the model has it. */
const DARK = { width: 2.04, height: 2.24, floor: 0.2, back: -0.24 };

const smooth = MathUtils.smoothstep;

const PORTAL_VERTEX = /* glsl */ `
varying vec2 vAt;
void main() {
  vAt = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

/** Black smoke that is drawn into the middle, with fire where it tears. */
const PORTAL_FRAGMENT = /* glsl */ `
uniform sampler2D uNoise;
uniform vec3 uTint;
uniform float uPower;
uniform float uClock;
varying vec2 vAt;
void main() {
  vec2 p = vAt * vec2(1.0, 0.82);
  float r = length(p);
  float turn = atan(p.y, p.x) / 6.2831853;
  // Whole turns, or there would be a seam to the left.
  float a = texture2D(uNoise, vec2(turn * 2.0 + r * 0.55 - uClock * 0.05, r * 0.42 + uClock * 0.16)).r;
  float b = texture2D(uNoise, vec2(turn * 3.0 - r * 0.8 + uClock * 0.07, r * 0.75 + uClock * 0.27 + 0.4)).r;
  float smoke = clamp((a * 0.62 + b * 0.38 - 0.30) * 2.4, 0.0, 1.0);
  float torn = pow(1.0 - abs(2.0 * smoke - 1.0), 5.0);
  float heart = exp(-r * r * 5.5);
  vec3 light = uTint * (torn * (0.35 + 1.1 * smoothstep(1.2, 0.2, r)) + 0.14 * smoke) + (uTint + vec3(0.25, 0.12, 0.05)) * heart * (0.5 + 0.9 * a);
  gl_FragColor = vec4(vec3(0.006, 0.003, 0.008) + min(light * uPower, vec3(4.0)), 1.0);
}
`;

/** A flame as tall as a hand. */
const FLAME = [[0, -0.03], [0.036, 0.0], [0.05, 0.045], [0.042, 0.1], [0.022, 0.165], [0, 0.24]].map(([x, y]) => new Vector2(x, y));

export function createGate(ctx: RenderContext): SceneSystem {
  const { env, scene } = ctx;
  const shape = new Shape(ctx.assets, 'gate', GATE_RIMS);
  const wounds = new Wounds();
  const body = new Body(ctx, shape, (material) => woundable(material, 'crush', FABRIC, RIM, wounds.controls));
  const { model } = body;
  const part = (name: string) => {
    const bone = body.part(name);
    return { bone, home: bone.position.clone() };
  };
  const [root, roof, mask, left, right, postL, postR] = ['root', 'roof', 'mask', 'door_L', 'door_R', 'post_L', 'post_R'].map(part);

  const portal = new Mesh(
    new PlaneGeometry(DARK.width, DARK.height),
    new ShaderMaterial({
      name: 'ghost gate',
      uniforms: { uNoise: env.uniforms.uNoise, uTint: { value: new Color() }, uPower: { value: 0 }, uClock: { value: 0 } },
      vertexShader: PORTAL_VERTEX,
      fragmentShader: PORTAL_FRAGMENT,
      toneMapped: false,
    }),
  );
  portal.position.set(0, DARK.floor + DARK.height / 2, DARK.back);
  portal.layers.enable(LAYER_REFLECT);
  model.add(portal);

  const { lamps } = ctx.assets.node('gate', 'gate_body').userData as { lamps: number[] };
  const flame = new LatheGeometry(FLAME, 8);
  // White at the wick, and its own colour from there to the tip.
  const tints = Array.from({ length: flame.attributes.position.count }, (_, i) => {
    const heat = 1 - smooth(flame.attributes.position.getY(i), 0, 0.13);
    return new Color(1, 1, 1).lerp(SOUL_COLOR, 1 - 0.75 * heat).multiplyScalar(1.5 + 1.6 * heat).toArray();
  });
  flame.setAttribute('color', new Float32BufferAttribute(tints.flat(), 3));
  const flames = new InstancedMesh(flame, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), GATE.holds);
  flames.frustumCulled = false;
  flames.layers.enable(LAYER_REFLECT);
  // They stand on the roof, and come down with it. Its bone looks the way the gate does.
  flames.position.copy(roof.bone.getWorldPosition(new Vector3())).negate();
  roof.bone.add(flames);
  const lit = new Float32Array(GATE.holds);

  const flinch = new Flinch();
  const lamp = new Color();
  const place = new Matrix4();
  const size = new Vector3();
  const spot = new Vector3();
  const upright = new Quaternion();
  let id = 0;
  let open = 0;
  let swing = 0;
  let alarm = 0;
  /** How red its light is: only from the first sign of its blow until that is over. */
  let angry = 0;
  let broken = 0;
  let clock = 0;
  let rattle = 0;
  let rehearsed = false;

  // Drawn once at a size nobody can see, so that it does not arrive with a hitch.
  model.scale.setScalar(1e-4);
  scene.add(model);

  const enter = (gate: EnemyState) => {
    id = gate.id;
    open = swing = alarm = angry = broken = rattle = 0;
    lit.fill(0);
    flinch.reset();
    wounds.reset((gate.id * 0.618) % 1);
    model.scale.setScalar(1);
    scene.add(model);
  };

  /** The doors fly open and swing back a little, creep shut and fall into the lock. */
  const swingDoors = ({ anim }: EnemyState, t: number, dt: number, time: number) => {
    if (anim === 'attack' || anim === 'stagger') {
      swing += ((1 - open) * SPRING.pull - swing * SPRING.rest) * Math.min(dt, 1 / 30);
      open += swing * Math.min(dt, 1 / 30);
    } else {
      swing = 0;
      // They rattle until it holds its breath.
      const wanted = anim === 'recover' ? 1 - t * t : anim === 'windup' ? 0.055 * smooth(t, 0.1, 1) * (flags.savage ? 1.6 * (1 - smooth(t, 0.84, 0.92)) : 1) * Math.abs(Math.sin(time * 31) + 0.4 * Math.sin(time * 47)) : 0;
      open += (wanted - open) * (1 - Math.exp(-40 * dt));
    }
  };

  const pose = (gate: EnemyState, t: number, time: number) => {
    const { anim } = gate;
    const falling = anim === 'death' ? t : 0;
    const hinge = (door: typeof left, side: 1 | -1, [turn, tilt, drop]: readonly [number, number, number]) => {
      const falls = smooth(falling, 0.08, 0.34) ** 2;
      door.bone.position.copy(door.home);
      door.bone.position.y += drop * broken - 0.12 * falls;
      door.bone.rotation.set(1.15 * falls, side * MathUtils.lerp(WIDE * open, turn, broken) * (1 - 0.5 * falls), side * tilt * broken);
    };
    hinge(left, 1, HANGS.left);
    hinge(right, -1, HANGS.right);

    // First the posts give way, then the roof comes down between them.
    const lean = smooth(falling, 0, 0.45);
    postL.bone.rotation.set(-0.1 * lean, 0, -0.24 * lean);
    postR.bone.rotation.set(0.14 * lean, 0, 0.17 * lean);
    const drop = smooth(falling, 0.06, 0.42) ** 2;
    roof.bone.position.copy(roof.home);
    roof.bone.position.y -= 1.55 * drop;
    roof.bone.position.z += 0.35 * drop;
    roof.bone.rotation.set(0.3 * drop, 0.06 * drop, -0.16 * drop);

    // The face snarls: it comes forward and looks down at him.
    const snarl = anim === 'windup' ? smooth(t, 0, 0.7) : anim === 'attack' ? 1 - 0.6 * smooth(t, 0.2, 0.8) : 0;
    mask.bone.position.copy(mask.home);
    mask.bone.position.z += 0.13 * snarl;
    mask.bone.rotation.set(0.16 * snarl + 0.02 * Math.sin(time * 1.3) + 0.5 * drop, 0.05 * Math.sin(time * 27) * snarl * (anim === 'windup' ? 1 : 0), 0);
    mask.bone.scale.setScalar(1 + 0.07 * snarl);

    // All of it trembles when it rises, before the doors open, and under every blow.
    const rising = anim === 'spawn' ? 1 - smooth(t, 0.7, 1) : 0;
    const shaking = 0.012 * rising + 0.006 * (anim === 'windup' ? t : 0) + 0.02 * rattle + 0.02 * smooth(falling, 0, 0.1) * (1 - smooth(falling, 0.3, 0.6));
    root.bone.position.copy(root.home);
    root.bone.position.x += shaking * Math.sin(time * 53);
    root.bone.position.y -= anim === 'spawn' ? BELOW * (1 - smooth(t, 0, 0.86)) : 0.9 * smooth(falling, 0.4, 1);
    const out = anim === 'attack' ? (t * gate.animDuration) / BENDS.lasts : 1;
    const bend = anim === 'windup' ? BENDS.in * smooth(t, 0.15, 0.85) : out < 1 ? MathUtils.lerp(BENDS.in, 0, smooth(out, 0, 0.1)) - BENDS.out * smooth(out, 0, 0.16) * (1 - smooth(out, 0.16, 1)) : 0;
    root.bone.rotation.set(-0.5 * shaking * Math.sin(time * 41) + bend, 0, shaking * Math.sin(time * 37));
    portal.rotation.x = bend;
    portal.position.y = DARK.floor + DARK.height / 2 + root.bone.position.y - root.home.y;
    portal.scale.set(1, Math.max(0.01, 1 - drop * 0.7), 1);
  };

  const light = (gate: EnemyState, frame: FrameInfo, t: number) => {
    const { anim } = gate;
    const { foeDt: dt, time } = frame;
    const dying = anim === 'death';
    const wanted = anim === 'windup' ? (flags.savage ? smooth(t, 0, 0.5) : t * t) : anim === 'attack' ? 1 - smooth(t, 0, 0.35) : 0;
    alarm += (wanted - alarm) * (1 - Math.exp((wanted > alarm ? -22 : -6) * dt));
    angry += ((anim === 'windup' || (anim === 'attack' && t < 0.3) ? 1 : 0) - angry) * (1 - Math.exp(-9 * dt));
    lamp.copy(HOSTILE_COLOR);
    if (flags.savage) lamp.lerp(REST_COLOR, 1 - angry);
    if (dying) lamp.lerp(SOUL_COLOR, smooth(t, 0, 0.3));
    const ajar = Math.max(Math.min(1, open), broken);
    const breath = 0.85 + 0.2 * Math.sin(time * 2.1);
    const awake = anim === 'spawn' ? smooth(t, 0.75, 1) : 1;
    const eyes = Math.max(EYES.calm * breath, EYES.open * breath * ajar, EYES.alarm * alarm) * awake * (anim === 'stagger' ? 0.45 + 0.25 * Math.sin(time * 31) : 1);
    body.setGlow(lamp, dying ? eyes * (1.5 - t) : eyes);

    const struck = flinch.update(gate.flash, frame.simDt);
    rattle = Math.max(rattle * Math.exp(-9 * frame.simDt), struck);
    const { aura, dissolve, edge, flash } = body.fx;
    aura.value.copy(lamp).multiplyScalar(0.55 * alarm + 0.1 * ajar).addScalar(FLASH_RIM * 0.7 * struck);
    edge.value.copy(SOUL_COLOR).multiplyScalar(EDGE);
    dissolve.value = dying ? smooth(t, BURNS_FROM, 1) : 0;
    flash.value = FLASH * struck;
    body.mesh.castShadow = dissolve.value < 0.5;
    wounds.update(gate, frame.simDt, dying ? t : 0);

    const { uTint, uPower, uClock } = portal.material.uniforms;
    (uTint.value as Color).copy(lamp);
    uPower.value = (0.75 + 0.9 * ajar + 1.6 * alarm) * awake * (dying ? 2.2 * (1 - smooth(t, 0.2, 0.7)) : 1);
    clock += dt * (0.5 + 1.1 * ajar + 2 * alarm);
    uClock.value = clock;
    portal.visible = !dying || t < 0.7;
  };

  const burn = (gate: EnemyState, dt: number, time: number) => {
    const alive = gate.anim !== 'death';
    for (let i = 0; i < GATE.holds; i++) {
      const wanted = alive && i < gate.belly ? 1 : 0;
      lit[i] += (wanted - lit[i]) * (1 - Math.exp(-(wanted ? 9 : 16) * dt));
      // It flares up as it is lit.
      const flare = wanted ? 1 + 1.6 * lit[i] * (1 - lit[i]) : 1;
      const high = 0.9 + 0.16 * Math.sin(time * 9 + i * 2.1) + 0.08 * Math.sin(time * 23 + i);
      size.set(lit[i] * flare * 1.25, lit[i] * flare * high * 1.35, lit[i] * flare * 1.25).addScalar(1e-4);
      flames.setMatrixAt(i, place.compose(spot.fromArray(lamps, i * 3), upright, size));
    }
    flames.instanceMatrix.needsUpdate = true;
    flames.visible = lit[0] > 0.01;
  };

  return {
    name: 'gate',
    update(frame, sim) {
      const { foeAlpha: alpha, foeDt: dt, time } = frame;
      const gate = sim.enemies.find(({ kind }) => kind === 'gate');
      if (!gate) {
        // The first frame shows it behind the loading screen.
        if (rehearsed && model.parent) {
          id = 0;
          scene.remove(model);
        }
        rehearsed = true;
        return;
      }
      if (gate.id !== id) enter(gate);
      const t = gate.animDuration > 0 ? Math.min(1, drawnAge(gate.animTime, alpha) / gate.animDuration) : 0;
      broken += ((isBroken(gate) ? 1 : 0) - broken) * (1 - Math.exp(-11 * dt));
      model.position.set(gate.x, 0, gate.z);
      model.rotation.y = gate.facing;
      swingDoors(gate, t, dt, time);
      pose(gate, t, time);
      light(gate, frame, t);
      burn(gate, dt, time);
    },
    dispose() {
      portal.geometry.dispose();
      portal.material.dispose();
      flames.geometry.dispose();
      flames.material.dispose();
      flames.dispose();
      body.dispose();
      shape.dispose();
    },
  };
}
