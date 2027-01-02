/**
 * Cửu Vĩ Hồ. Her body moves by its clips, and her nine tails by themselves, see tails.ts. In the maze there are up to five of her: the
 * same shape, the same light and the same fires, but only she herself stands in the way of the moon, and only she is in the mirror.
 */
import { Color, MathUtils, Quaternion, Vector3, type AnimationClip, type Object3D } from 'three';
import { flags } from '../../flags';
import { FOX } from '../../game/config';
import { leapAt } from '../../game/maze';
import type { DenState, EnemyState, SimState, TelegraphState } from '../../game/types';
import { LAYER_REFLECT, type FrameInfo, type RenderContext, type SceneSystem, type TailFire } from '../contracts';
import { HOSTILE_COLOR, REST_COLOR, SOUL_COLOR } from '../palette';
import { Body, type Shape } from './body';
import { withoutRestTracks } from './clips';
import { drawnAge } from './clock';
import { EDGE, FLASH_RIM, gutter } from './enemyView';
import { Flinch } from './flinch';
import { Likeness } from './likeness';
import { Motion } from './motion';
import { Tails, type Blow, type Fan } from './tails';
import { dampAngle, turnBetween } from './turns';
import type { Rims } from './weld';

export const FOX_RIMS: Rims = { default: 0.55, M_Glow: 0 };
/** Her coat drinks the light of the moon: nothing else on the pond is as white. */
const MOONLIT = new Color(1.55, 1.62, 1.78);
const { maze: MAZE, tails: TAILS } = FOX;
/** The most of them that sit round the dais at once. */
const DENS = Math.max(...MAZE.counts);
const TURN = 16;
/** While she trots round him she looks where she goes, and only her neck and head turn to him: radians at most, and the share of the neck. */
const LOOKS = { most: 1.75, neck: 0.55, rate: 9 };
/** Metres that one round of her trot covers. */
const STRIDE = 1.56;
const FLASH = 0.16;
const BURNS_FROM = 0.5;
/** Heat on the silhouette at rest, in the second phase, and at the end of a windup. */
const HEAT = { calm: 0.1, awake: 0.42, alarm: 0.7 };
/** How high they leap at him out of the maze. */
const LEAPS = 1.25;
/** Seconds of the clip `stagger` between which she breathes while she is down, and seconds that a breath takes. */
const DOWN = { from: 0.36, to: 0.68, breath: 1.3, deep: 2.6, rises: 0.34 };
/** Seconds of the clip `death` at which one who is down already goes on. */
const SINKS = 0.62;

const smooth = MathUtils.smoothstep;
const lerp = MathUtils.lerp;

type ClipName = 'spawn' | 'idle' | 'move' | 'sit' | 'pounce_windup' | 'pounce' | 'recover' | 'lash_windup' | 'lash' | 'fires_windup' | 'fires' | 'veil_windup' | 'flit' | 'roar' | 'hurt' | 'stagger' | 'death';
/** What a shadow has to know. */
const SHADOWY: readonly string[] = ['sit', 'pounce_windup', 'pounce'] satisfies ClipName[];

