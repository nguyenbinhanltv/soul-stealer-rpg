/**
 * Tâm Ma: the swordsman's own body drawn in ink, with embers where his souls would
 * be. It moves by his clips and a few of its own, leaves shapes of the night
 * where it dashes, and sends its shadows through him from all sides.
 */
import { Color, MathUtils, Vector3, type Object3D } from 'three';
import { ENEMIES, RIVAL } from '../../game/config';
import type { EnemyState, SimState } from '../../game/types';
import { flags } from '../../flags';
import { cuts } from '../bladed';
import type { FrameInfo, RenderContext, SceneSystem } from '../contracts';
import type { Figure } from '../figures';
import { HOSTILE_COLOR, SOUL_COLOR } from '../palette';
import { Severed } from '../severed';
import { Afterimages, INK_GHOSTS, type Pose } from './afterimages';
import { Body, type Shape } from './body';
import { drawnAge } from './clock';
import { EDGE, FLASH_RIM, gutter } from './enemyView';
import { Flinch } from './flinch';
import { Halves } from './halves';
import { HAT, outfitOf, scarfOf } from './outfit';
import { RoninMotion, SLASHES, type Act, type Clip } from './roninMotion';
import { dampAngle, turnBetween } from './turns';
import { inked } from './hides';

/** What is left of his colours: blue-black cloth, straw like charcoal, and steel that still catches the light. */
const INKED = new Color(0.12, 0.1, 0.14);
const SCARF_TINT = new Color(0.16, 0.07, 0.09);
const TURN = 20;
/** White-out of a fresh blow. */
const FLASH = 0.22;
/** Heat on the silhouette at rest, in the second phase, and at the end of a windup. */
const HEAT = { calm: 0.34, awake: 0.75, alarm: 0.75 };

/**
 * How far into the clip of each slash the blade is drawn all the way back, has
 * crossed the front, and hangs in the follow-through. The warning takes up the
 * first part, whatever its length, and the recovery the last.
 */
const CUTS = [
  { drawn: 0.18, across: 0.4, held: 0.66 },
  { drawn: 0.15, across: 0.4, held: 0.7 },
  { drawn: 0.22, across: 0.37, held: 0.6 },
] as const;
/** Seconds into the attack at which the blade is across, see CUT.strikeAt in the rules. */
const ACROSS = 0.06;
/** The same for the cut that goes through him: where it ends, and where it is left hanging. */
const THROUGH = { across: 0.16, held: 0.32 };
const CAST = { gathered: 0.19, thrown: 0.41, held: 0.7 };
const RECALL = { pulling: 0.19, caught: 0.68 };
/** Kneels as he does when he falls, and gets up again. */
const KNEEL = { down: 0.44, still: 0.5 };
/** Seconds it takes to fall for good; the rest of its death it burns. */
const FALL = 1.4;
/** Seconds in which it goes down once its strength is spent, those a breath takes on its knees, and those until it lies there. */
const SPENT = { down: 0.4, breath: 3, falls: 0.9 };
/** Height of the cut through it as it kneels, and seconds after which its scarf has burnt. */
const KNEELS = 0.86;
const SCARF_BURNS = 0.3;
/** Point in the death at which two halves start to burn away. */
const HALVES_BURN = 0.45;
const BURNS_FROM = 0.5;

/** Seconds into the art at which it takes shape again, where the last strip begins. */
const RETURNS = RIVAL.art.first + (RIVAL.art.shadows - 1) * RIVAL.art.every;
const FORMING = 0.32;
/** How much of it comes off as smoke while it dashes. */
const SMOKE = 0.55;

/** A shadow on its way through him: copies along the strip, and seconds from the first to the last. */
const RUSH = { copies: 6, seconds: 0.13, life: 0.34 };

const smooth = MathUtils.smoothstep;
const lerp = MathUtils.lerp;

