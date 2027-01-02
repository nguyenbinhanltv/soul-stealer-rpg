/** The swordsman: his body in the pose of the moment, his scarf, the selves he leaves behind, and the light of the souls in him. */
import { Color, MathUtils, Vector3 } from 'three';
import { MADA, PLAYER } from '../../game/config';
import { isPassing } from '../../game/issen';
import type { CutForm, PlayerState, SimState } from '../../game/types';
import { flags } from '../../flags';
import { skills } from '../../world/crafts/sword';
import type { PlayerAnchors, RenderContext, SceneSystem } from '../contracts';
import { learnsLate, type Figure } from '../figures';
import { SOUL_COLOR } from '../palette';
import { Afterimages, SOUL_GHOSTS } from './afterimages';
import { Bearing, ROUND } from './bearing';
import { Body, type Shape } from './body';
import { drawnAge, DrawnClock } from './clock';
import { kitOf } from './figureMotion';
import { limelit } from './limelight';
import { tower } from './manners';
import { bankOf, Lift } from './mounted';
import { gauzeOf, HAT, outfitOf, scarfOf, veil } from './outfit';
import { PARRIES, RoninMotion, SLASHES, THIRDS, type Act, type Clip } from './roninMotion';
import { RONIN_ORDER, Shade } from './shade';
import { dampAngle, turnBetween } from './turns';
import type { Rims } from './weld';

/** Strong enough to lift him off dark water. */
export const RONIN_RIMS: Rims = { default: 1.15, M_Skin: 0.8, M_Hair: 0.6, M_Straw: 0.7, M_Bronze: 0.7, M_Steel: 0.6, M_Lacquer: 0.5 };
/** The cloth is painted; this only tints it. */
const SCARF_TINT = new Color(1, 1, 1);
/** Light of the souls in the line under his brim and in the groove of his sword, without fervor and with all of it. */
const EMBER = { low: 0.9, high: 3.2 };

const SOCKETS: readonly [keyof PlayerAnchors, string][] = [
  ['chest', 'socket_chest'],
  ['back', 'socket_back'],
  ['sheath', 'socket_sheath'],
  ['hat', 'socket_hat'],
  ['handL', 'socket_hand_L'],
  ['bladeBase', 'socket_blade_base'],
  ['bladeTip', 'socket_blade_tip'],
];

/** How fast the body follows the heading the simulation wants, per second. */
const TURN = 24;
/** Metres in one frame that no motion can explain, One Flash aside. */
const JUMP = 3;
/** White-out when he is struck. */
const FLASH = 0.5;
/** How deep a water ghost pulls him at first and in the end, and how fast he goes down and comes up again. */
const SINKS = { from: 0.24, to: 0.62, down: 7, up: 16 };
/** Soft pulses per second while he cannot be hurt again. */
const BLINK = 4;

function clipFor({ phase, player }: Readonly<SimState>): Clip {
  if (phase === 'title') return 'title';
  if (player.action === 'dead') return 'death';
  if (player.action === 'parry') return PARRIES[player.parrySide];
  if (player.action === 'slash') return player.drawn ? 'draw' : player.combo === 2 ? THIRDS[player.form] : SLASHES[player.combo];
  // With the sword at home his hand stays on the hilt, whatever his legs do.
  if (player.home && player.action === 'point') return 'point_home';
  if (player.home && player.action !== 'issen') return 'poised';
  if (player.action === 'moon') return 'slash_2';
  return player.action as Clip;
}

/** Huyền Nguyệt is the second cut up to where it has landed, and slower. */
const CUTS = skills.moon.part!;

/** A lunge and a leap take the legs along until his feet are down again, as a share of the cut. */
const STRIDES: Partial<Record<CutForm, number>> = { thrust: 0.6, whirl: 0.56 };

/** What the legs do for themselves, or with a torso that would leave them running. */
function legsFor({ action, home, combo, drawn, form, actionTime, actionDuration }: Readonly<PlayerState>): Clip | null {
  if (home && (action === 'dash' || action === 'ride')) return action;
  return action === 'slash' && combo === 2 && !drawn && actionTime < actionDuration * (STRIDES[form] ?? 0) ? THIRDS[form] : null;
}

