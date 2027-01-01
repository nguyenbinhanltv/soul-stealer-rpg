/**
 * Vạn Cốt. Like the dragon he has no clips: what the rules say is turned into a pose of his bones, see postures.ts, and it takes over
 * from whatever was on screen. A blow lands with the tick that deals it. His bones come flying out of the pond when he gets up, and
 * fall back into it when nothing holds them together any more.
 */
import { Color, MathUtils, Vector3 } from 'three';
import { GIANT } from '../../game/config';
import type { AttackId, EnemyState, GiantState, SimState } from '../../game/types';
import type { FrameInfo, RenderContext, SceneSystem } from '../contracts';
import { HOSTILE_COLOR, SOUL_COLOR } from '../palette';
import { Body, type Shape } from './body';
import { Bonefall } from './bonefall';
import { drawnAge } from './clock';
import { Colossus, LEFT, mixPose, newPose, RIGHT, type Pose } from './colossus';
import { EDGE, FLASH_RIM, gutter } from './enemyView';
import { Flinch } from './flinch';
import { Postures, type Aim } from './postures';
import type { Rims } from './weld';

export const GIANT_RIMS: Rims = { default: 0.8, M_Iron: 0.9, M_Glow: 0 };
/** Old bone is paler than the evening light would have it. */
export const PALLOR = new Color(0.88, 0.98, 1.26);
const { home: HOME, spit: SPIT, sweep: SWEEP } = GIANT;
const FLASH = 0.09;
/** Heat on the silhouette at rest, in the second phase, and at the end of a windup. */
const HEAT = { calm: 0.05, awake: 0.3, alarm: 0.42 };
/** Seconds in which his head goes down, and gets up again; and how much quicker at the end. */
const BOWS = { down: 0.36, up: 0.6, gathers: 1.9 };
/** Seconds that a pose takes at the most to take over from another, and the share of a windup. */
const FADES = { idle: 0.6, windup: 0.45, share: 0.5, stagger: 0.12, roar: 0.25, recover: 0.3 };
/** Metres that a hand is lifted on a way of one metre, and at the most. */
const ARC = { share: 0.24, most: 2.6 };
/** Shares of his rising: from when to when he straightens up, his eyes light up, and he throws his head back. */
const RISES = { from: 0.2, until: 0.66, lit: [0.56, 0.68], crouch: 0.62, deep: -1.7 };
/** Seconds after his death until the last of his bones falls, and those that a cut through his skull takes to show. Share of it at which they burn. */
const DIES = { hangs: 0.75, waits: 0.42, splits: [0.07, 0.6], wide: 0.75, burns: 0.42 };
/** From the middle of the skull's base to between his eyes, as it looks straight ahead. */
const BROW = new Vector3(0, 0.38, 1.05);
/** How soon he follows with his eyes, and with what he has raised. */
const TURNS = { sight: 7, hand: 13 };

const smooth = MathUtils.smoothstep;
const lerp = MathUtils.lerp;

/** Blows that he lays down in front of the ronin. */
const LAID: ReadonlySet<AttackId | null> = new Set<AttackId>(['palm', 'dig', 'clap', 'gnaw', 'sweep']);

