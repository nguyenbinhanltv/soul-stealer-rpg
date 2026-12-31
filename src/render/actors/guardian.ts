/**
 * Hộ Pháp: the souls of the lords who serve him. One steps out of the body he has just cut down; and when One Flash calls, the warden
 * rises at his back and sweeps the pond, his reflection goes through a crowd, the dragon leaps over his head and hunts among them, the
 * giant gets up behind him and brings his palms together, and the fox sits down there and lets her nine fires fly.
 */
import { Color, MathUtils, Vector3 } from 'three';
import { DRAGON, FOX, GUARD } from '../../game/config';
import type { GameEvent, GuardianState, LordKind } from '../../game/types';
import type { FrameInfo, RenderContext, SceneSystem, TailFire } from '../contracts';
import { STAND_IN, type Figure } from '../figures';
import { SOUL_COLOR } from '../palette';
import { Afterimages, type GhostStyle, type Pose } from './afterimages';
import { Body, type Shape } from './body';
import { withoutRestTracks } from './clips';
import { drawnAge } from './clock';
import { Colossus, LEFT, mixPose, newPose } from './colossus';
import { Motion } from './motion';
import { HAT } from './outfit';
import { Postures, type Aim } from './postures';
import { RoninMotion, type Act, type Clip } from './roninMotion';
import { Serpent, slither } from './serpent';
import { Spirit } from './spirit';
import { Tails, type Fan } from './tails';

type Event<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

/** What the souls of all of them do. */
interface Soul {
  /** Steps out of the body that has just fallen there, while the ronin stands with his back to it. */
  part(event: Event<'guardTaken'>, ronin: Readonly<{ x: number; z: number }>): void;
  /** Draws it. `guardian` is set as long as it is the one who has been called. */
  update(frame: FrameInfo, guardian: Readonly<GuardianState> | null): void;
  onEvent?(event: GameEvent): void;
  clear(): void;
  dispose(): void;
}

const smooth = MathUtils.smoothstep;
const lerp = MathUtils.lerp;
const easeOut = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

/** Seconds after the last stroke at which a soul begins to rise from the body, those until it is all there, until it goes, and until it has gone. */
const PARTS = { waits: 0.16, comes: 0.5, goes: 1.15, gone: 1.85 };
/** Metres that it floats up meanwhile. */
const FLOATS = 1.1;
/** Share of a soul that is there at this moment of its parting. */
const presence = (t: number) => smooth(t, PARTS.waits, PARTS.comes) * (1 - smooth(t, PARTS.goes, PARTS.gone));

// --- The warden ------------------------------------------------------------------

/** He is larger than he was. Metres below the water from which he comes, and seconds that takes. */
const TOWERS = { size: 1.24, deep: -3.2, comes: 0.34 };
/** Seconds of the call at which he begins to draw back, and to cut, so that the blade is across when the blow falls; and at which he fades. */
const DRAWS = 0.05;
const CUTS = GUARD.warden.strikes - 0.1;
const FADES = 0.86;
const TALL = 5.4;

function createSwordsman(ctx: RenderContext, shape: Shape): Soul {
  const { assets } = ctx;
  const spirit = new Spirit(ctx, shape, TALL);
  const { model } = spirit;
  const motion = new Motion(model, [withoutRestTracks(assets.clips('warden'), model)]);
  const windup = motion.duration('cleave_windup');
  const cleave = motion.duration('cleave');
  const idle = motion.duration('idle');
  /** Seconds since his soul has left his body, or -1. */
  let parting = -1;
  let serves = false;
  let clip = '';
  let floor = 0;
  spirit.rehearse();

  const play = (next: string, fade: number, pace = 0) => {
    if (clip === next) return;
    clip = next;
    motion.play(next, fade, 0, pace);
  };
  const place = (x: number, y: number, z: number, facing: number) => {
    model.position.set(x, y, z);
    model.rotation.y = facing;
  };

  return {
    part({ x, z, facing }) {
      parting = 0;
      floor = 0;
      clip = '';
      place(x, 0, z, facing);
      spirit.appear();
    },
    update({ alpha, simDt }, guardian) {
      if (guardian) {
        const t = drawnAge(guardian.time, alpha);
        if (!serves) {
          serves = true;
          parting = -1;
          clip = '';
          spirit.appear(TOWERS.size);
        }
        const { x, z, facing } = guardian;
        place(x, lerp(TOWERS.deep, 0, easeOut(t / TOWERS.comes)), z, facing);
        if (t < CUTS) {
          play('cleave_windup', 0, 2);
          motion.seek(windup * smooth(t, DRAWS, CUTS));
        } else {
          play('cleave', 0.05, 1);
          motion.seek(Math.min(cleave * 0.98, t - CUTS));
        }
        motion.update(simDt);
        const blow = t < CUTS ? smooth(t, DRAWS, CUTS) * 0.6 : 1 - smooth(t, GUARD.warden.strikes, FADES);
        spirit.burn(1 - smooth(t, FADES, GUARD.warden.lasts), blow, simDt);
        return;
      }
      serves = false;
      if (parting < 0) {
        spirit.leave();
        return;
      }
      parting += simDt;
      floor += (simDt * FLOATS) / PARTS.gone;
      model.position.y = floor;
      play('idle', 0);
      motion.seek(parting % idle);
      motion.update(simDt);
      spirit.burn(presence(parting), 0.25 * (1 - smooth(parting, PARTS.comes, PARTS.goes)), simDt);
      if (parting >= PARTS.gone) parting = -1;
    },
    clear() {
      parting = -1;
      serves = false;
      spirit.leave();
    },
    dispose: () => spirit.dispose(),
  };
}