/** Keeps an eye on the enemy his blades are locked on; without one the head leads into a turn. */
function gazeOf({ enemies, lockId, player }: Readonly<SimState>, x: number, z: number, facing: number): number {
  if (lockId !== 0) {
    for (const enemy of enemies) {
      if (enemy.id !== lockId) continue;
      const aside = turnBetween(facing, Math.atan2(enemy.x - x, enemy.z - z));
      if (Math.abs(aside) < 2.2) return aside * 0.7;
    }
  }
  return turnBetween(facing, player.facing);
}

/** `shape` is the body he shares with his reflection; it goes when he does. */
export function createPlayer(ctx: RenderContext, shape: Shape, figure: Figure): SceneSystem {
  const { anchors, assets, scene } = ctx;
  const body = new Body(ctx, shape, limelit);
  const { model } = body;
  const motion = new RoninMotion(body, assets.clips(figure));
  const sockets = SOCKETS.map(([anchor, bone]) => ({ to: anchors[anchor], bone: body.part(bone) }));

  const outfit = outfitOf(ctx, body, figure, SCARF_TINT);
  const scarf = scarfOf(outfit)?.scarf;
  const gauze = gauzeOf(ctx, figure, RONIN_RIMS);
  const thin = gauze && veil(body, gauze);
  const ghosts = new Afterimages(body, shape, assets.parts(figure, HAT), SOUL_GHOSTS);
  const shade = new Shade(body);
  scene.add(model, ghosts.group);
  if (scarf) {
    scarf.mesh.renderOrder = RONIN_ORDER;
    scene.add(scarf.mesh);
  }

  const clock = new DrawnClock();
  const at = new Vector3(Infinity, 0, 0);
  const next = new Vector3();
  const act: Act = { clip: 'title', legs: null, progress: 0, duration: 0, steady: true, again: false, vx: 0, vz: 0, gait: 'run', gaze: 0 };
  let actionTime = 0;
  let facing = 0;
  let flash = 0;
  let blink = 0;
  let pulse = 0;
  let fervor = 0;
  /** 1 on the title, where he stands for his portrait. */
  let show = 1;
  let fallen = false;
  let sunk = 0;
  const lift = new Lift();
  /** How he stands and goes between his moves. The ronin's clips for that come after the title, and only if they are to be seen. */
  let bearing: Bearing | undefined;
  const learn = () => {
    if (learnsLate(figure)) motion.learn(kitOf(shape.bones().model, [...assets.clips(figure), ...assets.clips('bearing')], tower));
    bearing = new Bearing({ turns: true, sprints: false });
  };
  /** Metres to whoever is nearest of those who are after him. */
  const foe = ({ enemies, player: { x, z } }: Readonly<SimState>) =>
    enemies.reduce((least, enemy) => (enemy.hp > 0 ? Math.min(least, Math.hypot(enemy.x - x, enemy.z - z)) : least), Infinity);

  const perform = (sim: Readonly<SimState>, alpha: number) => {
    const { player } = sim;
    const age = drawnAge(player.actionTime, alpha);
    act.clip = clipFor(sim);
    // He keeps his balance until his feet are back on the water.
    if (lift.aloft && (act.clip === 'idle' || act.clip === 'run')) act.clip = 'ride';
    act.legs = lift.aloft && player.home ? 'ride' : legsFor(player);
    act.duration = act.clip === 'death' ? motion.secondsOf('death') : player.actionDuration;
    act.progress = act.duration > 0 ? Math.min(1, age / act.duration) : 0;
    act.part = player.action === 'moon' ? [CUTS.from, CUTS.to] : undefined;
    act.again = player.actionDuration > 0 && player.actionTime < actionTime;
    actionTime = player.actionTime;
    act.vx = player.vx;
    act.vz = player.vz;
    act.gaze = gazeOf(sim, at.x, at.z, facing);
    if (bearing) {
      act.gait = bearing.gait;
      if (act.clip === 'run') act.clip = bearing.gait;
      if (act.clip === 'idle') act.clip = bearing.clip;
      if (act.clip === 'turn_l' || act.clip === 'turn_r') Object.assign(act, { progress: bearing.progress, duration: ROUND.seconds, again: bearing.begins });
    }
    return act;
  };

  return {
    name: 'player',
    onEvent(event) {
      if (event.type === 'playerHit') {
        flash = 1;
        blink = PLAYER.hurtInvuln;
      } else if (event.type === 'devour') {
        pulse = Math.min(1, pulse + 0.35);
      } else if (event.type === 'runStart') {
        flash = blink = pulse = 0;
      }
    },
    update(frame, sim) {
      const dt = clock.advance(frame);
      const { player } = sim;
      next.set(MathUtils.lerp(player.px, player.x, frame.alpha), 0, MathUtils.lerp(player.pz, player.z, frame.alpha));
      let moved = at.distanceTo(next);
      const risen = fallen && player.action !== 'dead';
      fallen = player.action === 'dead';
      if ((moved > JUMP && player.action !== 'issen') || risen) {
        moved = 0;
        facing = player.facing;
        motion.settle();
        lift.settle();
        ghosts.clear();
        if (risen) outfit.hang();
      }
      at.copy(next);
      if (!bearing && flags.clips && (!learnsLate(figure) || assets.has?.('bearing'))) learn();
      if (bearing) {
        const busy = sim.phase !== 'playing' || (player.action !== 'idle' && player.action !== 'run') || lift.aloft;
        const fights = sim.phase === 'playing' && ['slash', 'cast', 'guard', 'parry', 'issen', 'moon', 'hurt'].includes(player.action);
        bearing.update(dt, { busy, fights, foe: foe(sim), safe: sim.phase !== 'playing', speed: Math.hypot(player.vx, player.vz) });
        facing = bearing.face(dt, facing, player.facing);
      } else facing = dampAngle(facing, player.facing, TURN, dt);
      model.position.copy(at);
      const captor = player.heldBy === 0 ? undefined : sim.enemies.find(({ id }) => id === player.heldBy);
      const depth = captor ? MathUtils.lerp(SINKS.from, SINKS.to, Math.min(1, captor.animTime / MADA.holds)) : 0;
      sunk += (depth - sunk) * (1 - Math.exp(-(captor ? SINKS.down : SINKS.up) * dt));
      model.position.y = lift.update(sim, frame.alpha, dt) - sunk;
      shade.sunk = sunk;
      shade.visible = sim.phase !== 'gallery';
      model.rotation.set(0, facing, -bankOf(sim, frame.alpha));
      motion.update(dt, perform(sim, frame.alpha), facing, moved);
      model.updateMatrixWorld(true);

      anchors.root.copy(at);
      for (const { to, bone } of sockets) to.setFromMatrixPosition(bone.matrixWorld);
      show += ((sim.phase === 'title' ? 1 : 0) - show) * (1 - Math.exp(-3 * dt));
      outfit.update(dt, facing, show);
      if (thin) thin.visible = ctx.quality.level !== 'low';
      ghosts.update(dt, player.action === 'dash' || isPassing(player), at);

      flash = Math.max(0, flash - dt * 5);
      blink = player.invulnLeft > 0 ? Math.max(0, blink - dt) : 0;
      pulse *= Math.exp(-3.5 * dt);
      fervor += (sim.soul.fervor - fervor) * (1 - Math.exp(-4 * dt));
      const soft = blink > 0 ? 0.5 - 0.5 * Math.cos(blink * BLINK * Math.PI * 2) : 0;
      body.fx.flash.value = Math.max(flash * flash * FLASH, soft * 0.06);
      const glow = 0.95 * fervor * (0.9 + 0.1 * Math.sin(frame.time * 3.1)) + 1.1 * pulse + 0.7 * soft;
      body.setAura(SOUL_COLOR, glow);
      body.setGlow(SOUL_COLOR, MathUtils.lerp(EMBER.low, EMBER.high, Math.min(1, fervor + pulse)));
      if (scarf) {
        scarf.fx.flash.value = body.fx.flash.value;
        scarf.fx.aura.value.copy(SOUL_COLOR).multiplyScalar(glow * 0.5);
      }
    },
    dispose() {
      ghosts.dispose();
      shade.dispose();
      outfit.dispose();
      gauze?.geometry.dispose();
      gauze?.material.dispose();
      body.dispose();
      shape.dispose();
    },
  };
}
