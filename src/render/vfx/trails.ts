/** Ribbons of light behind his katana and behind himself when he dashes. What his swords leave is written in ink: sweeps.ts, thrusts.ts and homeward.ts. */
import { Color, Vector3 } from 'three';
import { CRESCENT } from '../../game/config';
import { isPassing } from '../../game/issen';
import { isPiercing } from '../../game/thrust';
import { cuts } from '../callings';
import type { SceneSystem } from '../contracts';
import type { Kit } from './kit';
import { RIBBON } from './ribbons';
import { COLORS } from './shading';
import { swingOf } from './swings';
import { Trail, type TrailLook } from './trail';

const KATANA_LIFE = 0.1;
/** Share of a slash's duration by which the katana's ribbon starts before the blade enters the arc. */
const DRAW_IN = 0.08;
/** The dash: half height of the stretch of air he tears open, and how long it stays so. */
const RUSH = { width: 0.62, height: 0.85, life: 0.24 };

export function createTrails(kit: Kit): SceneSystem {
  const { ctx, clock, ribbons } = kit;
  const { anchors, camera } = ctx;
  const katana = new Trail(24);
  const katanaLook: TrailLook = { style: RIBBON.steel, tint: new Color(), strength: 0.8, life: KATANA_LIFE, facing: 0, opens: 0, steps: 5, seed: 0.37 };
  // A second, narrow stroke beyond the tip, in the same strip and draw call.
  const edge = new Trail(24);
  const inner = new Vector3(), outer = new Vector3();
  const edgeLook: TrailLook = { ...katanaLook, style: RIBBON.soul, life: 0.16, seed: 0.83, strength: 0.6, steps: 3 };
  let lastSwing = -1;
  const rush = new Trail(24);
  const rushLook: TrailLook = { style: RIBBON.rush, tint: COLORS.soul, strength: 1, life: RUSH.life, facing: RUSH.width, opens: 0, steps: 4, seed: 0.61 };
  const body = new Vector3();
  let lastDash = -1;

  return {
    name: 'vfx.trails',
    update(_frame, sim) {
      const { now } = clock;
      const eye = camera.position;
      const { player } = sim;
      // Bare hands leave wind and dust, see fists.ts.
      const armed = cuts(sim);
      if (armed && player.action === 'slash' && player.actionTime > player.actionDuration * (swingOf(player).start - DRAW_IN)) {
        if (now - lastSwing > 0.05) katana.clear();
        katana.record(now, anchors.bladeBase, anchors.bladeTip);
        if (ctx.env.accents) {
          if (now - lastSwing > 0.05) edge.clear();
          inner.lerpVectors(anchors.bladeBase, anchors.bladeTip, 1.025);
          outer.lerpVectors(anchors.bladeBase, anchors.bladeTip, 1.095);
          edge.record(now, inner, outer);
        }
        lastSwing = now;
      }
      // The more souls burn in its edge, the more of them it leaves in the air.
      const souls = sim.soul.edge / CRESCENT.souls;
      katanaLook.tint.copy(COLORS.slash).lerp(COLORS.soul, 0.35 + 0.45 * souls);
      katanaLook.strength = 0.8 + 0.7 * souls;
      katana.expire(now, KATANA_LIFE);
      katana.draw(ribbons, now, eye, katanaLook);
      if (ctx.env.accents) {
        edge.expire(now, edgeLook.life);
        edge.draw(ribbons, now, eye, edgeLook);
      } else edge.clear();

      if (armed && (player.action === 'dash' || isPassing(player) || isPiercing(player))) {
        if (now - lastDash > 0.05) rush.clear();
        body.copy(anchors.root).setY(RUSH.height);
        rush.record(now, body, body);
        lastDash = now;
      }
      rush.expire(now, RUSH.life);
      rush.draw(ribbons, now, eye, rushLook);
    },
    dispose() {},
  };
}
