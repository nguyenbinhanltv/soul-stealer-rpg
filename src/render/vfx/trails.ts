/** Ribbons behind the katana, behind every blade in flight, and behind those that take up a new formation. */
import { Color, Vector3 } from 'three';
import { CRESCENT, TIER_SCALE } from '../../game/config';
import { isPassing } from '../../game/issen';
import type { BladeArchetype } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { FAMILY_COLORS, TIER_GLOW } from '../palette';
import { writesInInk } from './blades';
import { smooth } from './math';
import type { Kit } from './kit';
import { RIBBON, type RibbonStyle } from './ribbons';
import { COLORS } from './shading';
import { swingOf } from './swings';
import { Trail, type TrailLook } from './trail';

/** How each kind of blade writes in the air. `width` is half that of its ribbon in metres; without one it is half the cutting edge. */
const HAND: Record<BladeArchetype, { style: RibbonStyle; life: number; width?: number; opens: number }> = {
  slash: { style: RIBBON.whirl, life: 0.24, opens: 0.3 },
  pierce: { style: RIBBON.lance, life: 0.34, width: 0.24, opens: 0.06 },
  crush: { style: RIBBON.heavy, life: 0.25, width: 0.36, opens: 0.3 },
};
/** On the wheel they all cut alike, one behind the other, so each leaves a long sheet along its edge. */
const WHEELING = { style: RIBBON.steel, life: 0.3, strength: 0.75 };
const RECALL_STRENGTH = 1.4;
/** A thread behind each blade on its way to a new place, which it reaches within `lasts` seconds. */
const REGROUP = { style: RIBBON.whirl, life: 0.26, strength: 0.8, width: 0.16, lasts: 0.6 };
const KATANA_LIFE = 0.1;
/** Share of a slash's duration by which the katana's ribbon starts before the blade enters the arc. */
const DRAW_IN = 0.08;
/** The dash: half height of the stretch of air he tears open, and how long it stays so. */
const RUSH = { width: 0.62, height: 0.85, life: 0.24 };

