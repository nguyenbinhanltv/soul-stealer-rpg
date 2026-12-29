/** What the commands are called, and the one line that says which of them have another key than before. */
import { buttonsOf, changed, keymapOf, ownKey, secondOf, type Command, type Hand } from '../engine/commands';
import { nameOfKey } from '../engine/keys';
import type { PlainKey, Say } from '../i18n';
import { padName } from './parts/PadKey';
import { hud } from './store';

const TOWER: Partial<Record<Command, PlainKey>> = { e: 'keys.volley', r: 'keys.wheel', book: 'hub.arts', map: 'hub.map' };
const WORLD: Partial<Record<Command, PlainKey>> = {
  interact: 'keys.formationWorld',
  map: 'keys.wheelWorld',
  party: 'keys.myriadWorld',
  book: 'keys.cycleTargetWorld',
};
/** In the dictionary the names of the old layout still stand under its actions. */
export function nameOf(command: Command, hand: Hand): PlainKey {
  if (hand.ground === 'world' && command === secondOf(hand)) return 'keys.volleyWorld';
  return (hand.ground === 'tower' ? TOWER : WORLD)[command] ?? (`keys.${command}` as PlainKey);
}

const KEPT = 'hon-kiem.keys';
/** Whether this has not been told yet. From now on it has. */
function first(what: string): boolean {
  try {
    const told = (localStorage.getItem(KEPT) ?? '').split(' ');
    if (told.includes(what)) return false;
    localStorage.setItem(KEPT, [...told, what].join(' ').trim());
  } catch {
    // Without storage it would come back with every visit.
    return false;
  }
  return true;
}

/**
 * Told once for the keys and once for a gamepad, in each mode. Somebody who has never played has no habits to change,
 * so he hears nothing now or later. Empty if there is nothing to say.
 */
export function tidings(t: Say, veteran: boolean, say: (text: string) => string = (text) => text): string {
  const { settings, hand, pad } = hud.get();
  if (!first(hand.ground + (pad ? '.pad' : '')) || !veteran) return '';
  const map = keymapOf(settings, hand, true);
  return changed(settings, hand, !!pad)
    .map((command) => {
      const name = say(t(command === 'toggleAuto' ? 'glossary.auto' : nameOf(command, hand)));
      // What has no button of its own is found on the page that Select opens.
      return `${name} ${pad ? padName(pad, buttonsOf(map, command)[0] ?? 'select') : nameOfKey(ownKey(map, command))}`;
    })
    .join(' · ');
}