const FANS = {
  stands: { spread: 0.95, wrap: 0.1, lift: 0.62, curl: 0.17, droop: 0.3, sway: 0.17, beat: 1.5 },
  trots: { spread: 0.5, wrap: -0.1, lift: 0.34, curl: 0.05, droop: 0.14, sway: 0.2, beat: 6.3 },
  crouches: { spread: 1.35, wrap: 0.25, lift: 0.95, curl: 0.2, droop: 0.3, sway: 0.07, beat: 13 },
  flies: { spread: 0.2, wrap: 0, lift: 0.06, curl: -0.02, droop: 0.02, sway: 0.1, beat: 14 },
  rears: { spread: 1.3, wrap: 0.05, lift: 1.22, curl: 0.16, droop: 0.25, sway: 0.05, beat: 15 },
  calls: { spread: 1.45, wrap: 0.1, lift: 1.12, curl: 0.09, droop: 0.42, sway: 0.09, beat: 9 },
  sits: { spread: 1.4, wrap: 0.08, lift: 1.2, curl: 0.05, droop: 0.5, sway: 0.07, beat: 1.3 },
  folds: { spread: 0.9, wrap: 1.9, lift: 0.3, curl: 0.05, droop: 0.2, sway: 0.08, beat: 5 },
  pants: { spread: 0.85, wrap: 0.35, lift: -0.02, curl: -0.03, droop: 0.12, sway: 0.09, beat: 4 },
  lies: { spread: 1.1, wrap: 0.4, lift: -0.2, curl: -0.04, droop: 0.05, sway: 0.03, beat: 1.8 },
  /** In a leap they stream out behind her: down while she climbs, and up over her once she dives, see `stream`. */
  streams: { spread: 0.14, wrap: 0, lift: 0, curl: 0, droop: 0, sway: 0.05, beat: 14 },
  slams: { spread: 1.25, wrap: 0, lift: -0.3, curl: -0.1, droop: 0, sway: 0.02, beat: 14 },
  rages: { spread: 1.55, wrap: 0, lift: 1.2, curl: 0.1, droop: 0.45, sway: 0.13, beat: 23 },
} satisfies Record<string, Fan>;

/** How steeply she climbs and dives, when they open over her, and in which share of the rest after it they come down behind her. */
const LEAP = { steep: 0.85, opens: 0.72, slams: 0.3 };
/** How fast her tails take another pose, and how fast while she leaps. */
const EAGER = { usual: 13, leap: 36 };

/** The clip that goes with what the rules say, where it is, and how her tails are held. */
interface Act {
  clip: ClipName;
  at: number;
  /** Seconds of it that pass in one, or 0 if it goes round. */
  pace: number;
  fan: Fan;
  /** Seconds in which it takes over from what came before. */
  fade: number;
}

const about = new Quaternion();
const above = new Quaternion();
const UP = new Vector3(0, 1, 0);

/** One of them: she herself, or a shadow of hers. */
class Vixen {
  readonly tails: Tails;
  readonly at = new Vector3();
  facing = 0;
  /** What the rules know her or her shadow by, or 0 while there is nobody. */
  id = 0;
  alarm = 0;
  heat = 0;
  private readonly motion: Motion;
  private readonly neck: Object3D;
  private readonly head: Object3D;
  private readonly fan: Fan = { ...FANS.stands };
  private clip: ClipName | '' = '';
  private looks = 0;

  constructor(
    readonly body: Body,
    clips: readonly AnimationClip[],
  ) {
    this.tails = new Tails(body.model);
    this.motion = new Motion(body.model, [clips]);
    this.neck = body.part('neck');
    this.head = body.part('head');
    // Her tails reach far beyond the ball that is drawn round her.
    body.mesh.frustumCulled = false;
  }

  duration(clip: ClipName): number {
    return this.motion.duration(clip);
  }

  enter(id: number, x: number, z: number, facing: number, fan: Fan, left: number): void {
    this.id = id;
    this.at.set(x, 0, z);
    this.facing = facing;
    this.clip = '';
    this.looks = this.alarm = this.heat = 0;
    Object.assign(this.fan, fan);
    this.body.model.scale.setScalar(1);
    this.tails.settle(fan, facing, left);
  }

  /** `looks` is how far she should turn her head, and the rest is as for her tails. */
  pose(act: Readonly<Act>, dt: number, time: number, looks: number, left: number, grown: number, blows: readonly Blow[]): void {
    const { body, fan, head, motion, neck } = this;
    if (act.clip !== this.clip) {
      motion.play(act.clip, this.clip === '' ? 0 : act.fade, 0, act.pace);
      this.clip = act.clip;
    }
    motion.seek(act.at);
    motion.update(dt);
    const k = 1 - Math.exp(-(act.fan === FANS.streams || act.fan === FANS.slams ? EAGER.leap : EAGER.usual) * dt);
    for (const key of Object.keys(fan) as (keyof Fan)[]) fan[key] += (act.fan[key] - fan[key]) * k;
    // Time runs on through a change of beat, so that nothing jumps.
    fan.beat = act.fan.beat;
    const { model } = body;
    model.position.copy(this.at);
    model.rotation.y = this.facing;
    this.looks += (looks - this.looks) * (1 - Math.exp(-LOOKS.rate * dt));
    this.turn(neck, this.looks * LOOKS.neck);
    this.turn(head, this.looks * (1 - LOOKS.neck));
    this.tails.update(dt, time, fan, this.facing, left, grown, -this.at.y, blows);
    model.updateMatrixWorld();
  }

