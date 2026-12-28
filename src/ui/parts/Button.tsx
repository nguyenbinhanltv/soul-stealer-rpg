import type { KeyboardEvent, ReactNode, Ref } from 'react';
import type { PadButton } from '../../engine/gamepad';
import { nameOfKey, ownKey, type Action } from '../../engine/keys';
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

/** The same for something he does in a fight, with the key he has chosen for it. */
export function ActionHint({ action, pad }: { action: Action; pad: PadButton }) {
  const keys = useHud((s) => s.settings.keys);
  return <KeyHint pad={pad}>{nameOfKey(ownKey(keys, action))}</KeyHint>;
}
