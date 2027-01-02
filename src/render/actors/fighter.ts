/** Whoever fights in the Tower without a sword: the figure of the open world, with its clips and what it holds, in the light of the pond. */
import { MathUtils, Matrix4, SkinnedMesh, Vector3, type BufferGeometry, type MeshStandardMaterial } from 'three';
import { flags } from '../../flags';
import { MADA, PLAYER } from '../../game/config';
import type { SimState } from '../../game/types';
import { LAYER_REFLECT, type PlayerAnchors, type RenderContext, type SceneSystem } from '../contracts';
import { callingIn, rigOf, type Figure } from '../figures';
import { HELD, heldAt } from '../heldPoses';
import { SOUL_COLOR } from '../palette';
import { Afterimages, type GhostStyle } from './afterimages';
import { Bearing, ROUND } from './bearing';
import { Body, Shape } from './body';
import { withoutStillTracks } from './clips';
import { drawnAge, DrawnClock } from './clock';
import { FigureMotion, kitOf, type Act } from './figureMotion';
import { limelit } from './limelight';
import { manners, type State } from './manners';
import { RONIN_RIMS } from './player';
import { RONIN_ORDER, Shade } from './shade';
import { Sway } from './sway';
import { weld, weldedMaterial, type Part } from './weld';

/** A stretch of the clip in its frames, how old what it shows is, how long all of it lasts, and how often it has begun anew. */
export interface Pace {
  part: readonly [from: number, to: number];
  age: number;
  seconds: number;
  begun: number;
}
/** What tells one of them from the others. */
export interface Who {
  readonly model: Figure;
  /** The part of the model that he holds, or has around his fists. */
  readonly held: string;
  /** Where the far end of that is. */
  readonly tip: string;
  /** What a dash leaves of him in the air, and what else carries him like one. */
  readonly ghosts?: GhostStyle;
  /** Which clip shows what he does, where that is not the one with the name of it. */
  clip(sim: Readonly<SimState>): State | null;
  carried(sim: Readonly<SimState>): boolean;
  /** For whatever goes by a clock of its own. */
  pace?(sim: Readonly<SimState>, clip: State): Pace | null;
}

/** Nobody has a sheath here: souls go to the heart, and what would sit on a blade sits on the right hand. */
const SOCKETS: readonly [keyof PlayerAnchors, string][] = [
  ['chest', 'socket_chest'],
  ['back', 'socket_back'],
  ['sheath', 'socket_chest'],
  ['hat', 'socket_hat'],
  ['handL', 'socket_hand_L'],
  ['bladeBase', 'socket_hand_R'],
];
/** Metres in one frame that no motion can explain. */
const JUMP = 3;
const FLASH = 0.5;
/** Soft pulses per second while he cannot be hurt again. */
const BLINK = 4;
/** How deep a water ghost pulls him at first and in the end, and how fast he goes down and comes up again. */
const SINKS = { from: 0.24, to: 0.62, down: 7, up: 16 };
/** Light of the souls in what he wears, without fervor and with all of it. */
const EMBER = { low: 0.9, high: 3.2 };

/** Which clip shows what he does. Whatever is not here goes by the name of its clip already. */
const BLOWS = ['slash_1', 'slash_2', 'slash_3'] as const;
const THIRDS = { fall: 'slash_3', thrust: 'thrust', whirl: 'whirl', rise: 'slash_3' } as const;
function clipFor(sim: Readonly<SimState>, who: Who): State {
  const { phase, player } = sim;
  if (phase === 'title' || phase === 'gallery') return 'title';
  if (player.action === 'dead') return 'death';
  if (player.action === 'slash') return player.combo === 2 ? THIRDS[player.form] : BLOWS[player.combo];
  return who.clip(sim) ?? (player.action as State);
}