export function createGiant(ctx: RenderContext, shape: Shape): SceneSystem {
  const { env, giant: anchors, scene } = ctx;
  const body = new Body(ctx, shape);
  const { model, mesh } = body;
  mesh.frustumCulled = false;
  mesh.material.color.copy(PALLOR);
  const colossus = new Colossus((name) => body.part(name));
  const postures = new Postures(colossus);
  const bonefall = new Bonefall(colossus.bones, HOME);
  const [mouth, core, skull] = ['socket_mouth', 'socket_core', 'skull_L'].map((name) => body.part(name));
  const palms = [LEFT, RIGHT].map((side) => body.part(`finger_${side === LEFT ? 'L' : 'R'}20`));
  const fingers = (['L', 'R'] as const).map((hand) => [body.part(`palm_${hand}`), ...[0, 1, 2, 3, 4].flatMap((i) => [0, 1, 2].map((k) => body.part(`finger_${hand}${i}${k}`)))]);
  const flinch = new Flinch();
  const lamp = new Color();

  const aim: Aim = { side: LEFT, at: new Vector3(), along: Math.PI / 2, bearing: 0, sight: new Vector3(0, 1.1, 11), time: 0 };
  /** What is on screen, what was there when the present state began, and what this one asks for. */
  const held = newPose();
  const from = newPose();
  const want = newPose();
  let id = 0;
  let state = '';
  let since = 0;
  /** The last blow that he has struck or raised a hand for, and how long that took. */
  let blow: AttackId | null = null;
  let lasted = 0;
  /** How far his head has gone down for want of strength, 0 to 1. */
  let bows = 0;
  let heat = 0;
  let alarm = 0;
  let rattle = 0;
  /** The last stroke has gone through his skull. */
  let cloven = false;
  let rehearsed = false;

  model.position.set(HOME.x, 0, HOME.z);
  // Drawn once at a size nobody can see, so he does not arrive with a hitch.
  model.scale.setScalar(1e-4);
  scene.add(model);

  const enter = (giant: EnemyState) => {
    id = giant.id;
    state = '';
    blow = null;
    lasted = bows = heat = alarm = rattle = 0;
    cloven = false;
    aim.time = 0;
    aim.sight.set(0, 1.1, 11);
    flinch.reset();
    bonefall.begin();
    postures.idle(held, aim);
    model.scale.setScalar(1);
    scene.add(model);
  };

  /** Seconds in which a state takes over. A blow goes on from its windup, so there is nothing to take over. */
  const fadeOf = ({ anim, animDuration, attack }: EnemyState): number => {
    switch (anim) {
      case 'windup':
        return Math.min(FADES.windup, animDuration * FADES.share);
      case 'attack':
        return attack === 'roar' ? FADES.roar : 0;
      case 'recover':
        return attack === 'spit' || attack === 'art' ? FADES.recover : 0;
      case 'stagger':
      case 'death':
        return FADES.stagger;
      default:
        return FADES.idle;
    }
  };

  /** Something he has raised, brought down, or left lying there. `gone` counts from the start of the windup, `after` from the blow. */
  const strike = (out: Pose, giant: EnemyState, attack: AttackId | null, gone: number, left: number, after: number): Pose => {
    switch (attack) {
      case 'palm':
        return postures.palmDown(out, aim, left, after);
      case 'dig':
        return postures.digUp(out, aim, gone, left, after);
      case 'clap':
        return postures.clap(out, aim, left, after);
      case 'gnaw':
        return postures.gnaw(out, aim, left, after);
      case 'sweep': {
        const winding = giant.anim === 'windup';
        const going = after < SWEEP.time && giant.anim === 'attack';
        // Stopped by a sword it stays where it is, and all of the arm lies open.
        const slides = !winding && !going && Math.abs(Math.hypot(giant.x - HOME.x, giant.z - SWEEP.z) - SWEEP.rests) < 0.05;
        return postures.sweep(out, aim, winding ? gone / Math.max(0.01, giant.animDuration) : 1, !winding, slides ? SWEEP.rests : 0, Math.max(0, after - lasted));
      }
      default:
        return postures.idle(out, aim);
    }
  };

  const pose = (giant: EnemyState, shown: Readonly<GiantState>, age: number, out: Pose): Pose => {
    const { anim, animDuration, attack } = giant;
    const left = animDuration - age;
    if (bows > 0 && anim !== 'windup' && anim !== 'attack') return postures.bow(out, aim, bows ** BOWS.gathers);
    switch (anim) {
      case 'spawn': {
        const t = age / animDuration;
        const up = smooth(t, RISES.from, RISES.until);
        postures.roar(out, aim, MathUtils.clamp((t - RISES.until) / (1 - RISES.until), 0, 1) * 0.5);
        out.lean += RISES.crouch * (1 - up);
        out.rise += RISES.deep * (1 - up);
        return postures.settle(out, aim, (1 - up) * 0.5);
      }
      case 'windup':
        if (attack === 'spit') return postures.spit(out, aim, age / animDuration, Infinity, true);
        if (attack === 'art') return postures.conjure(out, aim, left, 0, 0);
        return strike(out, giant, attack, age, left, 0);
      case 'attack':
        if (attack === 'roar') return postures.roar(out, aim, age / animDuration, 1);
        if (attack === 'spit') {
          const last = Math.round((animDuration - SPIT.after) / SPIT.every);
          const shot = Math.min(last, Math.floor(age / SPIT.every + 1e-3));
          return postures.spit(out, aim, 1, age - shot * SPIT.every, shot < last);
        }
        if (attack === 'art') {
          const { cage } = shown;
          return postures.conjure(out, aim, 0, Math.max(1e-3, age), cage ? Math.exp(-cage.time * 3.2) * smooth(cage.time, 0, 0.1) : 0);
        }
        return strike(out, giant, attack, 9, 0, Math.max(1e-3, age));
      case 'recover':
        if (LAID.has(attack)) return strike(out, giant, attack, 9, 0, lasted + Math.max(1e-3, age));
        return postures.idle(out, aim);
      case 'stagger':
        // Whatever he has laid down stays where it is.
        strike(out, giant, LAID.has(blow) ? blow : null, 9, 0, lasted + 2);
        return postures.reel(out, aim, aim.side, age / Math.max(0.01, animDuration));
      case 'death':
        strike(out, giant, LAID.has(blow) && shown.part !== 'breast' ? blow : null, 9, 0, lasted + 2);
        return postures.reel(out, aim, aim.side, Math.min(1, age / 1.2));
      default:
        return postures.idle(out, aim);
    }
  };

  /** What he goes for, and whom he looks at. */
  const follow = (giant: EnemyState, shown: Readonly<GiantState>, { player }: Readonly<SimState>, { foeAlpha, foeDt: dt }: FrameInfo, fresh: boolean) => {
    const { at, sight } = aim;
    aim.time += dt;
    const k = 1 - Math.exp(-TURNS.sight * dt);
    sight.x += (player.x - HOME.x - sight.x) * k;
    sight.z += (player.z - HOME.z - sight.z) * k;
    const { anim } = giant;
    const lies = shown.part === 'head' && anim !== 'windup' && anim !== 'attack';
    const x = (lies ? giant.x : shown.x) - HOME.x;
    const z = (lies ? giant.z : shown.z) - HOME.z;
    // It goes on turning while he strikes.
    aim.bearing = lerp(shown.pbearing, shown.bearing, foeAlpha);
    if (anim !== 'windup' && !lies) return;
    if (fresh && !lies) aim.side = shown.side === 1 ? LEFT : RIGHT;
    const near = fresh ? 1 : 1 - Math.exp(-TURNS.hand * dt);
    at.set(at.x + (x - at.x) * near, 0, at.z + (z - at.z) * near);
    aim.along += (shown.along - aim.along) * near;
  };

  const light = (giant: EnemyState, sim: Readonly<SimState>, frame: FrameInfo, t: number) => {
    const { anim, attack } = giant;
    const { foeDt: dt } = frame;
    const { time } = aim;
    const awake = sim.boss?.phase === 2;
    const conjures = anim === 'attack' && attack === 'art';
    const wanted = anim === 'windup' ? t * t : conjures ? 0.8 : anim === 'attack' ? 1 - 0.5 * t : 0;
    alarm += (wanted - alarm) * (1 - Math.exp((wanted > alarm ? -22 : -6) * dt));
    heat += ((awake ? HEAT.awake : HEAT.calm) - heat) * (1 - Math.exp(-3 * dt));
    let strength = heat * (0.85 + 0.25 * Math.sin(time * (awake ? 4.6 : 2.2))) + HEAT.alarm * alarm;
    let glow = 2.1 + 1.2 * (awake ? 1 : 0) + 3.4 * alarm;
    if (anim === 'spawn') glow *= smooth(t, RISES.lit[0], RISES.lit[1]) * (1 + 1.2 * (1 - smooth(t, RISES.lit[1], 1)));
    else if (giant.kneels > 0) {
      strength *= gutter(giant.kneels, time);
      glow *= gutter(giant.kneels, time);
    } else if (anim === 'stagger') glow *= 0.4 + 0.2 * Math.sin(time * 31);
    const dying = anim === 'death';
    const struck = flinch.update(giant.flash, frame.simDt);
    lamp.copy(HOSTILE_COLOR);
    if (dying) {
      lamp.lerp(SOUL_COLOR, smooth(t, 0, 0.3));
      glow *= 1.3 - t;
    }
    const { aura, dissolve, edge, flash } = body.fx;
    aura.value.copy(lamp).multiplyScalar(strength).addScalar(FLASH_RIM * 0.8 * struck);
    edge.value.copy(dying ? SOUL_COLOR : HOSTILE_COLOR).multiplyScalar(EDGE);
    dissolve.value = dying ? smooth(t, DIES.burns, 1) : 0;
    flash.value = FLASH * struck;
    body.setGlow(lamp, glow);
    mesh.castShadow = dissolve.value < 0.55;
    if (anim === 'windup' && attack === 'spit') env.flash(anchors.mouth.x, anchors.mouth.y, anchors.mouth.z, HOSTILE_COLOR, 1.8 * t, 0.12, 8);
    const shakes = anim === 'attack' && attack === 'roar' ? 1 : conjures ? 0.35 : anim === 'stagger' && giant.kneels === 0 ? 0.6 : 0;
    rattle = Math.max(MathUtils.damp(rattle, shakes, 7, dt), 0.4 * struck);
  };

  /** Where the effects can find him. */
  const mark = (there: boolean) => {
    model.updateMatrixWorld();
    mouth.getWorldPosition(anchors.mouth);
    core.getWorldPosition(anchors.heart);
    skull.localToWorld(anchors.brow.copy(BROW));
    palms.forEach((palm, side) => palm.getWorldPosition(anchors.palms[side]));
    fingers.forEach(([wrist, ...bones], side) => {
      const hand = anchors.hands[side];
      hand[0].setFromMatrixPosition(wrist.matrixWorld);
      bones.forEach((bone, i) => {
        const at = i + 1 + Math.floor(i / 3);
        hand[at].setFromMatrixPosition(bone.matrixWorld);
        // The last bone is about as long as the one before it.
        if (i % 3 === 2) hand[at + 1].copy(hand[at]).addScaledVector(hand[at - 1], -1).multiplyScalar(0.9).add(hand[at]);
      });
    });
    anchors.present = there;
  };

  return {
    name: 'giant',
    onEvent(event) {
      if (event.type === 'lastStroke' && event.kind === 'giant') cloven = true;
    },
    update(frame, sim) {
      const shown = sim.giant;
      const giant = shown && sim.enemies.find(({ kind }) => kind === 'giant');
      anchors.splashes.length = 0;
      if (!shown || !giant) {
        // The first frame shows him behind the loading screen.
        if (rehearsed && model.parent) {
          id = 0;
          scene.remove(model);
        }
        rehearsed = true;
        anchors.present = false;
        return;
      }
      if (giant.id !== id) enter(giant);
      const { foeAlpha, foeDt: dt } = frame;
      const { anim, animDuration, animTime, attack } = giant;
      const now = `${anim}/${attack}`;
      const fresh = now !== state || animTime < since;
      if (fresh) {
        mixPose(held, held, 0, from);
        // Once his jaws are in the ground his head is down already.
        if (blow === 'gnaw' && anim === 'stagger') bows = 1;
      }
      state = now;
      since = animTime;
      if (anim === 'windup' || anim === 'attack') blow = attack;
      if (anim === 'attack') lasted = animDuration;
      const falls = shown.part === 'head' && (anim === 'stagger' || anim === 'death' || (anim === 'recover' && attack === 'art'));
      bows = falls ? Math.min(1, bows + dt / BOWS.down) : Math.max(0, bows - dt / BOWS.up);
      follow(giant, shown, sim, frame, fresh);

      const age = drawnAge(animTime, foeAlpha);
      pose(giant, shown, age, want);
      const fade = fadeOf(giant);
      const share = fade > 0 ? smooth(age, 0, fade) : 1;
      mixPose(from, want, share, held);
      if (share < 1) {
        // Nobody draws a hand through the ground.
        for (const side of [LEFT, RIGHT] as const) {
          const way = from.hands[side].at.distanceTo(want.hands[side].at);
          const lifted = Math.min(ARC.most, way * ARC.share) * Math.sin(Math.PI * share);
          held.hands[side].at.y += lifted;
          held.hands[side].stump.y += lifted;
        }
      }

      const t = animDuration > 0 ? Math.min(1, age / animDuration) : 0;
      light(giant, sim, frame, t);
      const { time } = aim;
      const awake = sim.boss?.phase === 2;
      const cleft = cloven && anim === 'death' ? DIES.wide * smooth(age, DIES.splits[0], DIES.splits[1]) : 0;
      colossus.put(held, { time, dt, breath: Math.sin(time * 1.3), rattle, beat: 1 + (0.08 + 0.1 * alarm) * Math.max(0, Math.sin(time * (awake ? 7.5 : 4.2))) ** 3, split: cleft });
      if (anim === 'spawn') bonefall.gather(t);
      else if (anim === 'death') bonefall.drop(age - (cloven ? DIES.waits : 0.1), DIES.hangs);
      else bonefall.splashes.length = 0;
      anchors.splashes.push(...bonefall.splashes);
      mark(anim !== 'spawn' ? body.fx.dissolve.value < 0.3 : t > RISES.lit[0]);
    },
    dispose() {
      body.dispose();
      shape.dispose();
    },
  };
}
