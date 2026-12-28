/** The frame shared by the title, pause and results screens. */
import type { KeyboardEvent, ReactNode, Ref } from 'react';

const STEPS: Record<string, -1 | 1> = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 };

/** Arrow keys walk the buttons and fields: up and down from row to row, left and right inside a group. */
function walk(event: KeyboardEvent<HTMLElement>): void {
  const step = STEPS[event.key];
  const typing = event.target instanceof HTMLInputElement;
  if (!step || (typing && (event.key === 'ArrowLeft' || event.key === 'ArrowRight'))) return;
  event.preventDefault();
  // Skip locked skills and controls in folded sections, retaining the disclosure itself.
  const buttons = [...event.currentTarget.querySelectorAll<HTMLElement>('button:enabled, input:enabled, summary')]
    .filter(button => !button.closest('[inert]') && button.getClientRects().length > 0);
  const rowOf = (button: HTMLElement) => button.closest('[role="group"]') ?? button;
  const current = buttons.find((button) => button === document.activeElement);
  const row = current && rowOf(current);
  const inRow = buttons.filter((button) => rowOf(button) === row);

  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    if (current) inRow[inRow.indexOf(current) + step]?.focus();
    return;
  }
  const rows = [...new Set(buttons.map(rowOf))];
  const next = rows[row ? (rows.indexOf(row) + step + rows.length) % rows.length : 0];
  const candidates = buttons.filter((button) => rowOf(button) === next);
  const chosen = (button: HTMLElement) => button.ariaPressed === 'true' || (button.ariaCurrent && button.closest('.hub-groups'));
  (candidates.find(chosen) ?? candidates[0])?.focus();
}

interface MenuProps {
  className: string;
  /** Id of the heading that names the screen. */
  labelledBy: string;
  /** False while it fades out. */
  open: boolean;
  /** It interrupts a run, so nothing behind it can be used. */
  modal?: boolean;
  children: ReactNode;
  ref?: Ref<HTMLElement>;
}

export function Menu({ className, labelledBy, open, modal = false, children, ref }: MenuProps) {
  return (
    <section
      ref={ref}
      className={`menu ${className}`}
      role={modal ? 'dialog' : undefined}
      aria-modal={modal || undefined}
      aria-labelledby={labelledBy}
      tabIndex={-1}
      inert={!open}
      onKeyDown={walk}
    >
      {children}
    </section>
  );
}

/** What every menu screen is given. */
export interface MenuScreenProps<Game> {
  game: Game;
  /** False while it fades out. */
  open: boolean;
  touch: boolean;
}