  /** Turns a bone about the vertical, whatever it hangs from. */
  private turn(bone: Object3D, angle: number): void {
    if (Math.abs(angle) < 1e-3) return;
    bone.parent!.updateWorldMatrix(true, false);
    bone.parent!.getWorldQuaternion(above);
    about.setFromAxisAngle(UP, angle).multiply(above);
    bone.quaternion.premultiply(above.invert().multiply(about));
  }

  /** Lights her. `gone` is how much of her is not there, and `struck` how hard she has just been hit. */
  light(color: Color, strength: number, glow: number, gone: number, struck: number): void {
    const { aura, dissolve, edge, flash } = this.body.fx;
    aura.value.copy(color).multiplyScalar(strength).addScalar(FLASH_RIM * struck);
    edge.value.copy(color).multiplyScalar(EDGE);
    dissolve.value = gone;
    flash.value = FLASH * struck;
    this.body.setGlow(color, glow);
  }

  /** Her fires, as those who draw them want them. */
  lend(fires: readonly TailFire[], from: number, share: number): void {
    const { sizes, tips } = this.tails;
    tips.forEach((tip, i) => {
      const fire = fires[from + i];
      fire.at.copy(tip);
      fire.size = sizes[i] * share;
    });
  }
}

const act: Act = { clip: 'idle', at: 0, pace: 0, fan: FANS.stands, fade: 0.18 };

function show(clip: ClipName, at: number, fan: Fan, pace = 1, fade = 0.09): void {
  Object.assign(act, { clip, at, fan, pace, fade });
}

/** Her tails at the share `t` of a leap: where she has just been. */
function stream(t: number): Fan {
  const { streams } = FANS;
  if (!flags.savage) return t < 0.78 ? FANS.flies : FANS.pants;
  const opens = smooth(t, LEAP.opens, 1);
  streams.lift = LEAP.steep * (2 * t - 1) + 0.35 * opens;
  streams.spread = lerp(0.14, 1.1, opens);
  return streams;
}

/** Down on her belly, and up again in time unless she is to stay there. */
function lieDown(age: number, lasts: number): void {
  const { breath, deep, from, rises, to } = DOWN;
  const slow = lasts > 3 ? deep : breath;
  const left = lasts - age;
  if (age < from) show('stagger', age, FANS.lies);
  else if (left < rises) show('stagger', lerp(to, 1, 1 - left / rises), FANS.pants);
  else show('stagger', lerp(from, to, 0.5 - 0.5 * Math.cos(((age - from) / slow) * Math.PI * 2 * 0.5)), FANS.lies);
}

