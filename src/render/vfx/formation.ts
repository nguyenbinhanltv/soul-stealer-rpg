/**
 * The sword formation: a drum of light behind the fan or between the wings, and
 * on the ground under the bell, where it opens ring by ring until the bell can
 * take another blow. A breath at rest, it flares when blades leave, come home
 * or become one.
 */
import { Color } from 'three';
import { bellRested } from '../../game/formation';
import type { FormationId } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { TIER_COLORS } from '../palette';
import type { Kit } from './kit';
import { COLORS } from './shading';

/** Metres, how far behind his back it stands, how far it leans back, and how brightly it glows at rest. */
const DRUMS: Record<FormationId, { radius: number; behind: number; lean: number; rest: number; cover: number }> = {
  peacock: { radius: 0.98, behind: 0.24, lean: 0.2, rest: 0.13, cover: 0.1 },
  bell: { radius: 1.75, behind: 0, lean: Math.PI / 2, rest: 0.42, cover: 0.3 },
  geese: { radius: 0.6, behind: 0.16, lean: 0.35, rest: 0.2, cover: 0.12 },
};
/** Height of the one that lies on the ground, and how brightly it glows while the bell rests. */
const GROUND = 0.05;
const TIRED = 0.5;
/** How much a flare fades per second, and how brightly each occasion lights it. */
const FADE = 2.4;
const FLARE = { launch: 0.9, home: 0.4, merge: 1.2, gauge: 0.8, change: 0.7, ready: 1.1 };
/** Radians per second at rest, and how many more at the height of a flare. */
const TURN = 0.16;
const RUSH = 1.5;
/** It follows the fan as something light. */
const FOLLOW = 9;
/** How fast it opens and closes, and how fast it folds up when it is wanted elsewhere. */
const OPENS = 4;
const FOLDS = 14;

export function createFormation({ ctx, clock, seals }: Kit): SceneSystem {
  const { anchors } = ctx;
  const tint = new Color().copy(COLORS.soul);
  const wanted = new Color();
  let flare = 0;
  let open = 0;
  let turn = 0;
  let yaw = 0;
  let shown: FormationId = 'peacock';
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
        case 'formation':
          flash(FLARE.change);
          break;
        case 'bellReady':
          flash(FLARE.ready);
          break;
        default:
      }
    },
    update({ alpha }, { blades, formation, phase, player, volley }) {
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
      const moving = shown !== formation.id;
      const there = dead || moving || volley.phase === 'wheel' ? 0 : flare > 0.08 || home > 0 ? 1 : 0;
      open += (there - open) * (1 - Math.exp(-(moving ? FOLDS : OPENS) * dt));
      if (moving && open < 0.04) shown = formation.id;
      tint.lerp(wanted.copy(TIER_COLORS[best]).lerp(COLORS.soul, best === 1 ? 0.6 : 0.15), 1 - Math.exp(-3 * dt));
      if (open < 0.01) return;
      const { radius, behind, lean, rest, cover } = DRUMS[shown];
      const breath = 1 + 0.2 * Math.sin(clock.now * 1.55);
      const size = radius * (1 + 0.1 * flare);
      if (shown === 'bell') {
        const { x, z } = anchors.root;
        const rested = bellRested(formation);
        const power = rest * breath * (rested < 1 ? TIRED : 1) + flare * 0.5;
        seals.show(x, GROUND, z, size, formation.pturn + (formation.turn - formation.pturn) * alpha, lean, turn, open * (0.25 + 0.75 * rested), tint, power * open, cover * open);
        return;
      }
      const { x, y, z } = anchors.back;
      const power = rest * breath + flare;
      seals.show(x - Math.sin(yaw) * behind, y, z - Math.cos(yaw) * behind, size, yaw, lean, turn, open, tint, power * open, cover * open * Math.min(1, power * 2));
    },
    dispose() {},
  };
}
