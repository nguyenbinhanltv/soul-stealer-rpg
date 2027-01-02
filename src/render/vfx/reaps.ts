/** The rival calls his blades home: each comes along its strip as one broad stroke of ink with an edge of bone in it. Only then is there one blade more in his hand. */
import { Color } from 'three';
import { FANG } from '../../game/enemies/fangs';
import type { GameEvent, SimState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { createHand } from './crafts/lines';
import type { Kit } from './kit';
import { whose } from './pool';
import { COLORS } from './shading';
import { STROKE } from './strokes';

const BONE = new Color(0.86, 0.79, 0.62);
/** Metres: half the width of the ink and of the edge in it, how far before his hand it ends, and the shortest way that is worth a stroke. */
const INK = { half: 0.62, edge: 0.13, short: 0.7, least: 1.6 };
/** Seconds until it has dried away; the edge goes first. */
const DRIES = { ink: 0.95, edge: 0.55 };
/** The blade is quicker at the end than at the beginning, and the ink must not run ahead of the blow. */
const RUNS = FANG.home * 0.6;

export function createReaps(kit: Kit): SceneSystem {
  const hand = createHand(kit, 20);

  const home = (event: Extract<GameEvent, { type: 'fangRecall' }>, { rival }: Readonly<SimState>) => {
    whose.own = false;
    // They have only just set off, so where they are is where they stood.
    for (const { phase, x, z } of rival?.blades ?? []) {
      const long = Math.hypot(event.x - x, event.z - z);
      if (phase !== 'recall' || long < INK.least) continue;
      const share = 1 - INK.short / long;
      const to = { tx: x + (event.x - x) * share, tz: z + (event.z - z) * share };
      hand.write(STROKE.sweep, x, z, INK.half, RUNS, DRIES.ink, { ...to, tint: COLORS.hostile, strength: 0.16, cools: 12 });
      hand.write(STROKE.line, x, z, INK.edge, RUNS, DRIES.edge, { ...to, tint: BONE, strength: 1.5, cools: 0.6 });
    }
    whose.own = true;
  };

  return {
    name: 'vfx.reaps',
    onEvent(event, sim) {
      if (event.type === 'fangRecall') home(event, sim);
    },
    update() {
      hand.draw();
    },
    dispose() {},
  };
}