export function createFox(ctx: RenderContext, shape: Shape): SceneSystem {
  const { assets, env, scene } = ctx;
  const source = assets.clips('fox');
  const build = (some: (clip: AnimationClip) => boolean) => {
    const body = new Body(ctx, shape);
    body.mesh.material.color.copy(MOONLIT);
    return new Vixen(body, withoutRestTracks(source.filter(some), body.model));
  };
  const fox = build(() => true);
  const shades = Array.from({ length: DENS - 1 }, () => build(({ name }) => SHADOWY.includes(name)));
  const likeness = new Likeness(ctx, shape, fox.body);
  for (const { body } of shades) {
    // They weigh nothing and stand in nobody's light.
    body.mesh.castShadow = false;
    body.mesh.layers.disable(LAYER_REFLECT);
  }
  const all = [fox, ...shades];
  const flinch = new Flinch();
  const lamp = new Color();
  const { own, shades: lent } = ctx.fox;
  /** Strips that wait for one of her tails, and when each comes down, counted from the start of the windup. */
  const strokes: { aside: number; due: number }[] = [];
  const blows: Blow[] = [];
  let windup = 0;
  let sent = 0;
  let run = 0;
  let knelt = false;
  let rehearsed = false;

  // Drawn once at a size nobody can see, so none of them arrives with a hitch.
  for (const { body } of all) {
    body.model.scale.setScalar(1e-4);
    scene.add(body.model);
  }
  likeness.show(1e-3);

  const leave = (vixen: Vixen) => {
    vixen.id = 0;
    vixen.body.model.removeFromParent();
  };
  const dim = (fires: readonly TailFire[], from = 0) => {
    for (let i = from; i < fires.length; i++) (fires[i] as TailFire).size = 0;
  };

  // --- In the maze ---

  /** How somebody sits in it, crouches when it is their turn, and leaps. Returns how much of them is not there. */
  const lurk = (vixen: Vixen, den: Readonly<DenState>, warning: Readonly<TelegraphState> | undefined, time: number, alpha: number): number => {
    const leaping = den.leaps >= 0 ? drawnAge(den.leaps, alpha) : -1;
    vixen.facing = den.facing;
    if (leaping >= 0) {
      const { x, z } = leapAt(den, leaping);
      const t = Math.min(1, leaping / MAZE.leap);
      vixen.at.set(x, 4 * LEAPS * t * (1 - t), z);
      show('pounce', t * vixen.duration('pounce'), stream(t), vixen.duration('pounce') / MAZE.leap);
    } else {
      vixen.at.set(den.x, 0, den.z);
      if (warning) {
        const t = drawnAge(warning.time, alpha) / warning.duration;
        show('pounce_windup', Math.min(1, t) * vixen.duration('pounce_windup'), FANS.crouches, vixen.duration('pounce_windup') / warning.duration, 0.16);
      } else show('sit', (time + den.id * 0.37) % vixen.duration('sit'), FANS.sits, 0, 0.2);
    }
    return 0;
  };
  const warningOf = ({ telegraphs }: Readonly<SimState>, den: Readonly<DenState>) => telegraphs.find(({ ownerId }) => ownerId === den.id);
  /** Out of the mist when they come, and into fire or into mist when they go. */
  const missing = (den: Readonly<DenState>, since: number, alpha: number) =>
    den.gone >= 0 ? smooth(drawnAge(den.gone, alpha), 0, den.by === 'steel' ? 0.32 : MAZE.fades) : 1 - smooth(since, 0.1, MAZE.settles);

  const haunt = (sim: Readonly<SimState>, left: number, { foeAlpha: alpha, foeDt: dt, time }: FrameInfo) => {
    const maze = sim.fox?.maze;
    const since = maze ? drawnAge(maze.time, alpha) : 0;
    let used = 0;
    for (const den of maze?.dens ?? []) {
      if (den.real) continue;
      const shade = shades[used];
      const from = used * TAILS;
      used++;
      if (shade.id !== den.id) {
        shade.enter(den.id, den.x, den.z, den.facing, FANS.sits, left);
        shade.heat = fox.heat;
        scene.add(shade.body.model);
      }
      const warning = warningOf(sim, den);
      lurk(shade, den, warning, time, alpha);
      const gone = missing(den, since, alpha);
      shade.pose(act, dt, time, 0, left, 1, []);
      glow(shade, HOSTILE_COLOR, warning && den.leaps < 0 ? (warning.time / warning.duration) ** 2 : den.leaps >= 0 ? 1 : 0, sim, time, dt, gone, 0, 1);
      shade.lend(lent, from, 1 - smooth(gone, 0.3, 0.7));
    }
    dim(lent, used * TAILS);
    for (let i = used; i < shades.length; i++) if (shades[i].id !== 0) leave(shades[i]);
  };

  // --- Her light ---

  const glow = (vixen: Vixen, color: Color, wanted: number, sim: Readonly<SimState>, time: number, dt: number, gone: number, struck: number, share: number) => {
    const awake = sim.boss?.phase === 2;
    vixen.alarm += (wanted - vixen.alarm) * (1 - Math.exp((wanted > vixen.alarm ? -22 : -6) * dt));
    vixen.heat += ((awake ? HEAT.awake : HEAT.calm) - vixen.heat) * (1 - Math.exp(-3 * dt));
    const strength = (vixen.heat * (0.85 + 0.25 * Math.sin(time * (awake ? 4.6 : 2.2))) + HEAT.alarm * vixen.alarm) * share;
    vixen.light(color, strength, (1.9 + 1.1 * vixen.heat + 2.6 * vixen.alarm) * (0.35 + 0.65 * share), gone, struck);
  };

  // --- Herself ---

  const direct = (enemy: Readonly<EnemyState>, t: number, age: number, time: number, moved: number) => {
    const { anim, animDuration, attack, kneels } = enemy;
    const play = (clip: ClipName, fan: Fan, fade?: number) => show(clip, t * fox.duration(clip), fan, fox.duration(clip) / Math.max(1e-3, animDuration), fade);
    switch (anim) {
      case 'spawn':
        return play('spawn', t < 0.6 ? FANS.sits : FANS.stands);
      case 'windup':
        if (attack === 'lash') return play('lash_windup', FANS.rears);
        if (attack === 'fires') return play('fires_windup', FANS.calls);
        if (attack === 'veil') return play('veil_windup', FANS.folds);
        return play('pounce_windup', FANS.crouches);
      case 'attack':
        if (attack === 'lash') return play('lash', FANS.rears, 0.05);
        if (attack === 'fires') return play('fires', FANS.calls);
        if (attack === 'flit') return play('flit', FANS.flies, 0.04);
        if (attack === 'roar') return play('roar', FANS.rages);
        return play('pounce', stream(t), 0.04);
      case 'recover':
        return play('recover', flags.savage && attack === 'pounce' && t < LEAP.slams ? FANS.slams : FANS.pants);
      case 'hurt':
        return play('hurt', FANS.crouches, 0.04);
      case 'stagger':
        return lieDown(age, kneels > 0 ? Infinity : animDuration);
      case 'death':
        return show('death', knelt ? lerp(SINKS, fox.duration('death'), t) : age, FANS.lies);
      default:
    }
    if (anim !== 'move') return show('idle', time % fox.duration('idle'), FANS.stands, 0, 0.2);
    run = (run + moved / STRIDE) % 1;
    show('move', run * fox.duration('move'), FANS.trots, 0, 0.16);
  };

  /** Notes the strips as soon as they are painted, and says how long each of them has left. */
  const count = (enemy: Readonly<EnemyState>, sim: Readonly<SimState>, age: number) => {
    const { anim, animDuration, attack, facing, id } = enemy;
    blows.length = 0;
    if (attack !== 'lash' || (anim !== 'windup' && anim !== 'attack' && anim !== 'recover')) {
      strokes.length = 0;
      return;
    }
    if (anim === 'windup') {
      windup = animDuration;
      if (strokes.length === 0) for (const strip of sim.telegraphs) if (strip.ownerId === id) strokes.push({ aside: turnBetween(facing, strip.facing), due: strip.duration });
    }
    const since = anim === 'windup' ? age : anim === 'attack' ? windup + age : Infinity;
    if (since === Infinity) return;
    for (const { aside, due } of strokes) blows.push({ aside, left: due - since });
  };

  return {
    name: 'fox',
    onEvent(event, sim) {
      // One of her tails throws it.
      if (event.type === 'shoot' && event.kind === 'foxfire' && fox.id !== 0) fox.tails.flick(fox.tails.standing(sent++, sim.fox?.tails ?? TAILS), -7);
    },
    update(frame, sim) {
      const { foeAlpha: alpha, foeDt: dt, time } = frame;
      const enemy = sim.fox && sim.enemies.find(({ kind }) => kind === 'fox');
      if (!enemy || !sim.fox) {
        // The first frame shows them behind the loading screen.
        if (rehearsed && fox.body.model.parent) for (const vixen of all) leave(vixen);
        rehearsed = true;
        ctx.fox.present = false;
        dim(own);
        dim(lent);
        return;
      }
      const { maze, still, tails: left } = sim.fox;
      if (enemy.id !== fox.id) {
        fox.enter(enemy.id, enemy.x, enemy.z, enemy.facing, FANS.sits, left);
        flinch.reset();
        strokes.length = 0;
        knelt = false;
        for (const shade of shades) leave(shade);
        scene.add(fox.body.model);
      }
      const age = drawnAge(enemy.animTime, alpha);
      const t = enemy.animDuration > 0 ? Math.min(1, age / enemy.animDuration) : 0;
      const { anim, attack } = enemy;
      knelt ||= enemy.kneels > 0;
      const x = lerp(enemy.px, enemy.x, alpha);
      const z = lerp(enemy.pz, enemy.z, alpha);
      const moved = Math.hypot(x - fox.at.x, z - fox.at.z);
      const den = maze?.dens.find(({ real }) => real);
      let gone = 0;
      let looks = 0;
      if (den && den.gone < 0) {
        gone = lurk(fox, den, warningOf(sim, den), time, alpha) + missing(den, drawnAge(maze!.time, alpha), alpha);
        blows.length = 0;
      } else {
        const toHim = Math.atan2(sim.player.x - x, sim.player.z - z);
        const vx = enemy.x - enemy.px;
        const vz = enemy.z - enemy.pz;
        // Round him she goes head first, and looks at him over her shoulder.
        const trots = anim === 'move' && Math.hypot(vx, vz) > 0.012;
        fox.at.set(x, lerp(enemy.py, enemy.y, alpha), z);
        fox.facing = anim === 'death' || anim === 'stagger' ? fox.facing : dampAngle(fox.facing, trots ? Math.atan2(vx, vz) : enemy.facing, trots ? TURN * 0.5 : TURN, dt);
        if (anim === 'move' || anim === 'idle') looks = MathUtils.clamp(turnBetween(fox.facing, toHim), -LOOKS.most, LOOKS.most);
        direct(enemy, t, age, time, moved);
        count(enemy, sim, age);
        if (attack === 'veil' && anim === 'windup') gone = smooth(t, 0.55, 1);
        else if (anim === 'death') gone = smooth(t, BURNS_FROM, 1);
      }
      fox.pose(act, dt, time, looks, left, anim === 'spawn' ? smooth(t, 0.3, 0.92) : 1, blows);

      const warning = den && den.gone < 0 ? warningOf(sim, den) : undefined;
      const wanted = warning ? (warning.time / warning.duration) ** 2 : attack === 'maze' ? 0 : anim === 'windup' ? t * t : anim === 'attack' ? 1 - 0.5 * t : 0;
      const dying = anim === 'death';
      // Red says that a blow is coming. In the maze all of them burn alike, or the light would give her away.
      const strikes = !flags.savage || !!maze || anim === 'windup' || (anim === 'attack' && (attack === 'fires' || t < 0.15)) || sim.telegraphs.some(({ ownerId }) => ownerId === enemy.id);
      ctx.fox.angry += ((strikes ? 1 : 0) - ctx.fox.angry) * (1 - Math.exp(-(strikes ? 16 : 7) * dt));
      lamp.copy(REST_COLOR).lerp(HOSTILE_COLOR, ctx.fox.angry);
      if (dying) lamp.lerp(SOUL_COLOR, smooth(t, 0, 0.35));
      const share = enemy.kneels > 0 ? gutter(enemy.kneels, time) : anim === 'stagger' ? 0.45 + 0.15 * Math.sin(time * 31) : 1;
      glow(fox, lamp, wanted, sim, time, dt, Math.min(1, gone), flinch.update(enemy.flash, frame.simDt), share);
      fox.body.mesh.castShadow = gone < 0.55;
      fox.lend(own, 0, (1 - smooth(gone, 0.3, 0.7)) * (0.5 + 0.5 * share));
      ctx.fox.present = gone < 0.3;
      if (attack === 'fires' && anim === 'windup') env.flash(fox.at.x, 2.4, fox.at.z, HOSTILE_COLOR, 1.3 * t, 0.12, 7);

      // Where there is a mirror it is in there already.
      likeness.show(ctx.quality.reflection > 0 ? 0 : still * (1 - Math.min(1, gone)));
      haunt(sim, left, frame);
    },
    dispose() {
      likeness.dispose();
      for (const { body } of all) body.dispose();
      shape.dispose();
    },
  };
}
