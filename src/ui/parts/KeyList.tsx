/** The keys he fights with. He presses the one on the list, and then the one that he would rather have. */
import { useEffect, useState } from 'react';
import { choose, groundOf, keymapOf, ownKey, TOWER, WORLD, type Command } from '../../engine/commands';
import { nameOfKey } from '../../engine/keys';
import { useT } from '../../i18n/useT';
import type { ModeId } from '../../modes';
import { nameOf } from '../habits';
import { useHud, type GameCommands } from '../store';
import { Key, useKeymap } from './Button';

interface KeyListProps {
  mode: ModeId;
  game: Pick<GameCommands, 'set'>;
  /** Puts a name into the words of his class. */
  say?: (text: string) => string;
}

export function KeyList({ mode, game, say = (text) => text }: KeyListProps) {
  const t = useT(mode);
  const settings = useHud((s) => s.settings);
  const now = useHud((s) => s.hand);
  const hand = now.ground === groundOf(mode) ? now : mode === 'tower' ? TOWER : WORLD;
  const map = useKeymap(hand);
  const [asked, setAsked] = useState<Command | null>(null);
  const [said, setSaid] = useState('');
  const called = (command: Command) => say(t(nameOf(command, hand)));

  useEffect(() => {
    if (!asked) return;
    const hear = (event: KeyboardEvent) => {
      const dropped = event.code === 'Escape' || event.code === 'Tab';
      // A gamepad walks the page with keys that nobody pressed. They are none to choose, so he goes on from here.
      if (!event.isTrusted && !dropped) {
        setAsked(null);
        setSaid('');
        return;
      }
      // It is meant for this list alone: neither the menu nor the game may act on it.
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.repeat) return;
      if (dropped) {
        setAsked(null);
        setSaid('');
        return;
      }
      const bound = choose(settings, hand, asked, event.code);
      if (!bound) {
        setSaid(t('keys.taken'));
        return;
      }
      game.set(bound.change);
      setAsked(null);
      const { swapped } = bound;
      // A slot that is still empty has moved out of the way without a word.
      setSaid(swapped && map.offered.includes(swapped) ? t('keys.moved', { name: called(swapped), key: nameOfKey(ownKey(keymapOf({ ...settings, ...bound.change }, { ...hand }), swapped)) }) : '');
    };
    const leave = () => setAsked(null);
    window.addEventListener('keydown', hear, { capture: true });
    window.addEventListener('pointerdown', leave);
    return () => {
      window.removeEventListener('keydown', hear, { capture: true });
      window.removeEventListener('pointerdown', leave);
    };
  }, [asked, settings, hand, map, game, t]);

  return (
    <section className="settings__part keys__part">
      <h3 className="menu__label">{t('keys.title')}</h3>
      <p className="settings__hint keys__said" role="status">
        {said || t('keys.how')}
      </p>
      <ul className="keys">
        {map.offered.map((command) => (
          <li key={command}>
            <button type="button" className="keys__one" aria-pressed={asked === command} onClick={() => (setSaid(''), setAsked(command))}>
              <span>{called(command)}</span>
              {asked === command ? <span className="keys__ask">{t('keys.ask')}</span> : <Key>{nameOfKey(ownKey(map, command))}</Key>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