export function createTrails(kit: Kit): SceneSystem {
  const { ctx, clock, ribbons, blades, fangs } = kit;
  const { anchors, camera } = ctx;
  const katana = new Trail(24);
  const katanaLook: TrailLook = { style: RIBBON.steel, tint: new Color(), strength: 0.8, life: KATANA_LIFE, facing: 0, opens: 0, steps: 5, seed: 0.37 };
  let lastSwing = -1;
  const rush = new Trail(24);
  const rushLook: TrailLook = { style: RIBBON.rush, tint: COLORS.soul, strength: 1, life: RUSH.life, facing: RUSH.width, opens: 0, steps: 4, seed: 0.61 };
  const body = new Vector3();
  let lastDash = -1;
  const flying = [...blades.list, ...fangs.list].map((pose, i) => ({
    pose,
    /** The blades of his reflection burn in one colour, and go home to its hand. */
    hostile: i >= blades.list.length,
    id: 0,
    wheeling: false,
    trail: new Trail(48),
    /** A crush blade writes heavily only on its way down. */
    weight: 1,
    height: 0,
    look: { style: RIBBON.steel, tint: new Color(), strength: 1, life: 0.2, facing: 0, opens: 0, steps: 5, seed: i * 0.173 } as TrailLook,
  }));

  return {
    name: 'vfx.trails',
    update(_frame, sim) {
      const { now } = clock;
      const eye = camera.position;
      const { formation, player } = sim;
      const regrouping = formation.time < REGROUP.lasts;
      if (player.action === 'slash' && player.actionTime > player.actionDuration * (swingOf(player).start - DRAW_IN)) {
        if (now - lastSwing > 0.05) katana.clear();
        katana.record(now, anchors.bladeBase, anchors.bladeTip);
        lastSwing = now;
      }
      // The more souls burn in its edge, the more of them it leaves in the air.
      const souls = sim.soul.edge / CRESCENT.souls;
      katanaLook.tint.copy(COLORS.slash).lerp(COLORS.soul, 0.35 + 0.45 * souls);
      katanaLook.strength = 0.8 + 0.7 * souls;
      katana.expire(now, KATANA_LIFE);
      katana.draw(ribbons, now, eye, katanaLook);

      if (player.action === 'dash' || isPassing(player)) {
        if (now - lastDash > 0.05) rush.clear();
        body.copy(anchors.root).setY(RUSH.height);
        rush.record(now, body, body);
        lastDash = now;
      }
      rush.expire(now, RUSH.life);
      rush.draw(ribbons, now, eye, rushLook);

      for (const entry of flying) {
        const { hostile, pose, trail, look } = entry;
        if (entry.id !== pose.id) {
          entry.id = pose.id;
          trail.clear();
        }
        const wheeling = pose.present && pose.phase === 'wheel';
        if (wheeling !== entry.wheeling) {
          // The edge drawn on the wheel and the point drawn in flight would not join up.
          entry.wheeling = wheeling;
          if (pose.archetype !== 'slash') trail.clear();
        }
        // Those that write in ink are drawn in thrusts.ts.
        const moving = pose.present && !writesInInk(pose) && (pose.phase === 'flight' || pose.phase === 'dart' || pose.phase === 'recall');
        if (wheeling) {
          look.style = WHEELING.style;
          look.life = WHEELING.life;
          look.facing = 0;
          look.tint.copy(FAMILY_COLORS[pose.archetype]);
          look.strength = (0.5 + TIER_GLOW[pose.tier] * 0.2) * WHEELING.strength;
          trail.record(now, pose.base, pose.tip);
        } else if (regrouping && !hostile && pose.present && pose.phase === 'orbit') {
          look.style = REGROUP.style;
          look.life = REGROUP.life;
          look.opens = 0;
          look.facing = REGROUP.width * TIER_SCALE[pose.tier];
          look.tint.copy(FAMILY_COLORS[pose.archetype]);
          look.strength = (0.5 + TIER_GLOW[pose.tier] * 0.2) * REGROUP.strength * (1 - smooth(REGROUP.lasts * 0.6, REGROUP.lasts, formation.time));
          trail.record(now, pose.middle, pose.middle);
        } else if (moving) {
          const hand = HAND[pose.archetype];
          look.style = hand.style;
          look.life = hand.life;
          look.opens = hand.opens;
          look.facing = hand.width ? hand.width * TIER_SCALE[pose.tier] : pose.base.distanceTo(pose.tip) / 2;
          look.tint.copy(hostile ? COLORS.hostile : FAMILY_COLORS[pose.archetype]);
          // Dims as the blade slips back into the fan, so six of them do not flood the ronin.
          const home = pose.phase === 'recall' && !hostile ? smooth(0.5, 2.6, pose.middle.distanceTo(anchors.back)) : 1;
          const falls = pose.archetype !== 'crush' || pose.phase === 'recall' || pose.middle.y < entry.height;
          entry.weight += ((falls ? 1 : 0.4) - entry.weight) * (1 - Math.exp(-14 * clock.dt));
          entry.height = pose.middle.y;
          look.strength = (0.5 + TIER_GLOW[pose.tier] * 0.2) * entry.weight * (pose.phase === 'recall' ? RECALL_STRENGTH * home : 1);
          if (pose.archetype === 'slash') trail.record(now, pose.base, pose.tip);
          else {
            // A thrust is drawn by the point; on the way home the point only swings about.
            const pen = pose.archetype === 'pierce' && pose.phase !== 'recall' ? pose.tip : pose.middle;
            trail.record(now, pen, pen);
          }
        }
        if (trail.empty) continue;
        trail.expire(now, look.life);
        trail.draw(ribbons, now, eye, look);
      }
    },
    dispose() {},
  };
}
