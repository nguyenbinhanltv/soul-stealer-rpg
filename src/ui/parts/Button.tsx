import type { KeyboardEvent, ReactNode, Ref } from 'react';

interface ButtonProps {
  children: ReactNode;
  onClick(): void;
  /** A key that does the same thing. */
  hint?: string;
  primary?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

/** A key still held from the fight must not press a button that has only just taken focus. */
function ignoreHeldKey(event: KeyboardEvent): void {
  if (event.repeat) event.preventDefault();
}

export function Button({ children, onClick, hint, primary = false, ref }: ButtonProps) {
  return (
    <button ref={ref} type="button" className={primary ? 'button button--primary display' : 'button display'} onClick={onClick} onKeyDown={ignoreHeldKey}>
      {children}
      {hint && <KeyHint>{hint}</KeyHint>}
    </button>
  );
}

/** A key cap. */
export function Key({ children }: { children: ReactNode }) {
  return <kbd className="key">{children}</kbd>;
}

/** A key cap beside something that already has a name, so screen readers skip it. */
export function KeyHint({ children }: { children: ReactNode }) {
  return (
    <span className="key-hint" aria-hidden="true">
      <Key>{children}</Key>
    </span>
  );
}
