/**
 * How the works of the four workshops come down. Their warnings are in workshops/signs.ts, and the rules send no event for the blow
 * itself: it has fallen when a cast is gone whose time had come. Whatever was stopped before that leaves nothing.
 */
import type { Cast, Move, Site, Workshop } from '../../../game/workshops/types';
import type { SceneSystem } from '../../contracts';
import type { Kit } from '../kit';
import { whose } from '../pool';
import { createDrums } from './drums';
import { createKiln } from './kiln';
import { createHand } from './lines';
import { createPaper } from './paper';
import { createTheatre } from './theatre';

/** `kept`: the ronin has done what was asked of them, and the blow is theirs. */
type Works = Partial<Record<Move, (c: Cast, kept: boolean, shop: Readonly<Workshop>) => void>>;
/** Ticks that a sign of the rules is shown for, and how many of them may have gone before a picture is drawn. */
const SIGN = { lasts: 24, late: 4 };

export function createCrafts(kit: Kit): SceneSystem {
  const hand = createHand(kit);
  const works: Partial<Record<Site, Works>> = { paper: createPaper(kit, hand), kiln: createKiln(kit, hand), puppet: createTheatre(kit, hand), drum: createDrums(kit, hand) };
  // Who is on the way, and when each of them is due: the rules wipe that as soon as it has fallen.
  let known: Cast[] = [];
  let fresh: Cast[] = [];
  const due = new Map<number, number>();
  let hour = 0;
  const forget = () => {
    known.length = 0;
    due.clear();
  };

  return {
    name: 'vfx.crafts',
    update(_frame, sim) {
      const shop = sim.workshop;
      if (!shop?.site) return forget();
      // Somebody has gone back, or up: nothing of before has anything to do with now.
      if (shop.clock < hour) forget();
      hour = shop.clock;
      const here = works[shop.site];
      const kept = shop.effect?.type === 'stamp' && shop.effect.until >= hour + SIGN.lasts - SIGN.late;
      for (const cast of known) {
        if (shop.casts.includes(cast)) continue;
        if (here && hour >= (due.get(cast.id) ?? Infinity)) {
          whose.own = false;
          here[cast.move]?.(cast, kept, shop);
          whose.own = true;
        }
        due.delete(cast.id);
      }
      fresh.length = 0;
      for (const cast of shop.casts) {
        fresh.push(cast);
        due.set(cast.id, cast.due);
      }
      [known, fresh] = [fresh, known];
      hand.draw();
    },
    dispose: forget,
  };
}
