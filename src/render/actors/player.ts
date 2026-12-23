/** The ronin: his body in the pose of the moment, his scarf, the selves he leaves behind, and the light of the souls in him. */
import { Color, MathUtils, Vector3 } from 'three';
import { PLAYER } from '../../game/config';
import type { AssetLibrary, PlayerAnchors, RenderContext, SceneSystem } from '../contracts';
import { SOUL_COLOR } from '../palette';
import { Afterimages } from './afterimages';
import { Body, Shape } from './body';
import { DrawnClock } from './clock';
import type { Capsule, Roof } from './cloth';
import { PlayerMotion } from './playerMotion';
import { Scarf } from './scarf';
import { RONIN_ORDER, Shade } from './shade';
import { dampAngle } from './turns';
import type { Rims } from './weld';

/** Strong enough to lift him off dark water. */
const RIMS: Rims = { default: 1.15, M_Skin: 0.8, M_Straw: 0.7, M_Steel: 0.6, M_Wood: 0.5 };
const SCARF_COLOR = new Color('#a3161f');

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
/** Metres in one frame that no motion can explain. */
const JUMP = 3;
/** White-out when he is struck. */
const FLASH = 0.5;
/** Soft pulses per second while he cannot be hurt again. */
const BLINK = 4;

const HAT = 'ronin_hat';

/** The rim of the hat, in the space of the socket that carries it. */
function brimOf(assets: AssetLibrary): Roof {
  const node = assets.node('ronin', HAT);
  node.updateMatrix();
  let radius = 0;
  let height = Infinity;
  for (const { geometry } of assets.parts('ronin', HAT)) {
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    radius = Math.max(radius, max.x);
    height = Math.min(height, min.y);
  }
  return { center: new Vector3(0, height, 0).applyMatrix4(node.matrix), up: new Vector3(0, 1, 0).transformDirection(node.matrix), radius };
}

export function createPlayer(ctx: RenderContext): SceneSystem {
  const { anchors, assets, env, scene } = ctx;
  const shape = new Shape(assets, 'ronin', RIMS);
  const body = new Body(ctx, shape);
  const { model } = body;
  const motion = new PlayerMotion(body, assets.clips('ronin'));
  const sockets = SOCKETS.map(([anchor, bone]) => ({ to: anchors[anchor], bone: body.part(bone) }));

  // What the scarf may not pass through: the trunk, a bar across the shoulders, and the skirts of the hakama.
  const trunk: Capsule = { a: new Vector3(), b: new Vector3(), radius: 0.19 };
  const shoulders: Capsule = { a: new Vector3(), b: new Vector3(), radius: 0.1 };
  const skirts: Capsule = { a: new Vector3(), b: new Vector3(), radius: 0.25 };
  const joints = [
    { to: trunk.a, bone: body.part('hips') },
    { to: trunk.b, bone: body.part('chest') },
    { to: shoulders.a, bone: body.part('upper_arm_L') },
    { to: shoulders.b, bone: body.part('upper_arm_R') },
    { to: skirts.a, bone: body.part('hips') },
  ];
  const feet = [body.part('foot_L'), body.part('foot_R')];
  const hat = body.part('socket_hat');
  const brim = brimOf(assets);
  const roof: Roof = { center: new Vector3(), up: new Vector3(), radius: brim.radius };
  const scarf = new Scarf(env, [body.part('socket_scarf_L'), body.part('socket_scarf_R')], { body: [trunk, shoulders, skirts], hat: roof }, SCARF_COLOR);
  const ghosts = new Afterimages(body, shape, assets.parts('ronin', HAT));
  const shade = new Shade(body);
  scarf.mesh.renderOrder = RONIN_ORDER;
  scene.add(model, scarf.mesh, ghosts.group);

  const clock = new DrawnClock();
  const at = new Vector3(Infinity, 0, 0);
  const next = new Vector3();
  const foot = new Vector3();
  const ahead = new Vector3();
  let facing = 0;
  let flash = 0;
  let blink = 0;
  let pulse = 0;
  let fervor = 0;
  /** 1 on the title, where he stands for his portrait. */
  let show = 1;
  let fallen = false;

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
      if (moved > JUMP || risen) {
        moved = 0;
        facing = player.facing;
        motion.settle();
        ghosts.clear();
        if (risen) scarf.hang();
      }
      at.copy(next);
      facing = dampAngle(facing, player.facing, TURN, dt);
      model.position.copy(at);
      model.rotation.y = facing;
      motion.update(dt, frame.alpha, sim, at.x, at.z, facing, moved);
      model.updateMatrixWorld(true);

      anchors.root.copy(at);
      for (const { to, bone } of sockets) to.setFromMatrixPosition(bone.matrixWorld);
      for (const { to, bone } of joints) to.setFromMatrixPosition(bone.matrixWorld);
      skirts.b.setFromMatrixPosition(feet[0].matrixWorld).lerp(foot.setFromMatrixPosition(feet[1].matrixWorld), 0.5);
      roof.center.copy(brim.center).applyMatrix4(hat.matrixWorld);
      roof.up.copy(brim.up).transformDirection(hat.matrixWorld);
      show += ((sim.phase === 'title' ? 1 : 0) - show) * (1 - Math.exp(-3 * dt));
      scarf.update(dt, ahead.set(Math.sin(facing), 0, Math.cos(facing)), show);
      ghosts.update(dt, player.action === 'dash', at);

      flash = Math.max(0, flash - dt * 5);
      blink = player.invulnLeft > 0 ? Math.max(0, blink - dt) : 0;
      pulse *= Math.exp(-3.5 * dt);
      fervor += (sim.soul.fervor - fervor) * (1 - Math.exp(-4 * dt));
      const soft = blink > 0 ? 0.5 - 0.5 * Math.cos(blink * BLINK * Math.PI * 2) : 0;
      body.fx.flash.value = scarf.fx.flash.value = Math.max(flash * flash * FLASH, soft * 0.06);
      const glow = 0.95 * fervor * (0.9 + 0.1 * Math.sin(frame.time * 3.1)) + 1.1 * pulse + 0.7 * soft;
      body.setAura(SOUL_COLOR, glow);
      scarf.fx.aura.value.copy(SOUL_COLOR).multiplyScalar(glow * 0.5);
    },
    dispose() {
      ghosts.dispose();
      shade.dispose();
      scarf.dispose();
      body.dispose();
      shape.dispose();
    },
  };
}