// --- His reflection --------------------------------------------------------------

/** Still a shape cut out of the night, but what burns along its edges is his now. */
const TAMED: GhostStyle = { count: 26, color: SOUL_COLOR, hot: new Color(1, 1, 1), ink: 0.5 };
/** Copies on the way from one to the next, and how long each of them hangs there. */
const RUSH = { copies: 4, life: 0.32 };
/** Metres apart, or two of them would be one. */
const LEAST = 0.9;

function createDouble(ctx: RenderContext, shape: Shape, figure: Figure): Soul {
  const { assets, scene } = ctx;
  const body = new Body(ctx, shape);
  const motion = new RoninMotion(body, assets.clips(figure));
  const ghosts = new Afterimages(body, shape, assets.parts(figure, HAT), TAMED);
  const act: Act = { clip: 'title', legs: null, progress: 0, duration: 1, steady: false, again: true, vx: 0, vz: 0, gait: 'prowl', gaze: 0 };
  const poseOf = (clip: Clip, progress: number): Pose => {
    Object.assign(act, { clip, progress });
    motion.settle();
    motion.update(1, act, 0, 0);
    return ghosts.capture();
  };
  const waiting = poseOf('iai_windup', 1);
  const drawing = poseOf('iai', 0.08);
  const gone = poseOf('iai', 0.2);
  const home = poseOf('issen', 0.72);
  const standing = poseOf('idle', 0);
  const nowhere = new Vector3();
  /** It has come to its last stand. */
  let stands = false;
  scene.add(ghosts.group);

  return {
    part({ x, z, facing }) {
      ghosts.cast(standing, x, z, facing, PARTS.gone - PARTS.waits, PARTS.waits, true);
    },
    onEvent(event) {
      if (event.type === 'guardRise' && event.kind === 'rival') {
        stands = false;
        ghosts.cast(waiting, event.x, event.z, event.facing, GUARD.rival.starts + 0.05, 0, true);
      }
      if (event.type !== 'guardPass') return;
      const { fromX, fromZ, x, z, facing } = event;
      const copies = Math.min(RUSH.copies, Math.floor(Math.hypot(x - fromX, z - fromZ) / LEAST));
      for (let i = 1; i <= copies; i++) {
        const share = i / copies;
        ghosts.cast(share < 0.6 ? drawing : gone, lerp(fromX, x, share), lerp(fromZ, z, share), facing, RUSH.life * (0.7 + 0.5 * share), share * 0.05);
      }
    },
    update({ simDt }, guardian) {
      ghosts.update(simDt, false, nowhere);
      if (!guardian || stands || guardian.way.length === 0) return;
      const { starts, every, lands, lasts } = GUARD.rival;
      if (guardian.time < starts + guardian.way.length * every && !guardian.done) return;
      stands = true;
      ghosts.cast(home, guardian.x, guardian.z, guardian.facing, lands + lasts - every, 0, true);
    },
    clear: () => ghosts.clear(),
    dispose() {
      ghosts.dispose();
      body.dispose();
    },
  };
}

// --- The dragon ------------------------------------------------------------------

