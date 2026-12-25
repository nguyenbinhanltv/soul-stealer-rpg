/**
 * Kiếm ảnh: one blade becomes many. Swords of light part from a thrust and
 * strike the ground around it, a swing leaves its own likeness in the air, and
 * a giant falls together with a heavy blade.
 */
import { Vector3 } from 'three';
import { TIER_SCALE } from '../../game/config';
import type { GameEvent } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { FAMILY_COLORS, formOf, TIER_GLOW } from '../palette';
import { writesInInk, type BladePose } from './blades';
import type { Kit } from './kit';
import { clamp01, easeOut, hash, rand, smooth } from './math';

type Impact = Extract<GameEvent, { type: 'bladeImpact' }>;

const TAU = Math.PI * 2;
/** Where the point of the swords of light is, before their size. */
const TIP = { pierce: 1.52, crush: 1.2 };

/**
 * How many go with a thrust, for each shape it can have; how large they are, how far out they fly and how fast they circle.
 * The second shape writes in ink instead, see thrusts.ts, so its number rests.
 */
const ESCORT = { count: [2, 4, 7], size: 0.72, radius: 0.62, spin: 7, parts: 0.16, closes: 0.34, power: 0.8, cover: 0.28 };
/** Those that come down round the place it struck. */
const RAIN = { radius: [0.5, 0.95], life: 0.5, buried: 0.22, lean: 0.34, stagger: 0.018, power: 0.95 };
/** What a swing leaves behind: one every so many metres, so there is none where it hovers. */
const ECHO = { every: 0.55, life: 0.2, power: 0.5, cover: 0.16 };
/** How large the giant grows, and how long it stands after the blow. */
const GIANT = { size: 2.3, life: 0.4, power: 0.7, cover: 0.3 };

export function createMultitude(kit: Kit): SceneSystem {
  const { ctx, clock, phantoms, blades } = kit;
  const { camera } = ctx;
  /** Where each blade last left its likeness. */
  const flying = blades.list.map((pose) => ({ pose, echoed: new Vector3() }));
  const up = new Vector3(0, 1, 0);
  const across = new Vector3();
  const lift = new Vector3();
  const grip = new Vector3();
  const along = new Vector3();
  const side = new Vector3();
  const view = new Vector3();

  /** Turns the broad side of a sword at `at` to the camera. */
  const face = (at: Vector3, direction: Vector3) => side.crossVectors(direction, view.subVectors(camera.position, at)).normalize();
  const strength = (pose: BladePose) => 0.75 + TIER_GLOW[pose.tier] * 0.13;

  const escort = (pose: BladePose, radius: number, power: number) => {
    const { direction, tier } = pose;
    const count = ESCORT.count[formOf(tier)];
    across.crossVectors(direction, Math.abs(direction.y) > 0.95 ? view.set(1, 0, 0) : up).normalize();
    lift.crossVectors(across, direction);
    for (let k = 0; k < count; k++) {
      const angle = (k / count) * TAU + clock.now * ESCORT.spin + pose.id;
      const x = Math.cos(angle);
      const y = Math.sin(angle);
      grip.copy(pose.grip).addScaledVector(across, x * radius).addScaledVector(lift, y * radius).addScaledVector(direction, 0.35 - 0.5 * hash(k + pose.id));
      // They look at the same mark, so they close in on it.
      along.copy(direction).addScaledVector(across, -x * radius * 0.16).addScaledVector(lift, -y * radius * 0.16).normalize();
      phantoms.show('pierce', grip, along, face(grip, along), TIER_SCALE[tier] * ESCORT.size, FAMILY_COLORS.pierce, power * strength(pose), ESCORT.cover * clamp01(power), 0);
    }
  };

  /** Puts `grip` where that of a giant has to be for its point to be that of the blade, and tells where its edge looks. */
  const giant = (pose: BladePose, size: number) => {
    grip.copy(pose.tip).addScaledVector(pose.direction, -TIP.crush * size);
    return face(grip, pose.direction);
  };

  const rain = (e: Impact, pose: BladePose) => {
    const count = ESCORT.count[formOf(pose.tier)];
    const size = TIER_SCALE[pose.tier] * ESCORT.size;
    const start = rand(0, TAU);
    for (let k = 0; k < count; k++) {
      const angle = start + ((k + rand(-0.2, 0.2)) / count) * TAU;
      const x = Math.sin(angle);
      const z = Math.cos(angle);
      const radius = rand(RAIN.radius[0], RAIN.radius[1]);
      along.set(-x * RAIN.lean, -1, -z * RAIN.lean).normalize();
      grip.set(e.x + x * radius, 0, e.z + z * radius).addScaledVector(along, -(TIP.pierce * size - RAIN.buried));
      const sword = phantoms.leave(clock.now + k * RAIN.stagger, RAIN.life, 'pierce', grip, along, face(grip, along), size);
      sword.tint.copy(FAMILY_COLORS[pose.archetype]);
      sword.power = RAIN.power * strength(pose);
      sword.cover = ESCORT.cover;
    }
  };

  return {
    name: 'vfx.multitude',
    onEvent(event) {
      if (event.type !== 'bladeImpact') return;
      const pose = blades.find(event.bladeId);
      if (!pose) return;
      if (writesInInk(pose)) return;
      if (event.archetype === 'pierce') rain(event, pose);
      else if (event.archetype === 'crush') {
        const size = TIER_SCALE[pose.tier] * GIANT.size;
        const broad = giant(pose, size);
        const ghost = phantoms.leave(clock.now, GIANT.life, 'crush', grip, pose.direction, broad, size);
        ghost.tint.copy(FAMILY_COLORS[pose.archetype]);
        ghost.power = GIANT.power * strength(pose);
        ghost.cover = GIANT.cover;
      }
    },
    update() {
      for (const { echoed, pose } of flying) {
        // A dragon goes with those that write in ink, see thrusts.ts.
        if (!pose.present || writesInInk(pose)) continue;
        const { archetype, direction, phase, tier, time } = pose;
        if (archetype === 'pierce') {
          if (phase === 'aim') escort(pose, ESCORT.radius * easeOut(time / ESCORT.parts), ESCORT.power * smooth(0, ESCORT.parts, time));
          else if (phase === 'flight') escort(pose, ESCORT.radius * (1 - 0.7 * smooth(0, ESCORT.closes, time)), ESCORT.power);
        } else if (archetype === 'crush') {
          // It gathers at the top and falls with the blade.
          const falling = phase === 'flight' ? smooth(-0.2, 0.85, -direction.y) : 0;
          if (falling <= 0) continue;
          const size = TIER_SCALE[tier] * (1 + (GIANT.size - 1) * falling);
          phantoms.show('crush', grip, direction, giant(pose, size), size, FAMILY_COLORS.crush, GIANT.power * falling * strength(pose), GIANT.cover * falling, 0);
        } else if (phase === 'flight' || phase === 'recall') {
          if (echoed.distanceToSquared(pose.grip) < ECHO.every ** 2) continue;
          echoed.copy(pose.grip);
          const echo = phantoms.leave(clock.now, ECHO.life, 'slash', pose.grip, direction, face(pose.grip, direction), TIER_SCALE[tier]);
          echo.tint.copy(FAMILY_COLORS.slash);
          echo.power = ECHO.power * strength(pose);
          echo.cover = ECHO.cover;
        }
      }
    },
    dispose() {},
  };
}
