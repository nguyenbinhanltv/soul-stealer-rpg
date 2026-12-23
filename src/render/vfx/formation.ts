/** The sword formation: a drum of light behind the fan. A breath at rest, it flares when blades leave, come home or become one. */
import { Color } from 'three';
import type { SceneSystem } from '../contracts';
import { TIER_COLORS } from '../palette';
import type { Kit } from './kit';
import { COLORS } from './shading';

/** Metres, and how far behind the fan it stands. */
const RADIUS = 0.98;
const BEHIND = 0.24;
/** It leans back with the fan. */
const LEAN = 0.2;
const REST = 0.13;
/** How much a flare fades per second, and how brightly each occasion lights it. */
const FADE = 2.4;
const FLARE = { launch: 0.9, home: 0.4, merge: 1.2, gauge: 0.8 };
/** Radians per second at rest, and how many more at the height of a flare. */
const TURN = 0.16;
const RUSH = 1.5;
/** It follows the fan as something light. */
const FOLLOW = 9;

export function createFormation({ ctx, clock, seals }: Kit): SceneSystem {
  const { anchors } = ctx;
  const tint = new Color().copy(COLORS.soul);
  const wanted = new Color();
  let flare = 0;
  let open = 0;
  let turn = 0;
  let yaw = 0;
  const flash = (power: number) => {
    flare = Math.max(flare, power);
  };

  return {
    name: 'vfx.formation',
    onEvent(event) {
      switch (event.type) {
        case 'runStart':
          open = 0;
          break;
        case 'volleyLaunch':
        case 'wheelRelease':
          flash(FLARE.launch);
          break;
        case 'bladeReturn':
          flash(FLARE.home);
          break;
        case 'bladeMerged':
          flash(FLARE.merge);
          break;
        case 'gaugeFull':
          flash(FLARE.gauge);
          break;
        default:
      }
    },
    update(_frame, { blades, phase, player, volley }) {
      const { dt } = clock;
      flare *= Math.exp(-FADE * dt);
      turn += (TURN + RUSH * flare) * dt;
      yaw += Math.atan2(Math.sin(player.facing - yaw), Math.cos(player.facing - yaw)) * (1 - Math.exp(-FOLLOW * dt));
      // It takes the colour of the best blade, and is there for as long as any of them is at home.
      let best = 1;
      let home = 0;
      for (const { phase: at, tier } of blades) {
        best = Math.max(best, tier);
        if (at === 'orbit' || at === 'aim') home++;
      }
      const dead = phase === 'dead' || player.action === 'dead';
      const there = dead || volley.phase === 'wheel' ? 0 : Math.max(flare > 0.08 ? 1 : 0, home > 0 ? 1 : 0);
      open += (there - open) * (1 - Math.exp(-4 * dt));
      tint.lerp(wanted.copy(TIER_COLORS[best]).lerp(COLORS.soul, best === 1 ? 0.6 : 0.15), 1 - Math.exp(-3 * dt));
      if (open < 0.01) return;
      const { x, y, z } = anchors.back;
      const breath = 1 + 0.2 * Math.sin(clock.now * 1.55);
      const power = REST * breath + flare;
      seals.show(x - Math.sin(yaw) * BEHIND, y, z - Math.cos(yaw) * BEHIND, RADIUS * (1 + 0.1 * flare), yaw, LEAN, turn, open, tint, power * open, 0.10 * open * Math.min(1, power * 2));
    },
    dispose() {},
  };
}