/** It hangs on the same bones and is drawn on its own, as whatever anybody fights with. */
function wrap(ctx: RenderContext, body: Body, { model, held }: Who): SkinnedMesh<BufferGeometry, MeshStandardMaterial> {
  const parts = ctx.assets.parts(model, held) as Part[];
  const { geometry, starts: _, ...look } = weld(parts, RONIN_RIMS, (parts[0] as unknown as SkinnedMesh).skeleton);
  const cloth = new SkinnedMesh(geometry, limelit(weldedMaterial(ctx.env, look)));
  cloth.bind(body.mesh.skeleton, new Matrix4());
  cloth.boundingSphere = body.mesh.boundingSphere;
  cloth.receiveShadow = true;
  cloth.renderOrder = RONIN_ORDER;
  cloth.layers.enable(LAYER_REFLECT);
  body.model.add(cloth);
  return cloth;
}

export function createFighter(ctx: RenderContext, who: Who): SceneSystem {
  const { anchors, assets, scene } = ctx;
  const shape = new Shape(assets, who.model, RONIN_RIMS);
  const body = new Body(ctx, shape, limelit);
  const { model } = body;
  // With the flag `shine`: whatever takes its shape from him can be made before he is seen.
  const { self } = ctx;
  const held = flags.shine ? HELD[callingIn(who.model)] : undefined;
  if (self) self.limb ??= body;
  const clips = assets.clips(who.model);
  const bones = shape.bones().model;
  const motion = new FigureMotion(body, kitOf(bones, clips, manners[rigOf(who.model)], withoutStillTracks(clips, bones)), true);
  const bearing = new Bearing({ turns: true, sprints: false });
  const cloth = wrap(ctx, body, who);
  const sway = new Sway(body);
  const shade = new Shade(body);
  const sockets = [...SOCKETS, ['bladeTip', who.tip] as const].map(([anchor, bone]) => ({ to: anchors[anchor], bone: body.part(bone) }));
  scene.add(model);
  const ghosts = who.ghosts && new Afterimages(body, shape, [], who.ghosts);
  if (ghosts) scene.add(ghosts.group);

  const clock = new DrawnClock();
  const at = new Vector3(Infinity, 0, 0);
  const next = new Vector3();
  const act: Act = { clip: 'title', legs: null, progress: 0, duration: 0, steady: true, again: false, vx: 0, vz: 0, gait: 'run', gaze: 0 };
  /** What was shown last: which clip, how old what it shows was, and how often it had begun by then. */
  let last: { clip: State; time: number; begun: number } = { clip: 'title', time: 0, begun: 0 };
  let facing = 0;
  let flash = 0;
  let blink = 0;
  let pulse = 0;
  let fervor = 0;
  let fallen = false;
  let sunk = 0;

  const foe = ({ enemies, player: { x, z } }: Readonly<SimState>) =>
    enemies.reduce((least, enemy) => (enemy.hp > 0 ? Math.min(least, Math.hypot(enemy.x - x, enemy.z - z)) : least), Infinity);

  const perform = (sim: Readonly<SimState>, alpha: number) => {
    const { player } = sim;
    const clip = clipFor(sim, who);
    const own = who.pace?.(sim, clip);
    act.part = own?.part;
    const age = own ? Math.max(0, own.age - (1 - alpha) / 60) : drawnAge(player.actionTime, alpha);
    const seconds = own ? own.seconds : clip === 'death' ? motion.secondsOf('death') : player.actionDuration;
    act.duration = seconds;
    act.progress = seconds > 0 ? Math.min(1, age / seconds) : 0;
    const pose = own ? undefined : held?.[clip];
    if (pose) {
      const whole = motion.secondsOf(clip) * 60;
      act.progress = heldAt(pose, act.progress * whole, whole) / whole;
    }
    // The same clip from its beginning: the next blow of a kind, or the next one that his arms have taken.
    const begun = own?.begun ?? 0;
    act.again = clip === last.clip && seconds > 0 && (player.actionTime < last.time || begun > last.begun);
    last = { clip, time: player.actionTime, begun };
    act.vx = player.vx;
    act.vz = player.vz;
    act.gait = bearing.gait;
    act.gaze = 0;
    act.clip = clip === 'run' ? bearing.gait : clip === 'idle' ? bearing.clip : clip;
    if (act.clip === 'turn_l' || act.clip === 'turn_r') Object.assign(act, { progress: bearing.progress, duration: ROUND.seconds, again: bearing.begins });
    return act;
  };

  return {
    name: 'figure of a calling',
    onEvent(event) {
      if (event.type === 'playerHit') {
        flash = 1;
        blink = PLAYER.hurtInvuln;
      } else if (event.type === 'devour') pulse = Math.min(1, pulse + 0.35);
      else if (event.type === 'force') pulse = 1;
      else if (event.type === 'runStart') flash = blink = pulse = 0;
    },
    update(frame, sim) {
      const dt = clock.advance(frame);
      const { player } = sim;
      if (self) self.limb = body;
      next.set(MathUtils.lerp(player.px, player.x, frame.alpha), 0, MathUtils.lerp(player.pz, player.z, frame.alpha));
      let moved = at.distanceTo(next);
      const risen = fallen && player.action !== 'dead';
      fallen = player.action === 'dead';
      if (moved > JUMP || risen) {
        moved = 0;
        facing = player.facing;
        motion.settle();
        sway.hang();
        ghosts?.clear();
      }
      at.copy(next);
      const free = player.action === 'idle' || player.action === 'run';
      const calm = sim.phase !== 'playing';
      bearing.update(dt, { busy: calm || !free, fights: !calm && !free && player.action !== 'dash', foe: foe(sim), safe: calm, speed: Math.hypot(player.vx, player.vz) });
      facing = bearing.face(dt, facing, player.facing);
      model.position.copy(at);
      const captor = player.heldBy === 0 ? undefined : sim.enemies.find(({ id }) => id === player.heldBy);
      const depth = captor ? MathUtils.lerp(SINKS.from, SINKS.to, Math.min(1, captor.animTime / MADA.holds)) : 0;
      sunk += (depth - sunk) * (1 - Math.exp(-(captor ? SINKS.down : SINKS.up) * dt));
      model.position.y = -sunk;
      shade.sunk = sunk;
      shade.visible = sim.phase !== 'gallery';
      model.rotation.set(0, facing, 0);
      motion.update(dt, perform(sim, frame.alpha), facing, moved, at);
      model.updateMatrixWorld(true);
      sway.update(dt);
      if (ghosts) {
        ghosts.most = ctx.quality.level === 'low' ? 2 : Infinity;
        ghosts.update(dt, player.action === 'dash' || who.carried(sim), at);
      }

      anchors.root.copy(at);
      for (const { to, bone } of sockets) to.setFromMatrixPosition(bone.matrixWorld);

      flash = Math.max(0, flash - dt * 5);
      blink = player.invulnLeft > 0 ? Math.max(0, blink - dt) : 0;
      pulse *= Math.exp(-3.5 * dt);
      fervor += (sim.soul.fervor - fervor) * (1 - Math.exp(-4 * dt));
      const soft = blink > 0 ? 0.5 - 0.5 * Math.cos(blink * BLINK * Math.PI * 2) : 0;
      body.fx.flash.value = Math.max(flash * flash * FLASH, soft * 0.06);
      body.setAura(SOUL_COLOR, 0.95 * fervor * (0.9 + 0.1 * Math.sin(frame.time * 3.1)) + 1.1 * pulse + 0.7 * soft);
      body.setGlow(SOUL_COLOR, MathUtils.lerp(EMBER.low, EMBER.high, Math.min(1, fervor + pulse)));
    },
    dispose() {
      if (self?.limb === body) self.limb = undefined;
      shade.dispose();
      ghosts?.dispose();
      cloth.geometry.dispose();
      cloth.material.dispose();
      body.dispose();
      shape.dispose();
    },
  };
}
