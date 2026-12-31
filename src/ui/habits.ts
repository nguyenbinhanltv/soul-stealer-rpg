/** What the commands are called, and the one line that says which of them have another key than before. */
import { buttonsOf, changed, keymapOf, ownKey, secondOf, type Command, type Hand } from '../engine/commands';
import { nameOfKey } from '../engine/keys';
import { flags } from '../flags';
import type { PlainKey, Say } from '../i18n';
import type { Slot } from '../slots';
import { looks } from './crafts';
import { padName } from './parts/PadKey';
import { hud } from './store';

const TOWER: Partial<Record<Command, PlainKey>> = { q: 'keys.thrust', e: 'keys.volley', r: 'keys.wheel', book: 'hub.arts', map: 'hub.map' };
const WORLD: Partial<Record<Command, PlainKey>> = {
  interact: 'keys.formationWorld',
  map: 'keys.wheelWorld',
  party: 'keys.myriadWorld',
  book: 'keys.cycleTargetWorld',
};
/** In the dictionary the names of the old layout still stand under its actions. With the switch every calling has its own
 * name for the skill it has had from the start. */
export function nameOf(command: Command, hand: Hand): PlainKey {
  // Somebody with all of his skills knows each of them by its name.
  const skill = hand.calling && hand.slots.length > 1 ? looks[hand.calling].slots[command as Slot] : undefined;
  if (skill) return skill;
  if (hand.ground === 'world' && command === secondOf(hand)) return flags.keys && hand.calling ? `keys.${hand.calling}Skill` : 'keys.volleyWorld';
  if (hand.ground === 'world' && command === 'book' && hand.calling && hand.calling !== 'sword') return `keys.cycleTargetWorld_${hand.calling}`;
  // His blow has the name that stands on its button, in either mode.
  if (command === 'slash' && hand.calling && hand.calling !== 'sword') return `keys.slash_${hand.calling}`;
  return (hand.ground === 'tower' ? TOWER : WORLD)[command] ?? (`keys.${command}` as PlainKey);
}

const KEPT = 'hon-kiem.keys';
const known = (): string[] => (localStorage.getItem(KEPT) ?? '').split(' ').filter(Boolean);
function learn(what: string): void {
  const told = known();
  if (!told.includes(what)) localStorage.setItem(KEPT, [...told, what].join(' '));
}
/** Without storage it would come back with every visit, so then he counts as told. */
function first(what: string, veteran: boolean): boolean {
  try {
    if (known().includes(what)) return false;
    // Somebody who has never played has no habits to change, now or later.
    if (!veteran) learn(what);
    return veteran;
  } catch {
    return false;
  }
}

export interface Tidings {
  title(t: Say): string;
  line(t: Say): string;
  /** Only then does it never come again: when he has had the time to read it. */
  read(): void;
}
/** Told once for the keys, once for a gamepad and once for the thumbs, in each mode. Nothing if there is nothing to say. */
export function tidings(veteran: boolean, thumbs = false): Tidings | null {
  const { settings, hand, pad } = hud.get(),
    what = hand.ground + (pad ? '.pad' : thumbs ? '.touch' : '');
  if (!first(what, veteran)) return null;
  const read = () => learn(what);
  if (thumbs && !pad) {
    // Whoever came into the tower later has had these places from the start.
    if (hand.ground === 'tower' && hand.calling) return null;
    // Every button says what it is, so it is enough to know where those two went.
    const lines = (t: Say) => [t('keys.touch', { cut: t(nameOf('slash', hand)) }), ...(hand.ground === 'world' ? [t('keys.touchMap')] : [])];
    return { title: (t) => t('keys.changedTouch'), line: (t) => lines(t).join(' · '), read };
  }
  const map = keymapOf(settings, hand, true),
    others = changed(settings, hand, !!pad);
  if (!others.length) return null;
  return {
    title: (t) => t(pad ? 'keys.changedPad' : 'keys.changed'),
    line: (t) =>
      others
        .map((command) => {
          const name = t(command === 'toggleAuto' ? 'glossary.auto' : nameOf(command, hand));
          // What has no button of its own is found on the page that Select opens.
          return `${name} ${pad ? padName(pad, buttonsOf(map, command)[0] ?? 'select') : nameOfKey(ownKey(map, command))}`;
        })
        .join(' · '),
    read,
  };
}