const { points: POINTS, step: STEP } = DRAGON.spine;
/** Seconds that its body needs to follow the head into the water, and how fast that goes on. */
const FOLLOWS = 1.5;
const DIVES = -6;
/** Out of its body it winds itself upwards: radians and metres a second, and how wide. */
const WINDS = { turn: 3.6, climbs: 3.4, wide: 1.7 };

function createSerpentSoul(ctx: RenderContext, shape: Shape): Soul {
  const spirit = new Spirit(ctx, shape, 6);
  const serpent = new Serpent((name) => spirit.part(name));
  const { at, wake } = serpent;
  const nose = new Vector3();
  const before = new Vector3();
  /** Where it winds itself upwards. */
  const pole = new Vector3();
  let parting = -1;
  /** 1 to wind itself up to its left, -1 to its right. */
  let turns = 1;
  /** Seconds since the head has gone, or -1. */
  let left = -1;
  let here = false;
  /** Seconds it has been about. */
  let age = 0;
  let facing = 0;
  let pitch = 0;
  let snap = 0;
  spirit.rehearse();

  const show = (dt: number, life: number, heat: number) => {
    age += dt;
    const dy = nose.y - before.y;
    const way = Math.hypot(nose.x - before.x, nose.z - before.z);
    if (dt > 0) pitch = MathUtils.damp(pitch, Math.atan2(dy, Math.max(0.01, way)), 14, dt);
    before.copy(nose);
    snap = Math.max(0, snap - dt * 3.4);
    wake.follow(nose);
    for (let i = 1; i < POINTS; i++) slither(at, i, i * STEP, age, 1);
    serpent.bend(facing);
    serpent.pose({ pitch, jaws: 0.28 + 0.7 * snap }, facing, 0, heat, age);
    spirit.burn(life, heat, dt);
  };
  const begin = (x: number, y: number, z: number, heading: number) => {
    nose.set(x, y, z);
    before.copy(nose);
    facing = heading;
    pitch = 0;
    snap = 0;
    here = true;
    wake.begin(x, y, z, heading);
    spirit.appear();
  };

  return {
    part({ x, z, facing: heading }, ronin) {
      parting = 0;
      left = -1;
      // It turns away from him, or it would hide him from the camera.
      const aside = Math.cos(heading) * (ronin.x - x) - Math.sin(heading) * (ronin.z - z);
      turns = aside > 0 ? -1 : 1;
      pole.set(x + turns * Math.cos(heading) * WINDS.wide, 0, z - turns * Math.sin(heading) * WINDS.wide);
      begin(x, -0.6, z, heading);
    },
    onEvent(event) {
      if (event.type === 'guardStrike' && event.kind === 'dragon') snap = 1;
    },
    update({ alpha, simDt }, guardian) {
      if (guardian) {
        if (!here || parting >= 0 || left >= 0) begin(guardian.px, guardian.py, guardian.pz, guardian.facing);
        parting = left = -1;
        facing = guardian.facing;
        nose.set(lerp(guardian.px, guardian.x, alpha), lerp(guardian.py, guardian.y, alpha), lerp(guardian.pz, guardian.z, alpha));
        show(simDt, 1, 0.35 + 0.65 * snap);
        return;
      }
      if (!here) {
        spirit.leave();
        return;
      }
      if (parting >= 0) {
        parting += simDt;
        const angle = facing + turns * WINDS.turn * simDt;
        nose.set(pole.x - turns * Math.cos(angle) * WINDS.wide, nose.y + WINDS.climbs * simDt, pole.z + turns * Math.sin(angle) * WINDS.wide);
        facing = angle;
        show(simDt, presence(parting), 0.3);
        if (parting >= PARTS.gone) this.clear();
        return;
      }
      left = left < 0 ? 0 : left + simDt;
      const { speed } = GUARD.dragon;
      nose.x += Math.sin(facing) * speed * 0.5 * simDt;
      nose.z += Math.cos(facing) * speed * 0.5 * simDt;
      nose.y += DIVES * simDt;
      show(simDt, 1 - smooth(left, 0.35, FOLLOWS), 0.3);
      if (left >= FOLLOWS) this.clear();
    },
    clear() {
      parting = left = -1;
      here = false;
      spirit.leave();
    },
    dispose: () => spirit.dispose(),
  };
}

// --- The giant -------------------------------------------------------------------

