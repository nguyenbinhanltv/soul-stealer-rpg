import type { KeyboardEvent, ReactNode, Ref } from 'react';
import { buttonsOf, keymapOf, ownKey, type Asked, type Hand, type Keymap } from '../../engine/commands';
import type { PadButton } from '../../engine/gamepad';
import { nameOfKey } from '../../engine/keys';
import { useHud } from '../store';
import { PadKey } from './PadKey';

interface ButtonProps {
  children: ReactNode;
  onClick(): void;
  /** A key that does the same thing. On a gamepad that is the start button, and only for the primary one. */
  hint?: string;
  primary?: boolean;
  disabled?: boolean;
  /** Its own command is on the way. It takes no second tap, and keeps the focus for when it is through. */
  sending?: boolean;
  'aria-pressed'?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

/** A key still held from the fight must not press a button that has only just taken focus. */
function ignoreHeldKey(event: KeyboardEvent): void {
  if (event.repeat) event.preventDefault();
}

export function Button({ children, onClick, hint, primary = false, disabled, sending, ref, 'aria-pressed': pressed }: ButtonProps) {
  return (
    <button ref={ref} aria-pressed={pressed} aria-disabled={sending || undefined} disabled={disabled} type="button" className={primary ? 'button button--primary display' : 'button display'} onClick={sending ? undefined : onClick} onKeyDown={ignoreHeldKey}>
      {children}
      {hint && <KeyHint pad="start">{hint}</KeyHint>}
    </button>
  );
}

/** A key cap. */
export function Key({ children }: { children: ReactNode }) {
  return <kbd className="key">{children}</kbd>;
}

/** A key cap, or that of a gamepad's button, beside something that already has a name, so screen readers skip it. */
export function KeyHint({ children, pad }: { children: ReactNode; pad: PadButton }) {
  const brand = useHud((s) => s.pad);
  return (
    <span className="key-hint" aria-hidden="true">
      {brand ? <PadKey brand={brand} part={pad} /> : <Key>{children}</Key>}
    </span>
  );
}

/** The keys as he has them, where he fights now or somewhere else. */
export const useKeymap = (hand?: Hand): Keymap => useHud((s) => keymapOf(s.settings, hand ?? s.hand));

/** The same for something he does in a fight, with the key he has chosen for it. Not every command has a button of its own. */
export function ActionHint({ action }: { action: Asked }) {
  const map = useKeymap();
  const brand = useHud((s) => s.pad);
  const [button] = buttonsOf(map, action);
  return brand && !button ? null : <KeyHint pad={button}>{nameOfKey(ownKey(map, action))}</KeyHint>;
}
