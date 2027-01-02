/**
 * Giao Long. It has no clips: its spine is laid along the way its head has come,
 * in arches that stay where they are while it swims through them, so it dives,
 * leaps and winds itself round somebody without anything being drawn for it.
 * The head, the jaws, the feelers and the legs follow what the rules say.
 */
import { Color, MathUtils, Vector3 } from 'three';
import { flags } from '../../flags';
import { DRAGON } from '../../game/config';
import type { EnemyState, SimState } from '../../game/types';
import type { FrameInfo, RenderContext, SceneSystem } from '../contracts';
import { HOSTILE_COLOR, SOUL_COLOR } from '../palette';
import { Body, type Shape } from './body';
import { drawnAge } from './clock';
import { EDGE, FLASH_RIM, gutter } from './enemyView';
import { Flinch } from './flinch';
import { Serpent, slither, type Bearing } from './serpent';
import { dampAngle } from './turns';
import type { Rims } from './weld';

const { points: POINTS, step: STEP } = DRAGON.spine;
export const DRAGON_RIMS: Rims = { default: 0.7, M_Iron: 0.9, M_Glow: 0 };
const TURN = 16;
/** How high it carries its head, and how many metres of neck come up out of the water for it. */
const HEAD = 1.05;
const NECK = 3;
/** Its back stands out of the water in arches: how deep the body lies on the whole, how high they are, and radians a metre. */
const ARCH = { lies: -0.42, high: 0.6, bend: 1.02, drift: 0.55 };
/** Metres round the ronin in which the body goes under his feet instead of through him. */
const SHY = 1.7;
/**
 * After a leap the rules keep his head still under the water, and his body would stand in the air like a post. So it goes on behind him and
 * winds itself up below: metres a second, as it comes down and after that, over how many metres it comes to rest, and how wide and how much
 * deeper the ring is. Before a leap he stays as he lies, for where he is has to be seen.
 */
const POUR = { falls: 20, pace: 8, slows: 6, eases: 5, round: 1.5, below: 0.9 };
const LENGTH = POINTS * STEP;
const FLASH = 0.16;
const BURNS_FROM = 0.45;
/** Heat on the silhouette at rest, in the second phase, and at the end of a windup. */
const HEAT = { calm: 0.12, awake: 0.45, alarm: 0.7 };

const smooth = MathUtils.smoothstep;
const lerp = MathUtils.lerp;

/** What the head does, and how much further up it is held. */
interface Carriage extends Bearing {
  rear: number;
}

function bearingOf({ anim, attack, animTime, kneels }: EnemyState, t: number, time: number, out: Carriage): void {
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

export function createDragon(ctx: RenderContext, shape: Shape): SceneSystem {
  const { env, scene } = ctx;
  const body = new Body(ctx, shape);
  const { model, mesh } = body;
  // It is laid out all over the pond, and only there while it is about.
  mesh.frustumCulled = false;
  const serpent = new Serpent((name) => body.part(name));
  const { at, wake } = serpent;
  const mouth = body.part('socket_mouth');
  ctx.dragon.spine = at;
  const flinch = new Flinch();
  const bearing: Carriage = { pitch: 0, jaws: 0, rear: 0 };
  const held: Carriage = { pitch: 0, jaws: 0, rear: 0 };
  const lamp = new Color();
  const nose = new Vector3();
  let id = 0;
  let facing = 0;
  let heat = 0;
  let alarm = 0;
  let rehearsed = false;
  /** How much of him has gone down after his head, and how far from the head of the rules the one he is drawn by is. */
  let poured = 0;
  let sunk = 0;
  const lead = new Vector3();

  // Drawn once at a size nobody can see, so it does not arrive with a hitch.
  model.scale.setScalar(1e-4);
  scene.add(model);

  const enter = (dragon: EnemyState) => {
    id = dragon.id;
    facing = dragon.facing;
    model.scale.setScalar(1);
    wake.begin(dragon.x, dragon.y, dragon.z, facing);
    flinch.reset();
    heat = alarm = poured = sunk = 0;
    bearingOf(dragon, 0, 0, held);
    scene.add(model);
  };

  /** Where his body is drawn to: his head, or a ring below it as long as he waits there after a leap, see POUR. */
  const pour = ({ anim, animTime, attack, encore }: EnemyState, t: number, dt: number): Vector3 => {
    const waits = attack === 'breach' && (anim === 'recover' || (anim === 'windup' && encore && t < 0.82)) && nose.y < 0.1 - DRAGON.depth;
    if (waits) {
      const pace = POUR.pace + (POUR.falls - POUR.pace) * Math.exp(-POUR.slows * animTime);
      poured += pace * Math.min(1, (LENGTH - poured) / POUR.eases) * dt;
      sunk = Math.min(1, sunk + dt / 0.12);
    } else {
      poured = 0;
      sunk = Math.max(0, sunk - dt / 0.14);
    }
    const angle = facing + poured / POUR.round;
    lead.set(nose.x + Math.sin(angle) * POUR.round, nose.y - POUR.below, nose.z + Math.cos(angle) * POUR.round);
    return lead.lerp(nose, 1 - sunk);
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
      slither(at, i, s, time, afloat * (1 - gripped));
    }
  };

  const pose = (dragon: EnemyState, dt: number, time: number) => {
    const k = 1 - Math.exp(-(dragon.anim === 'attack' ? 30 : 14) * dt);
    held.pitch += (bearing.pitch - held.pitch) * k;
    held.jaws += (bearing.jaws - held.jaws) * (1 - Math.exp(-34 * dt));
    held.rear += (bearing.rear - held.rear) * k;

    const { anim, animTime, kneels } = dragon;
    const roll = kneels > 0 ? 0.34 * smooth(animTime, 0.2, 0.9) : anim === 'stagger' || anim === 'death' ? 0.3 * Math.sin(time * 3) : 0;
    serpent.pose(held, facing, roll, alarm, time);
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
      wake.follow(flags.savage ? pour(dragon, t, dt) : nose);
      lay(sim, time);
      serpent.bend(facing);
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