const { giant: CLASP } = GUARD;
/** Metres under the water from which he comes, seconds that takes, and those of the call at which he begins to fade. */
const LOOMS = { deep: -5, comes: 0.4, fades: 1.05 };
/** Seconds in which his hands go out to either side, and what is left of his size as his soul leaves his body. */
const REACHES = 0.5;
const LEAVES = 0.72;
const TOPS = 7.4;

function createColossalSoul(ctx: RenderContext, shape: Shape): Soul {
  const spirit = new Spirit(ctx, shape, TOPS);
  const { model } = spirit;
  const colossus = new Colossus((name) => spirit.part(name));
  const postures = new Postures(colossus);
  const aim: Aim = { side: LEFT, at: new Vector3(0, 0, 8), along: Math.PI / 2, bearing: 0, sight: new Vector3(0, 0, 9), time: 0 };
  const calm = newPose();
  const claps = newPose();
  const shown = newPose();
  let parting = -1;
  let serves = false;
  spirit.rehearse();

  const place = (x: number, y: number, z: number, facing: number) => {
    model.position.set(x, y, z);
    model.rotation.y = facing;
  };
  const put = (reached: number, left: number, since: number, dt: number) => {
    aim.time += dt;
    postures.idle(calm, aim);
    postures.clap(claps, aim, left, since);
    colossus.put(mixPose(calm, claps, reached, shown), { time: aim.time, dt, breath: Math.sin(aim.time * 1.3), rattle: 0, beat: 1, split: 0 });
  };

  return {
    part({ x, z, facing }) {
      parting = 0;
      // His body lies on the rim of the stone, and he stood behind it.
      const back = 5.3 * LEAVES;
      place(x - Math.sin(facing) * back, 0, z - Math.cos(facing) * back, facing);
      aim.sight.set(0, 0, 9);
      spirit.appear(LEAVES);
    },
    update({ alpha, simDt }, guardian) {
      if (guardian) {
        const t = drawnAge(guardian.time, alpha);
        if (!serves) {
          serves = true;
          parting = -1;
          spirit.appear(CLASP.size);
        }
        const { facing, way, x, z } = guardian;
        place(x, LOOMS.deep * (1 - easeOut(t / LOOMS.comes)), z, facing);
        const [spot] = way;
        if (spot) {
          // As he sees it from where he stands, and at his size.
          const dx = (spot.x - x) / CLASP.size;
          const dz = (spot.z - z) / CLASP.size;
          aim.at.set(dx * Math.cos(facing) - dz * Math.sin(facing), 0, dx * Math.sin(facing) + dz * Math.cos(facing));
          aim.sight.copy(aim.at);
          aim.along = Math.atan2(aim.at.x, Math.max(0.5, aim.at.z)) + Math.PI / 2;
        }
        const { lasts, strikes } = CLASP;
        put(smooth(t, 0, REACHES), Math.max(1e-3, strikes - t), Math.max(0, t - strikes), simDt);
        const blow = t < strikes ? 0.5 * smooth(t, 0.1, strikes) : 1 - smooth(t, strikes, LOOMS.fades);
        spirit.burn(smooth(t, 0, 0.2) * (1 - smooth(t, LOOMS.fades, lasts)), blow, simDt);
        return;
      }
      serves = false;
      if (parting < 0) {
        spirit.leave();
        return;
      }
      parting += simDt;
      model.position.y += (simDt * FLOATS) / PARTS.gone;
      put(0, 1, 0, simDt);
      spirit.burn(presence(parting), 0.25 * (1 - smooth(parting, PARTS.comes, PARTS.goes)), simDt);
      if (parting >= PARTS.gone) parting = -1;
    },
    clear() {
      parting = -1;
      serves = false;
      spirit.leave();
    },
    dispose: () => spirit.dispose(),
  };
}

// --- The fox ---------------------------------------------------------------------

const { fox: FIRES } = GUARD;
/** She is larger than she was. Seconds in which she comes out of the water, and at which she begins to fade. */
const SITS = { size: 1.5, deep: -2.2, comes: 0.34, fades: 1.25 };
const STATELY = 4.6;
/** Her tails go up like a peacock's, and one after the other is thrown forward with its fire. */
const SPREAD: Fan = { spread: 1.5, wrap: 0, lift: 1.25, curl: 0.06, droop: 0.4, sway: 0.08, beat: 2.4 };
const THROWN = -9;