/** The clip and the place in it that go with what the rules say. */
function direct({ anim, attack, animTime, kneels }: EnemyState, combo: 0 | 1 | 2, t: number, age: number, knelt: boolean, act: Act): void {
  const cut = CUTS[combo];
  const show = (clip: Clip, progress: number) => {
    act.clip = clip;
    act.progress = progress;
  };
  act.gait = attack === 'cut' ? 'run' : 'prowl';
  switch (anim) {
    case 'spawn':
      return show(t < 0.72 ? 'title' : 'idle', 0);
    case 'windup':
      if (attack === 'cut') return show(SLASHES[combo], cut.drawn * smooth(t, 0, 0.7));
      if (attack === 'swarm') return show('cast', CAST.gathered * smooth(t, 0, 0.8));
      if (attack === 'reap') return show('recall', RECALL.pulling * smooth(t, 0, 0.9));
      return show('iai_windup', Math.min(1, t / 0.75));
    case 'attack':
      if (attack === 'cut') return show(SLASHES[combo], age < ACROSS ? lerp(cut.drawn, cut.across, age / ACROSS) : lerp(cut.across, cut.held, smooth(age, ACROSS, 0.36)));
      if (attack === 'iai') return show('iai', age < RIVAL.iai ? (THROUGH.across * age) / RIVAL.iai : lerp(THROUGH.across, THROUGH.held, t));
      if (attack === 'swarm') return show('cast', age < 0.16 ? lerp(CAST.gathered, CAST.thrown, age / 0.16) : lerp(CAST.thrown, CAST.held, t));
      if (attack === 'reap') return show('recall', lerp(RECALL.pulling, RECALL.caught, smooth(t, 0, 0.8)));
      if (attack === 'evade') return show('dash', t);
      if (attack === 'roar') return show('awaken', t);
      return show('iai_windup', 1);
    case 'recover':
      if (attack === 'cut') return show(SLASHES[combo], lerp(cut.held, 1, t * t));
      if (attack === 'reap') return show('recall', lerp(RECALL.caught, 1, t));
      return show('iai', lerp(THROUGH.held, 1, t));
    case 'hurt':
      return show('hurt', t);
    case 'stagger':
      if (kneels > 0) return show('death', age < SPENT.down ? KNEEL.down * smooth(age, 0, SPENT.down) : lerp(KNEEL.down, KNEEL.still, 0.5 - 0.5 * Math.cos(((age - SPENT.down) / SPENT.breath) * 2 * Math.PI)));
      if (t < 0.25) return show('death', KNEEL.down * smooth(t, 0, 0.25));
      return show('death', t < 0.75 ? lerp(KNEEL.down, KNEEL.still, (t - 0.25) / 0.5) : lerp(KNEEL.still, 0.1, smooth(t, 0.75, 1)));
    case 'death':
      return show('death', knelt ? lerp(KNEEL.still, 1, Math.min(1, animTime / SPENT.falls)) : Math.min(1, animTime / FALL));
    default:
      return show('idle', 0);
  }
}

const shareOf = ({ animDuration }: EnemyState, age: number) => (animDuration > 0 ? Math.min(1, age / animDuration) : 0);

/** How much of it is not there, 0 to 1. Its blades come and go with it. */
export function missingShare(rival: EnemyState, alpha: number): number {
  const { anim, attack, animTime } = rival;
  const age = drawnAge(animTime, alpha);
  const t = shareOf(rival, age);
  if (anim === 'spawn') return 1 - smooth(t, 0.12, 0.62);
  if (anim === 'death') return smooth(t, BURNS_FROM, 1);
  if (attack === 'art' && anim === 'windup') return smooth(t, 0.55, 1);
  if (attack === 'art' && anim === 'attack') return 1 - smooth(age, RETURNS, RETURNS + FORMING);
  if (attack === 'evade' && anim === 'attack') return SMOKE * Math.sin(Math.PI * t);
  return 0;
}

