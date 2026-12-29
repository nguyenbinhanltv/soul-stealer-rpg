import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { Frame } from '../../world/protocol';
import { useT } from '../../i18n/useT';
import { Button } from './Button';

interface ConfirmProps {
  /** What the button does, in the words of the page. */
  label: string;
  /** Only where the answer has to name what is kept. Everywhere else "no" is the same word. */
  cancel?: string;
  /** What it costs or changes. */
  children: ReactNode;
  /** An earlier command is still on its way. */
  busy?: boolean;
  onConfirm(): void;
  onCancel(): void;
}

/** The place under the list of a sheet, where its question stands. */
export const Foot = createContext<HTMLElement | null>(null);

/**
 * Asks before something is spent, changed or lost. The price and both answers stand at the foot of the sheet, where
 * nothing scrolls them away. What they are about stays in the list, with a gap where its button was.
 */
export function Confirm({
  label,
  cancel,
  children,
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmProps) {
  const t = useT('world');
  const foot = useContext(Foot);
  const gap = useRef<HTMLSpanElement>(null);
  const safe = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // The button that asked is gone, and the keyboard goes on from the answer that costs nothing.
    safe.current?.focus({ preventScroll: true });
    // The list is shorter now, and again when a phone is turned. What is asked about is read above the gap.
    const show = () => {
      const at = gap.current;
      (at?.closest('.world-recipe') ?? at?.previousElementSibling)?.scrollIntoView({ block: 'nearest' });
      at?.scrollIntoView({ block: 'nearest' });
    };
    show();
    addEventListener('resize', show);
    return () => removeEventListener('resize', show);
  }, []);
  const question = (
    <div className="world-confirm">
      <div className="world-confirm__price">{children}</div>
      <div className="world-row">
        <Button primary disabled={busy} onClick={onConfirm}>
          {busy ? t('hub.sending') : label}
        </Button>
        <Button ref={safe} onClick={onCancel}>
          {cancel ?? t('common.back')}
        </Button>
      </div>
    </div>
  );
  return (
    <>
      <span className="world-asked" ref={gap} />
      {foot ? createPortal(question, foot) : question}
    </>
  );
}

type Life = Pick<Frame, 'combat' | 'dead'>;
const none = { asked: '', under: '' };
/** What a question is asked under. It stands only while this stays the same. */
export const under = (f: Life, about?: unknown) => JSON.stringify([!!f.combat, !!f.dead, about ?? null]);

/**
 * What waits for its second tap, and how to ask it. A fight, a death or a change of what the question is about takes
 * it back. `about` names that state for a question: the revision of its lot, its price, the grade of its piece.
 * Whoever passes `busy` calls `sent` with the answer: the question then stays, locked, until the command is through.
 */
export function useAsk(f: Life, about: (asked: string) => unknown = () => null, busy = false) {
  const [now, put] = useState(none),
    waiting = useRef(false);
  const stands = !now.asked || now.under === under(f, about(now.asked));
  useLayoutEffect(() => {
    if (!stands) put(none);
  }, [stands]);
  // A page that was covered by another one comes back without its question. A fight may have passed meanwhile.
  useLayoutEffect(() => put(none), []);
  useLayoutEffect(() => {
    if (!waiting.current || busy) return;
    waiting.current = false;
    put(none);
  });
  const ask = (asked: string) => put(asked ? { asked, under: under(f, about(asked)) } : none);
  const sent = () => {
    waiting.current = !!now.asked;
  };
  return [stands ? now.asked : '', ask, sent] as const;
}