function createVixenSoul(ctx: RenderContext, shape: Shape): Soul {
  const { assets } = ctx;
  const spirit = new Spirit(ctx, shape, STATELY);
  const { model } = spirit;
  const tails = new Tails(model);
  const motion = new Motion(model, [withoutRestTracks(assets.clips('fox').filter(({ name }) => name === 'sit'), model)]);
  const sits = motion.duration('sit');
  let parting = -1;
  let serves = false;
  let thrown = 0;
  let age = 0;
  spirit.rehearse();
  motion.play('sit', 0);

  const show = (dt: number, life: number, heat: number, grown: number) => {
    age += dt;
    motion.seek(age % sits);
    motion.update(dt);
    tails.update(dt, age, SPREAD, model.rotation.y, FOX.tails, grown, -model.position.y / model.scale.y, []);
    model.updateMatrixWorld();
    ctx.fox.soul.forEach((fire, i) => {
      fire.at.copy(tails.tips[i]);
      // Those that have been thrown are out.
      (fire as TailFire).size = serves && i < thrown ? 0 : life * tails.sizes[i];
    });
    spirit.burn(life, heat, dt);
  };
  const rise = (x: number, z: number, facing: number, size: number) => {
    model.position.set(x, 0, z);
    model.rotation.y = facing;
    spirit.appear(size);
    tails.settle(SPREAD, facing, FOX.tails);
    thrown = 0;
  };
  const leave = () => {
    for (const fire of ctx.fox.soul) (fire as TailFire).size = 0;
    spirit.leave();
  };

  return {
    part({ x, z, facing }) {
      parting = 0;
      rise(x, z, facing, 1);
    },
    update({ alpha, simDt }, guardian) {
      if (guardian) {
        const t = drawnAge(guardian.time, alpha);
        if (!serves) {
          serves = true;
          parting = -1;
          rise(guardian.x, guardian.z, guardian.facing, SITS.size);
        }
        model.position.y = lerp(SITS.deep, 0, easeOut(t / SITS.comes));
        for (; thrown < guardian.way.length; thrown++) tails.flick(thrown, THROWN);
        const lit = smooth(t, 0.1, FIRES.starts) * (1 - smooth(t, FIRES.starts + FIRES.fires * FIRES.every, SITS.fades));
        show(simDt, smooth(t, 0, 0.2) * (1 - smooth(t, SITS.fades, FIRES.lasts)), 0.7 * lit, smooth(t, 0.05, FIRES.starts));
        return;
      }
      serves = false;
      if (parting < 0) {
        leave();
        return;
      }
      parting += simDt;
      model.position.y += (simDt * FLOATS) / PARTS.gone;
      show(simDt, presence(parting), 0.25 * (1 - smooth(parting, PARTS.comes, PARTS.goes)), 1);
      if (parting >= PARTS.gone) parting = -1;
    },
    clear() {
      parting = -1;
      serves = false;
      leave();
    },
    dispose: () => spirit.dispose(),
  };
}

/** Those of them whose shapes are given, which belong to those who wear them while they are his enemies. Whoever begins without the
 * swordsman may never meet his reflection, nor its soul. `figure`: what the reflection is drawn with. */
export function createGuardians(ctx: RenderContext, shapes: Readonly<Partial<Record<LordKind, Shape>>>, figure: Figure = STAND_IN): SceneSystem {
  const makers: Record<LordKind, (ctx: RenderContext, shape: Shape) => Soul> = {
    warden: createSwordsman,
    rival: (its, shape) => createDouble(its, shape, figure),
    dragon: createSerpentSoul,
    giant: createColossalSoul,
    fox: createVixenSoul,
  };
  const all = (Object.entries(shapes) as [LordKind, Shape][]).map(([kind, shape]) => [kind, makers[kind](ctx, shape)] as const);
  return {
    name: 'guardians',
    onEvent(event, { player }) {
      if (event.type === 'runStart') for (const [, soul] of all) soul.clear();
      else if (event.type === 'guardTaken') all.find(([kind]) => kind === event.kind)?.[1].part(event, player);
      for (const [, soul] of all) soul.onEvent?.(event);
    },
    update(frame, { guard: { guardian } }) {
      for (const [kind, soul] of all) soul.update(frame, guardian?.kind === kind ? guardian : null);
    },
    dispose() {
      for (const [, soul] of all) soul.dispose();
    },
  };
}
