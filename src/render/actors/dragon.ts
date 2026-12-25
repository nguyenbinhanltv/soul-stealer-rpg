/**
 * Giao Long. It has no clips: its spine is laid along the way its head has come,
 * in arches that stay where they are while it swims through them, so it dives,
 * leaps and winds itself round somebody without anything being drawn for it.
 * The head, the jaws, the feelers and the legs follow what the rules say.
 */
import { Color, MathUtils, Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import { DRAGON } from '../../game/config';
import type { EnemyState, SimState } from '../../game/types';
import type { FrameInfo, RenderContext, SceneSystem } from '../contracts';
import { HOSTILE_COLOR, SOUL_COLOR } from '../palette';
import { Body, Shape } from './body';
import { drawnAge } from './clock';
import { EDGE, FLASH_RIM, gutter } from './enemyView';
import { Flinch } from './flinch';
import { dampAngle } from './turns';
import { Wake } from './wake';
import type { Rims } from './weld';

const { points: POINTS, step: STEP } = DRAGON.spine;
const RIMS: Rims = { default: 0.7, M_Iron: 0.9, M_Glow: 0 };
const TURN = 16;
/** How high it carries its head, and how many metres of neck come up out of the water for it. */
const HEAD = 1.05;
const NECK = 3;
/** Its back stands out of the water in arches: how deep the body lies on the whole, how high they are, and radians a metre. */
const ARCH = { lies: -0.42, high: 0.6, bend: 1.02, drift: 0.55 };
/** Bends to either side that run down the body, once the neck is over. */
const SLITHER = { wide: 0.3, bend: 0.8, pace: 2.1, from: 2.5 };
/** Metres round the ronin in which the body goes under his feet instead of through him. */
const SHY = 1.7;
const FLASH = 0.16;
const BURNS_FROM = 0.45;
/** Heat on the silhouette at rest, in the second phase, and at the end of a windup. */
const HEAT = { calm: 0.12, awake: 0.45, alarm: 0.7 };
const FEELERS = ['L', 'R'] as const;
const JOINTS = 4;
/** Where the legs are, in points of the spine. */
const LEGS = [
  { name: 'leg_FL', at: 7, side: 1, beat: 0 },
  { name: 'leg_FR', at: 7, side: -1, beat: Math.PI },
  { name: 'leg_BL', at: 17, side: 1, beat: Math.PI * 0.5 },
  { name: 'leg_BR', at: 17, side: -1, beat: Math.PI * 1.5 },
] as const;

const smooth = MathUtils.smoothstep;
const lerp = MathUtils.lerp;
const UP = new Vector3(0, 1, 0);

/** A bone that is put somewhere by hand, wherever its parent may be. */
class Placed {
  /** Where it is in the model at rest, and which way it is turned there. */
  readonly home = new Vector3();
  readonly rest = new Quaternion();
  /** Out of the model and into the axes of its parent, which stays as it is. */
  private readonly inwards = new Matrix4();
  private readonly unturned = new Quaternion();

  constructor(readonly bone: Object3D) {
    bone.updateWorldMatrix(true, false);
    bone.getWorldQuaternion(this.rest);
    bone.getWorldPosition(this.home);
    this.inwards.copy(bone.parent!.matrixWorld).invert();
    this.unturned.setFromRotationMatrix(this.inwards);
  }

  /** `turn` is that of the body around it: none, and it looks the way it does at rest. */
  put(position: Vector3, turn: Quaternion): void {
    this.bone.position.copy(position).applyMatrix4(this.inwards);
    this.bone.quaternion.copy(this.unturned).multiply(turn).multiply(this.rest);
  }
}

/** What the head does: nose up in radians, jaws open 0..1, and how much further up it is held. */
interface Bearing {
  pitch: number;
  jaws: number;
  rear: number;
}

function bearingOf({ anim, attack, animTime, kneels }: EnemyState, t: number, time: number, out: Bearing): void {
  out.pitch = 0.05 + 0.05 * Math.sin(time * 1.7);
  out.jaws = 0.12 + 0.06 * Math.sin(time * 1.3);
  out.rear = 0;
  const say = (pitch: number, jaws: number, rear = 0) => Object.assign(out, { pitch, jaws, rear });
  // Its strength is spent: the head lies on the water, and only the breath goes in and out.
  if (kneels > 0) return void say(-0.16 + 0.05 * Math.sin(time * 2), 0.42 + 0.14 * Math.sin(time * 2), -0.98 * smooth(animTime, 0, 0.7));
  switch (anim) {
    case 'spawn':
      return void say(0.9 * (1 - smooth(t, 0.55, 0.95)), smooth(t, 0.4, 0.6) * (1 - 0.8 * smooth(t, 0.8, 1)), 0.8 * smooth(t, 0.3, 0.6) * (1 - smooth(t, 0.75, 1)));
    case 'windup':
      if (attack === 'bite') return void say(0.35 * smooth(t, 0, 0.6), 0.95 * smooth(t, 0.15, 0.7), 0.7 * smooth(t, 0, 0.6));
      if (attack === 'jets') return void say(0.42 * smooth(t, 0, 0.5) - 0.2 * smooth(t, 0.8, 1), 0.2 + 0.2 * smooth(t, 0, 0.9), 0.4 * smooth(t, 0, 0.7));
      if (attack === 'art') return void say(0.75 * smooth(t, 0.6, 1), 0.9 * smooth(t, 0.7, 1), 0.7 * smooth(t, 0.6, 1));
      return void say(-0.35 * smooth(t, 0, 0.25) * (1 - smooth(t, 0.3, 0.6)), 0.1);
    case 'attack':
      if (attack === 'bite') return void say(-0.12, t < 0.45 ? 1 : 0, -0.55 * smooth(t, 0, 0.3));
      if (attack === 'jets') return void say(-0.14, 0.85, 0.2);
      // It goes up like an arrow and comes down like one.
      if (attack === 'breach') return void say(1.05 * Math.cos(Math.PI * t), 0.3 + 0.7 * Math.sin(Math.PI * t), 0);
      if (attack === 'art') return void say(0.75 + 0.06 * Math.sin(time * 9), 0.95, 0.7);
      if (attack === 'roar') return void say(0.7 * smooth(t, 0, 0.25) * (1 - smooth(t, 0.8, 1)), smooth(t, 0.05, 0.25) * (1 - 0.9 * smooth(t, 0.8, 1)), 0.9 * smooth(t, 0, 0.25) * (1 - smooth(t, 0.8, 1)));
      return void say(0, 0.5);
    case 'recover':
      return void say(-0.1 + 0.05 * Math.sin(time * 6), 0.3 + 0.12 * Math.sin(time * 6), -0.45 * smooth(t, 0, 0.15) * (1 - smooth(t, 0.8, 1)));
    case 'stagger':
      return void say(-0.3 + 0.22 * Math.sin(t * 14) * (1 - t), 0.6, -0.75 * smooth(t, 0, 0.15) * (1 - smooth(t, 0.8, 1)));
    case 'death':
      return void say(1.25 * smooth(t, 0, 0.3) - 1.1 * smooth(t, 0.45, 0.8), smooth(t, 0, 0.12) * (1 - 0.5 * smooth(t, 0.6, 1)), 1.3 * smooth(t, 0, 0.3) * (1 - smooth(t, 0.42, 0.75)));
    default:
  }
}

export function createDragon(ctx: RenderContext): SceneSystem {
  const { env, scene } = ctx;
  const shape = new Shape(ctx.assets, 'dragon', RIMS);
  const body = new Body(ctx, shape);
  const { model, mesh } = body;
  // It is laid out all over the pond, and only there while it is about.
  mesh.frustumCulled = false;
  const placed = (name: string) => new Placed(body.part(name));
  const spine = Array.from({ length: POINTS }, (_, i) => placed(`spine_${i}`));
  const head = placed('head');
  const jaw = body.part('jaw');
  const pearl = body.part('pearl');
  const legs = LEGS.map((leg) => ({ ...leg, bone: placed(leg.name) }));
  const feelers = FEELERS.map((side) => Array.from({ length: JOINTS }, (_, i) => body.part(`whisker_${side}${i}`)));
  const jawRest = jaw.quaternion.clone();
  const feelerRest = feelers.map((chain) => chain.map((bone) => bone.quaternion.clone()));

  const mouth = body.part('socket_mouth');
  const wake = new Wake(POINTS, STEP);
  const at = wake.points;
  ctx.dragon.spine = at;
  const turns = Array.from({ length: POINTS }, () => new Quaternion());
  const flinch = new Flinch();
  const bearing: Bearing = { pitch: 0, jaws: 0, rear: 0 };
  const held: Bearing = { pitch: 0, jaws: 0, rear: 0 };
  const lamp = new Color();
  const nose = new Vector3();
  const ahead = new Vector3();
  const left = new Vector3();
  const over = new Vector3();
  const spot = new Vector3();
  const basis = new Matrix4();
  const extra = new Quaternion();
  const swing = new Quaternion();
  /** Its left and its nose, for the head itself and as the bones on the head see them. */
  const ACROSS = new Vector3(1, 0, 0);
  const FORWARD = new Vector3(0, 0, 1);
  const inHead = head.rest.clone().invert();
  const across = ACROSS.clone().applyQuaternion(inHead);
  const forward = FORWARD.clone().applyQuaternion(inHead);
  const upright = UP.clone().applyQuaternion(inHead);
  let id = 0;
  let facing = 0;
  let heat = 0;
  let alarm = 0;
  let rehearsed = false;

  // Drawn once at a size nobody can see, so it does not arrive with a hitch.
  model.scale.setScalar(1e-4);
  scene.add(model);

  const enter = (dragon: EnemyState) => {
    id = dragon.id;
    facing = dragon.facing;
    model.scale.setScalar(1);
    wake.begin(dragon.x, dragon.y, dragon.z, facing);
    flinch.reset();
    heat = alarm = 0;
    bearingOf(dragon, 0, 0, held);
    scene.add(model);
  };

  /** From where the head has been to where the body is: neck, arches, bends, and out of the way of the ronin's feet. */
  const lay = (sim: Readonly<SimState>, time: number) => {
    const { player } = sim;
    const coil = sim.dragon;
    for (let i = 0; i < POINTS; i++) {
      const p = at[i];
      const s = i * STEP;
      // In the air nothing of this applies: there it is as straight as its leap.
      const afloat = 1 - smooth(p.y, 0.1, 1.1);
      const neck = 1 - smooth(s, 0, NECK);
      const along = wake.travelled - s;
      const arch = ARCH.lies + ARCH.high * Math.sin(along * ARCH.bend + time * ARCH.drift);
      const tail = smooth(s, NECK * 0.7, NECK * 1.4) * (1 - 0.6 * smooth(s, STEP * POINTS * 0.8, STEP * POINTS));
      const gripped = coil ? coil.grip : 0;
      let lift = lerp(0, arch, tail);
      if (coil && gripped > 0) {
        const near = 1 - smooth(Math.hypot(p.x - coil.coilX, p.z - coil.coilZ), DRAGON.coil.ring + 0.4, DRAGON.coil.ring + 2.5);
        const pull = 1 - DRAGON.coil.squeeze * gripped * near;
        // The head has already gone where the rules want it.
        if (i > 0) {
          p.x = coil.coilX + (p.x - coil.coilX) * lerp(1, pull, Math.min(1, s / 1.8));
          p.z = coil.coilZ + (p.z - coil.coilZ) * lerp(1, pull, Math.min(1, s / 1.8));
        }
        // Pressed together it rises, one turn on top of the other.
        lift = lerp(lift, 0.15 + 0.045 * s, gripped * near * tail);
      }
      const holdsUp = HEAD + held.rear;
      p.y += (lift + holdsUp * neck) * afloat + 0.2 * (1 - afloat);
      const shy = Math.hypot(p.x - player.x, p.z - player.z);
      if (s > NECK && shy < SHY && p.y < 1.2) p.y -= 1.4 * (1 - smooth(shy, SHY * 0.45, SHY));
      if (s > SLITHER.from) {
        const wide = SLITHER.wide * smooth(s, SLITHER.from, SLITHER.from + 4) * afloat * (1 - gripped);
        const q = at[i - 1];
        const dx = q.x - p.x;
        const dz = q.z - p.z;
        const size = Math.hypot(dx, dz) || 1;
        const bend = wide * Math.sin(s * SLITHER.bend - time * SLITHER.pace);
        p.x += (dz / size) * bend;
        p.z -= (dx / size) * bend;
      }
    }
  };

  /** Turns every point of the spine along the body, with its back up. */
  const orient = () => {
    for (let i = 0; i < POINTS; i++) {
      ahead.subVectors(at[Math.max(0, i - 1)], at[Math.min(POINTS - 1, i + 1)]);
      if (ahead.lengthSq() < 1e-6) ahead.set(Math.sin(facing), 0, Math.cos(facing));
      ahead.normalize();
      left.crossVectors(UP, ahead);
      // Straight up or down there is no left: keep that of the point before.
      if (left.lengthSq() < 0.02 && i > 0) left.set(1, 0, 0).applyQuaternion(turns[i - 1]);
      left.normalize();
      over.crossVectors(ahead, left);
      turns[i].setFromRotationMatrix(basis.makeBasis(left, over, ahead));
      spine[i].put(at[i], turns[i]);
    }
  };

  const pose = (dragon: EnemyState, dt: number, time: number) => {
    const k = 1 - Math.exp(-(dragon.anim === 'attack' ? 30 : 14) * dt);
    held.pitch += (bearing.pitch - held.pitch) * k;
    held.jaws += (bearing.jaws - held.jaws) * (1 - Math.exp(-34 * dt));
    held.rear += (bearing.rear - held.rear) * k;

    extra.setFromAxisAngle(UP, facing).multiply(swing.setFromAxisAngle(ACROSS, -held.pitch));
    if (dragon.kneels > 0) extra.multiply(swing.setFromAxisAngle(FORWARD, 0.34 * smooth(dragon.animTime, 0.2, 0.9)));
    else if (dragon.anim === 'stagger' || dragon.anim === 'death') extra.multiply(swing.setFromAxisAngle(FORWARD, 0.3 * Math.sin(time * 3)));
    head.put(at[0], extra);
    // The first bit of neck turns with the head, or it would be wrung.
    spine[0].put(at[0], turns[0].slerp(extra, 0.75));
    spine[1].bone.quaternion.slerp(spine[0].bone.quaternion, 0.35);
    jaw.quaternion.setFromAxisAngle(across, held.jaws * 0.62).multiply(jawRest);
    pearl.scale.setScalar(1 + 0.12 * alarm + 0.05 * Math.sin(time * 3.1));
    feelers.forEach((chain, side) =>
      chain.forEach((bone, i) => {
        const way = side === 0 ? 1 : -1;
        bone.quaternion
          .setFromAxisAngle(upright, way * 0.24 * Math.sin(time * 2.3 - i * 0.9 + side))
          .multiply(swing.setFromAxisAngle(across, 0.26 * Math.sin(time * 1.9 - i * 1.1 + side * 2)))
          .multiply(extra.setFromAxisAngle(forward, 0.05 * way))
          .multiply(feelerRest[side][i]);
      }),
    );
    for (const { bone, at: point, side, beat } of legs) {
      const i = Math.min(POINTS - 1, point);
      spot.copy(bone.home);
      spot.z += i * STEP;
      spot.applyQuaternion(turns[i]).add(at[i]);
      swing.setFromAxisAngle(UP, side * (0.35 + 0.4 * Math.sin(time * 4.2 + beat)));
      bone.put(spot, extra.copy(turns[i]).multiply(swing));
    }
  };

  const light = (dragon: EnemyState, sim: Readonly<SimState>, frame: FrameInfo, t: number) => {
    const { anim, attack } = dragon;
    const { foeDt: dt, time } = frame;
    const awake = sim.boss?.phase === 2;
    const wanted = anim === 'windup' ? t * t : anim === 'attack' ? 1 - 0.5 * t : 0;
    alarm += (wanted - alarm) * (1 - Math.exp((wanted > alarm ? -22 : -6) * dt));
    heat += ((awake ? HEAT.awake : HEAT.calm) - heat) * (1 - Math.exp(-3 * dt));
    let strength = heat * (0.85 + 0.25 * Math.sin(time * (awake ? 4.6 : 2.2))) + HEAT.alarm * alarm;
    if (dragon.kneels > 0) strength *= gutter(dragon.kneels, time);
    else if (anim === 'stagger') strength *= 0.3 + 0.15 * Math.sin(time * 31);
    const dying = anim === 'death';
    const struck = flinch.update(dragon.flash, frame.simDt);
    lamp.copy(HOSTILE_COLOR);
    if (dying) lamp.lerp(SOUL_COLOR, smooth(t, 0, 0.35));
    const { aura, dissolve, edge, flash } = body.fx;
    aura.value.copy(lamp).multiplyScalar(strength).addScalar(FLASH_RIM * struck);
    edge.value.copy(dying ? SOUL_COLOR : HOSTILE_COLOR).multiplyScalar(EDGE);
    dissolve.value = dying ? smooth(t, BURNS_FROM, 1) : 0;
    flash.value = FLASH * struck;
    body.setGlow(lamp, (1.7 + 1.1 * heat + 3.6 * alarm) * (anim === 'stagger' ? 0.35 : 1));
    if (attack === 'jets' && anim === 'windup') env.flash(ctx.dragon.mouth.x, ctx.dragon.mouth.y, ctx.dragon.mouth.z, HOSTILE_COLOR, 1.6 * t, 0.12, 6);
  };

  return {
    name: 'dragon',
    update(frame, sim) {
      const { foeAlpha: alpha, foeDt: dt, time } = frame;
      const dragon = sim.dragon && sim.enemies.find(({ kind }) => kind === 'dragon');
      if (!dragon) {
        // The first frame shows it behind the loading screen.
        if (rehearsed && model.parent) {
          id = 0;
          scene.remove(model);
        }
        rehearsed = true;
        ctx.dragon.present = false;
        return;
      }
      if (dragon.id !== id) enter(dragon);
      nose.set(lerp(dragon.px, dragon.x, alpha), lerp(dragon.py, dragon.y, alpha), lerp(dragon.pz, dragon.z, alpha));
      facing = dampAngle(facing, dragon.facing, TURN, dt);
      const age = drawnAge(dragon.animTime, alpha);
      const t = dragon.animDuration > 0 ? Math.min(1, age / dragon.animDuration) : 0;
      bearingOf(dragon, t, time, bearing);
      wake.follow(nose);
      lay(sim, time);
      orient();
      pose(dragon, dt, time);
      model.updateMatrixWorld();
      mouth.getWorldPosition(ctx.dragon.mouth);
      ctx.dragon.present = body.fx.dissolve.value < 0.3;
      light(dragon, sim, frame, t);
    },
    dispose() {
      body.dispose();
      shape.dispose();
    },
  };
}
