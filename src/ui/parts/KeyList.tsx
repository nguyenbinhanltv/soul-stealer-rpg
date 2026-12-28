/** The keys he fights with. He presses the one on the list, and then the one that he would rather have. */
import { useEffect, useState } from 'react';
import { ACTIONS, nameOfKey, ownKey, rebind, type Action } from '../../engine/keys';
import type { PlainKey } from '../../i18n';
import { useT } from '../../i18n/useT';
import type { ModeId } from '../../modes';
import { useHud, type GameCommands } from '../store';
import { Key } from './Button';

/** In the open world some of them are the keys to other things. */
const BEYOND: Partial<Record<Action, PlainKey>> = {
  volley: 'keys.volleyWorld',
  wheel: 'keys.wheelWorld',
  myriad: 'keys.myriadWorld',
  formation: 'keys.formationWorld',
  cycleTarget: 'keys.cycleTargetWorld',
};

interface KeyListProps {
  mode: ModeId;
  game: Pick<GameCommands, 'set'>;
  /** Puts a name into the words of his class. */
  say?: (text: string) => string;
}

export function KeyList({ mode, game, say = (text) => text }: KeyListProps) {
  const t = useT(mode);
  const keys = useHud((s) => s.settings.keys);
  const [asked, setAsked] = useState<Action | null>(null);
  const [said, setSaid] = useState('');
  const nameOf = (action: Action) => say(t((mode !== 'tower' && BEYOND[action]) || `keys.${action}`));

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
      const bound = rebind(keys, asked, event.code);
      if (!bound) {
        setSaid(t('keys.taken'));
        return;
      }
      game.set({ keys: bound.choice });
      setAsked(null);
      setSaid(bound.swapped ? t('keys.moved', { name: nameOf(bound.swapped), key: nameOfKey(ownKey(bound.choice, bound.swapped)) }) : '');
    };
    const leave = () => setAsked(null);
    window.addEventListener('keydown', hear, { capture: true });
    window.addEventListener('pointerdown', leave);
    return () => {
      window.removeEventListener('keydown', hear, { capture: true });
      window.removeEventListener('pointerdown', leave);
    };
  }, [asked, keys, game, t]);

  return (
    <section className="settings__part keys__part">
      <h3 className="menu__label">{t('keys.title')}</h3>
      <p className="settings__hint keys__said" role="status">
        {said || t('keys.how')}
      </p>
      <ul className="keys">
        {ACTIONS.map((action) => (
          <li key={action}>
            <button type="button" className="keys__one" aria-pressed={asked === action} onClick={() => (setSaid(''), setAsked(action))}>
              <span>{nameOf(action)}</span>
              {asked === action ? <span className="keys__ask">{t('keys.ask')}</span> : <Key>{nameOfKey(ownKey(keys, action))}</Key>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
