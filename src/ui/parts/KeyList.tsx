/** The keys he fights with. He presses the one on the list, and then the one that he would rather have. */
import { useEffect, useState } from 'react';
import { ACTIONS, nameOfKey, ownKey, rebind, type Action } from '../../engine/keys';
import { useHud, type GameCommands } from '../store';
import { Key } from './Button';

const NAMES: Record<Action, string> = {
  up: 'Forward', left: 'Left', down: 'Back', right: 'Right', dash: 'Dash', volley: 'Volley', wheel: 'Blade wheel', myriad: 'Ten thousand swords',
  formation: 'Formation', slash: 'Slash', cycleTarget: 'Next target', toggleAuto: 'Auto attack on, off',
};

export function KeyList({ game }: { game: GameCommands }) {
  const keys = useHud((s) => s.settings.keys);
  const [asked, setAsked] = useState<Action | null>(null);
  const [said, setSaid] = useState('');

  useEffect(() => {
    if (!asked) return;
    const hear = (event: KeyboardEvent) => {
      // It is meant for this list alone: neither the menu nor the game may act on it.
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.repeat) return;
      if (event.code === 'Escape' || event.code === 'Tab') {
        setAsked(null);
        setSaid('');
        return;
      }
      const bound = rebind(keys, asked, event.code);
      if (!bound) {
        setSaid('That key is taken. Choose another, or Esc to keep the old one.');
        return;
      }
      game.set({ keys: bound.choice });
      setAsked(null);
      setSaid(bound.swapped ? `${NAMES[bound.swapped]} is on ${nameOfKey(ownKey(bound.choice, bound.swapped))} now.` : '');
    };
    const leave = () => setAsked(null);
    window.addEventListener('keydown', hear, { capture: true });
    window.addEventListener('pointerdown', leave);
    return () => {
      window.removeEventListener('keydown', hear, { capture: true });
      window.removeEventListener('pointerdown', leave);
    };
  }, [asked, keys, game]);

  return (
    <section className="settings__part">
      <h3 className="menu__label">Keys</h3>
      <p className="settings__hint" role="status">
        {said || 'Choose what to change, then press the key for it'}
      </p>
      <ul className="keys">
        {ACTIONS.map((action) => (
          <li key={action}>
            <button type="button" className="keys__one" aria-pressed={asked === action} onClick={() => (setSaid(''), setAsked(action))}>
              <span>{NAMES[action]}</span>
              {asked === action ? <span className="keys__ask">Press a key</span> : <Key>{nameOfKey(ownKey(keys, action))}</Key>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
