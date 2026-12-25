/**
 * What every sword writes, whatever its family: light that shoots from its point while it takes aim, and with a dry brush the way
 * home, the way to a new place in the fan, and its round on the wheel. Those of his reflection strike in the instant they leave its hand. No stroke may promise a blow
 * that has already fallen, so all they leave is soot.
 */
import { TIER_SCALE } from '../../game/config';
import type { BladeArchetype } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { FAMILY_COLORS, TIER_GLOW } from '../palette';
import type { BladePose } from './blades';
import { newPrint } from './inks';
import type { Kit } from './kit';
import { lerp, smooth } from './math';
import { COLORS } from './shading';
import { STROKE, VIOLET } from './strokes';
import { Trail, type TrailLook } from './trail';

/** Half the width of the dry stroke, how long it stays, and its light. */
const DRY: Record<BladeArchetype, number> = { slash: 0.24, pierce: 0.13, crush: 0.27 };
const HOME = { life: 0.28, strength: 0.7 };
/** On its way to a new place, which it reaches within `lasts` seconds, it leaves a thin one. */
const REGROUP = { life: 0.24, strength: 0.6, thin: 0.55, lasts: 0.6 };
/** On the wheel all of them cut alike, one behind the other, so each leaves a long sheet along its edge. */
const WHEEL = { life: 0.3, strength: 0.75 };
const SOOT = { life: 0.18, strength: 0.7 };
/** The light on a point that takes aim: metres, by how much of that and how fast it throbs, from when on it calms down if he takes his time, and what stays of it then. */
const GLEAM = { size: 0.55, throbs: 0.1, beat: 44, calms: 0.4, stays: 0.5 };

/** What it writes at the moment, if anything. */
type Mode = '' | 'home' | 'regroup' | 'wheel';

export function createHomeward({ blades, clear, clock, ctx, fangs, inks, strokes }: Kit): SceneSystem {
  const { camera, env } = ctx;
  const gleam = newPrint('spray');
  gleam.root = 0.04;
  gleam.pull = 0.2;
  const swords = [...blades.list, ...fangs.list].map((pose, i) => {
    const hostile = i >= blades.list.length;
    const look: TrailLook = { style: STROKE.hairs, tint: COLORS.hostile, strength: 1, life: hostile ? SOOT.life : HOME.life, facing: 0.1, opens: 0.1, steps: 4, seed: i * 0.317, veil: (rung) => clear.veil(rung, 0) };
    return { pose, hostile, id: 0, mode: '' as Mode, written: 'home' as Mode, trail: new Trail(48), look };
  });

  /** It calms down if he takes his time. */
  const aim = ({ archetype, direction, id, tier, time, tip }: BladePose): void => {
    const calm = lerp(1, GLEAM.stays, smooth(GLEAM.calms, GLEAM.calms + 0.3, time)) * lerp(0.4, 1, clear.calm);
    const throb = env.glareScale === 0 ? 1 : 1 + GLEAM.throbs * Math.sin(time * GLEAM.beat);
    gleam.size = GLEAM.size * TIER_SCALE[tier] * smooth(0.06, 0.26, time) ** 2 * throb;
    if (gleam.size < 0.03) return;
    gleam.tint.copy(FAMILY_COLORS[archetype]);
    gleam.at.copy(tip);
    gleam.way.copy(direction);
    gleam.cover = 0.5 * calm;
    gleam.fill = 2 * calm;
    gleam.seed = id * 0.4;
    clear.dim(gleam, 1);
    inks.draw(gleam);
  };

  return {
    name: 'vfx.homeward',
    update(_frame, { formation }) {
      const { now } = clock;
      const regroups = formation.time < REGROUP.lasts;
      for (const sword of swords) {
        const { hostile, look, pose, trail } = sword;
        const { archetype, base, middle, phase, present, tier, tip } = pose;
        if (sword.id !== pose.id) {
          sword.id = pose.id;
          trail.clear();
        }
        const mode: Mode = !present ? '' : phase === 'recall' || (hostile && phase === 'flight') ? 'home' : phase === 'wheel' ? 'wheel' : regroups && !hostile && phase === 'orbit' ? 'regroup' : '';
        if (mode !== '') {
          // What the edge has drawn and what the middle draws would not join up.
          if (sword.mode !== mode) trail.clear();
          // Away from the wheel it is drawn by its middle, for there the point only swings about.
          if (mode === 'wheel') trail.record(now, base, tip);
          else trail.record(now, middle, middle);
          sword.written = mode;
        }
        sword.mode = mode;
        if (!hostile && present && phase === 'aim') aim(pose);
        if (trail.empty) continue;
        const { written } = sword;
        const how = hostile ? SOOT : written === 'wheel' ? WHEEL : written === 'regroup' ? REGROUP : HOME;
        look.life = how.life;
        look.facing = written === 'wheel' ? 0 : DRY[archetype] * TIER_SCALE[tier] * (written === 'regroup' ? REGROUP.thin : 1);
        look.strength = how.strength;
        if (!hostile) {
          look.tint = FAMILY_COLORS[archetype];
          look.fades = archetype === 'pierce' ? VIOLET : undefined;
          look.strength = Math.min(clear.light, (0.55 + TIER_GLOW[tier] * 0.14) * how.strength);
        }
        trail.expire(now, look.life);
        trail.draw(strokes, now, camera.position, look);
      }
    },
    dispose() {},
  };
}