export function createRival(ctx: RenderContext, shape: Shape, figure: Figure): SceneSystem {
  const { assets, scene } = ctx;
  const body = new Body(ctx, shape);
  const { model, mesh } = body;
  mesh.material.color.copy(INKED);
  if (flags.savage) inked(mesh.material);
  const halves = new Halves(ctx, shape, (material) => {
    material.color.copy(INKED);
    return flags.savage ? inked(material) : material;
  });
  const severed = new Severed();
  const motion = new RoninMotion(body, assets.clips(figure));
  const outfit = outfitOf(ctx, body, figure, SCARF_TINT);
  const { scarf, fx: scarfFx } = scarfOf(outfit) ?? {};
  /** All of it that stands in the scene by itself. */
  const figures: Object3D[] = scarf ? [model, scarf.mesh] : [model];
  const ghosts = new Afterimages(body, shape, assets.parts(figure, HAT), INK_GHOSTS);
  const flinch = new Flinch();
  const at = new Vector3();
  const act: Act = { clip: 'title', legs: null, progress: 0, duration: 1, steady: false, again: false, vx: 0, vz: 0, gait: 'prowl', gaze: 0 };
  /** Strips that already have a shadow standing at their start. */
  const cast = new Set<number>();
  let id = 0;
  let facing = 0;
  let heat = 0;
  let alarm = 0;
  let rehearsed = false;
  /** It has gone down for good, and it has fallen in two. */
  let knelt = false;
  let parted = false;

  const poseOf = (clip: Clip, progress: number): Pose => {
    Object.assign(act, { clip, progress, again: true });
    motion.settle();
    motion.update(1, act, 0, 0);
    return ghosts.capture();
  };
  const waiting = poseOf('iai_windup', 1);
  const drawing = poseOf('iai', 0.08);
  const gone = poseOf('iai', 0.2);
  act.again = false;

  // Drawn once at a size nobody can see, so it does not arrive with a hitch, and neither do its halves.
  halves.show(body);
  mesh.visible = true;
  model.scale.setScalar(1e-4);
  scene.add(...figures, ghosts.group);

  const enter = (rival: EnemyState) => {
    id = rival.id;
    facing = rival.facing;
    at.set(rival.x, 0, rival.z);
    model.scale.setScalar(1);
    motion.settle();
    outfit.hang();
    flinch.reset();
    heat = alarm = 0;
    knelt = parted = false;
    halves.release();
    scene.add(...figures);
  };

  const leave = () => {
    id = 0;
    cast.clear();
    parted = false;
    halves.release();
    scene.remove(...figures);
  };

  /** While it is nowhere, a shadow waits wherever one will come from. */
  const castShadows = (rival: EnemyState, sim: Readonly<SimState>) => {
    if (rival.attack !== 'art' || rival.anim !== 'attack') {
      cast.clear();
      return;
    }
    for (const strip of sim.telegraphs) {
      if (strip.ownerId !== rival.id || cast.has(strip.id)) continue;
      cast.add(strip.id);
      // The last strip is its own.
      if (Math.hypot(strip.x - rival.x, strip.z - rival.z) < 1e-3) continue;
      ghosts.cast(waiting, strip.x, strip.z, strip.facing, strip.duration - strip.time, 0, true);
    }
  };

  const rush = (x: number, z: number, heading: number, length: number) => {
    for (let i = 0; i < RUSH.copies; i++) {
      const share = i / (RUSH.copies - 1);
      const way = share * (length - 1);
      ghosts.cast(share < 0.6 ? drawing : gone, x + Math.sin(heading) * way, z + Math.cos(heading) * way, heading, RUSH.life * (0.7 + 0.5 * share), share * RUSH.seconds);
    }
  };

  const light = (rival: EnemyState, sim: Readonly<SimState>, frame: FrameInfo, t: number) => {
    const { anim } = rival;
    const { foeDt: dt, time } = frame;
    const awake = sim.boss?.phase === 2;
    const wanted = anim === 'windup' ? t * t : anim === 'attack' ? 1 - 0.6 * t : 0;
    alarm += (wanted - alarm) * (1 - Math.exp((wanted > alarm ? -22 : -6) * dt));
    heat += ((awake ? HEAT.awake : HEAT.calm) - heat) * (1 - Math.exp(-3 * dt));
    let strength = heat * (0.85 + 0.25 * Math.sin(time * (awake ? 4.6 : 2.2))) + HEAT.alarm * alarm;
    // Down on one knee it has nothing left to burn.
    if (rival.kneels > 0) strength *= gutter(rival.kneels, time);
    else if (anim === 'stagger') strength *= 0.3 + 0.15 * Math.sin(time * 31);
    const dying = anim === 'death';
    if (dying) strength *= 1.4 - t;
    const struck = flinch.update(rival.flash, frame.simDt);
    const less = missingShare(rival, frame.foeAlpha);
    for (const { aura, dissolve, edge, flash } of scarfFx ? [body.fx, scarfFx] : [body.fx]) {
      aura.value.copy(HOSTILE_COLOR);
      // What it had taken from him goes free.
      if (dying) aura.value.lerp(SOUL_COLOR, smooth(t, 0, 0.35));
      aura.value.multiplyScalar(strength).addScalar(FLASH_RIM * struck);
      edge.value.copy(dying ? SOUL_COLOR : HOSTILE_COLOR).multiplyScalar(EDGE);
      dissolve.value = less;
      flash.value = FLASH * struck;
    }
    body.setGlow(dying ? SOUL_COLOR : HOSTILE_COLOR, 1.2 + 2 * strength);
    mesh.castShadow = less < 0.55;
    if (scarf) scarf.mesh.castShadow = mesh.castShadow;
    if (parted && scarfFx) scarfFx.dissolve.value = smooth(rival.animTime, 0.05, SCARF_BURNS);
  };

  return {
    name: 'rival',
    onEvent(event, sim) {
      if (event.type === 'rivalCut' && event.shadow) rush(event.x, event.z, event.facing, event.length);
      else if (event.type === 'runStart') ghosts.clear();
      const cut = severed.read(event, !cuts(sim));
      if (!cut || cut.enemyId !== id || parted) return;
      parted = true;
      halves.replace(body, cut, facing, ENEMIES.rival.height * (knelt ? KNEELS : 1));
    },
    update(frame, sim) {
      const { foeAlpha: alpha, foeDt: dt } = frame;
      const rival = sim.rival && sim.enemies.find(({ kind }) => kind === 'rival');
      if (!rival) {
        // The first frame shows it behind the loading screen.
        if (rehearsed && model.parent) leave();
        rehearsed = true;
        ghosts.update(dt, false, at);
        return;
      }
      if (rival.id !== id) enter(rival);
      const x = lerp(rival.px, rival.x, alpha);
      const z = lerp(rival.pz, rival.z, alpha);
      const moved = Math.hypot(x - at.x, z - at.z);
      at.set(x, 0, z);
      knelt ||= rival.kneels > 0;
      if (!parted) facing = dampAngle(facing, rival.facing, TURN, dt);
      model.position.copy(at);
      model.rotation.y = facing;

      const age = drawnAge(rival.animTime, alpha);
      const t = shareOf(rival, age);
      direct(rival, sim.rival?.combo ?? 0, t, age, knelt, act);
      act.vx = dt > 0 ? (rival.x - rival.px) * 60 : 0;
      act.vz = dt > 0 ? (rival.z - rival.pz) * 60 : 0;
      act.gaze = turnBetween(facing, Math.atan2(sim.player.x - x, sim.player.z - z));
      // Two halves keep the pose in which they were one.
      if (!parted) motion.update(dt, act, facing, moved);
      model.updateMatrixWorld(true);
      outfit.update(dt, facing, 0);
      castShadows(rival, sim);
      ghosts.update(dt, rival.anim === 'attack' && (rival.attack === 'iai' || rival.attack === 'evade') && age < RIVAL.evade, at);
      light(rival, sim, frame, t);
      if (!parted) return;
      halves.fall(age);
      halves.follow(smooth(t, HALVES_BURN, 1));
    },
    dispose() {
      ghosts.dispose();
      outfit.dispose();
      halves.dispose();
      body.dispose();
    },
  };
}
