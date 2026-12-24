/**
 * The sword formation: dark ink behind the fan or on the ground under the wings,
 * on which the steel stands out, and a drum of light that flares up there when blades leave,
 * come home or become one. Under the bell the drum lies on the ground and stays,
 * for there it opens ring by ring until the bell can take another blow.
 */
import { Color } from 'three';
import { bellRested } from '../../game/formation';
import type { FormationId, FormationState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { lightOf } from '../palette';
import type { Kit } from './kit';
import { COLORS } from './shading';
import { Wash } from './wash';

/** Height of whatever lies on the ground, and how brightly the drum glows while the bell rests. */
const GROUND = 0.05;
const TIRED = 0.5;
/** Metres, how far behind his back it stands, how far it leans back, and how brightly it glows at rest. */
const DRUMS: Record<FormationId, { radius: number; behind: number; lean: number; rest: number; cover: number }> = {
  peacock: { radius: 1.05, behind: 0.1, lean: 0, rest: 0, cover: 0.1 },
  bell: { radius: 1.75, behind: 0, lean: Math.PI / 2, rest: 0.42, cover: 0.3 },
  geese: { radius: 0.75, behind: 0.16, lean: 0.35, rest: 0, cover: 0.12 },
};
/** The ink: its radius and height, how far behind him its middle is, half the angle it covers, how dense it is, and the light on its hem. The bell needs none, there is a drum under it. */
const INKS: Record<Exclude<FormationId, 'bell'>, { radius: number; height: number; behind: number; half: number; cover: number; hem: number }> = {
  peacock: { radius: 2.3, height: 1.28, behind: 0.54, half: 1.7, cover: 0.66, hem: 0.12 },
  geese: { radius: 2.5, height: GROUND, behind: 0.1, half: 2.2, cover: 0.7, hem: 0.1 },
};
/** How much a flare fades per second, and how brightly each occasion lights it. */
const FADE = 2.4;
const FLARE = { launch: 0.5, home: 0.22, merge: 0.8, gauge: 0.5, change: 0.45, ready: 1 };
/** Radians per second at rest, and how many more at the height of a flare. */
const TURN = 0.16;
const RUSH = 1.5;
/** It follows the fan as something light. */
const FOLLOW = 9;
/** How fast it opens and closes, and how fast it folds up when it is wanted elsewhere. */
const OPENS = 4;
const FOLDS = 14;

export function createFormation({ ctx, clock, seals, uniforms }: Kit): SceneSystem {
  const { anchors, stages } = ctx;
  const stage = stages.own;
  const wash = new Wash(ctx, uniforms);
  const tint = new Color().copy(COLORS.soul);
  const wanted = new Color();
  let flare = 0;
  let open = 0;
  /** How much of the ink there is: it runs in when blades come home, and goes with them. */
  let inked = 0;
  let turn = 0;
  let yaw = 0;
  let shown: FormationId = 'peacock';
  const flash = (power: number) => {
    flare = Math.max(flare, power);
  };

  const drum = (alpha: number, formation: FormationState) => {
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
    const power = rest * breath + flare;
    if (power < 0.02) return;
    const { x, y, z } = anchors.back;
    const heading = shown === 'peacock' ? stage.yaw : yaw;
    seals.show(x - Math.sin(heading) * behind, y, z - Math.cos(heading) * behind, size, heading, lean + (shown === 'peacock' ? stage.lean : 0), turn, open, tint, power * open, cover * open * Math.min(1, power * 2));
  };

  return {
    name: 'vfx.formation',
    onEvent(event) {
      switch (event.type) {
        case 'runStart':
          open = inked = 0;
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
      let home = 0;
      let rests = 0;
      for (const { phase: at } of blades) {
        if (at === 'orbit') rests++;
        if (at === 'orbit' || at === 'aim') home++;
      }
      const dead = phase === 'dead' || player.action === 'dead';
      const moving = shown !== formation.id;
      const there = dead || moving || volley.phase === 'wheel' ? 0 : flare > 0.08 || home > 0 ? 1 : 0;
      open += (there - open) * (1 - Math.exp(-(moving ? FOLDS : OPENS) * dt));
      if (moving && open < 0.04) shown = formation.id;
      tint.lerp(lightOf(blades, 0.15, wanted), 1 - Math.exp(-3 * dt));
      inked += ((dead || blades.length === 0 ? 0 : rests / blades.length) - inked) * (1 - Math.exp(-(rests < home ? FOLDS : OPENS) * dt));
      if (open >= 0.01) drum(alpha, formation);
      const { x, z } = anchors.root;
      for (const id of ['peacock', 'geese'] as const) {
        const drawn = inked * stage.mix[id] * (1 - stage.thinned);
        if (drawn < 0.01) continue;
        const { behind, cover, half, height, hem, radius } = INKS[id];
        const upright = id === 'peacock';
        const heading = upright ? stage.yaw : yaw;
        wash.show(x - Math.sin(heading) * behind, height, z - Math.cos(heading) * behind, radius, heading, upright ? stage.lean : Math.PI / 2, half, drawn, tint, hem + 0.5 * flare, cover);
      }
      wash.flush();
    },
    dispose() {
      wash.dispose();
    },
  };
}
