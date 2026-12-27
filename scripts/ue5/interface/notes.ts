/** Presentation for native events. Keep the lifetimes, grouping, names and typography of Banners. */
import { BIOME_NAMES, BLADES, BLESSINGS, BLESSING_ORDER, CRESCENT, DIPPER, FORMATIONS, FORMATION_ORDER, INTENT, LEVIN, MYRIAD, ORDEAL, PARRY, POINT, STILL, TEMPER, TOLL, WHEEL } from '../../../src/game/config';
import { rankAt, roman } from '../../../src/ui/format';
import { hud, type HudBanner } from '../../../src/ui/store';

let next = 0, claws = 0, volleys = 0, trials = 0;
const told = new Set<string>();
export function resetHints() {
  claws = volleys = trials = 0;
  told.clear();
}
function show(kind: HudBanner['kind'], title: string, sub: string, once = false) {
  if (once && told.has(title)) return;
  if (once) told.add(title);
  hud.set({ banner: { id: ++next, kind, title, sub } });
}

export function signal(type: string, value = 0, tier = 0) {
  switch (type) {
    case 'returned': return show('formation', 'Kiếm Trận', 'Your blades know three formations', true);
    case 'formation': {
      const layout = FORMATIONS[FORMATION_ORDER[value]];
      if (!layout) return;
      told.add('Kiếm Trận');
      return show('formation', layout.name, layout.rule);
    }
    case 'offer': return show('offer', 'Three lotuses open', 'Stand in one to take its blessing', true);
    case 'blessing': {
      const gift = BLESSINGS[BLESSING_ORDER[value]];
      if (!gift) return;
      return show('blessing', tier > 1 ? gift.name + ' ' + roman(tier) : gift.name, tier > 1 ? gift.again : gift.first);
    }
    case 'temper': return show('temper', TEMPER.name, 'Every wave you survive makes you stronger', true);
    case 'ordeal': return show('ordeal', ORDEAL.name, trials++ === 0 ?
      'Heaven tries you. Dash clear, or slash as it falls' : value + ' bolts for ' + rankAt(tier).name);
    case 'caught': return show('counter', LEVIN.name, 'Your blades hold the bolt: their next blows are thunder', true);
    case 'passed': return show('temper', 'Vượt Kiếp', value === tier ?
      'You took every bolt: tempered once more' : 'Not a bolt has touched you: tempered once more');
    case 'wave': return show('wave', 'Wave ' + value, BIOME_NAMES[hud.get().biome].meaning);
    case 'toll': return show('toll', TOLL.name, 'Strike the great bell: all who hear it reel', true);
    case 'claw':
      if (++claws === 5) show('turned', PARRY.name, 'Slash as the ring closes, and the blow turns aside', true);
      return;
    case 'volley':
      if (++volleys === 4) show('point', POINT.name, 'Hold the volley: every blade gets a foe of its own', true);
      return;
    case 'edge': return show('edge', CRESCENT.name, 'The katana is full of souls: its third cut lets them fly', true);
    case 'wheel': return show('wheel', WHEEL.name, 'Fervor can turn the blades into a wheel', true);
    case 'still': return show('still', STILL.name, 'A dodge at the last moment stills the pond', true);
    case 'turned': return show('turned', DIPPER.name, 'Slash as fire reaches you, and it flies back', true);
    case 'myriad': return show('myriad', MYRIAD.name, MYRIAD.meaning);
    case 'mark': told.add(POINT.name); return;
    case 'intent': return show('myriad', INTENT.name, 'Your sword intent is full: call the ten thousand swords', true);
    case 'rank': {
      const { name, meaning } = rankAt(value);
      return show('rank', name, meaning);
    }
    case 'merge':
    case 'blade': {
      const blade = BLADES[(['slash', 'pierce', 'crush'] as const)[value]];
      if (!blade) return;
      if (type === 'merge') show('merge', blade.name + ' ' + roman(tier), 'Two blades became one');
      else show('blade', blade.name, blade.meaning + ' joins the fan');
    }
  }
}
