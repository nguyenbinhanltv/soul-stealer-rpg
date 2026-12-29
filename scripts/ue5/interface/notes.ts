/** Tells of native events with the words, the lifetimes and the grouping that the web game has. */
import { BLESSING_ORDER, FORMATION_ORDER } from '../../../src/game/config';
import { Hints, notices, type Notice } from '../../../src/ui/notices';
import { hud } from '../../../src/ui/store';

const FAMILIES = ['slash', 'pierce', 'crush'] as const;
let next = 0, claws = 0, volleys = 0, trials = 0;
const hints = new Hints();
export function resetHints() {
  claws = volleys = trials = 0;
  hints.clear();
}
function show(notice: Notice | null) {
  if (notice) hud.set({ banner: { id: ++next, ...notice } });
}

export function signal(type: string, value = 0, tier = 0) {
  switch (type) {
    case 'returned': return show(hints.give('formations'));
    case 'formation': {
      const layout = FORMATION_ORDER[value];
      if (!layout) return;
      hints.skip('formations');
      return show(notices.formation(layout));
    }
    case 'offer': return show(hints.give('offer'));
    case 'blessing': {
      const gift = BLESSING_ORDER[value];
      return gift && show(notices.blessing(gift, tier));
    }
    case 'temper': return show(hints.give('temper'));
    case 'ordeal': return show(notices.ordeal(trials++ === 0, value, tier));
    case 'caught': return show(hints.give('bolt'));
    case 'passed': return show(notices.passed(value === tier));
    case 'wave': return show(notices.floor(value, hud.get().biome));
    case 'toll': return show(hints.give('toll'));
    case 'claw':
      if (++claws === 5) show(hints.give('turned'));
      return;
    case 'volley':
      if (++volleys === 4) show(hints.give('point'));
      return;
    case 'edge': return show(hints.give('edge'));
    case 'wheel': return show(hints.give('wheel'));
    case 'still': return show(hints.give('still'));
    case 'turned': return show(hints.give('fire'));
    case 'myriad': return show(notices.myriad());
    case 'mark': return hints.skip('point');
    case 'intent': return show(hints.give('intent'));
    case 'rank': return show(notices.rank(value));
    case 'merge':
    case 'blade': {
      const family = FAMILIES[value];
      if (family) show(type === 'merge' ? notices.forged(family, tier, false) : notices.blade(family));
    }
  }
}
