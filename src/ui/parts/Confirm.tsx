import { useEffect, useRef, type ReactNode } from 'react';
import { Button } from './Button';

interface ConfirmProps {
  /** What the button does, in the words of the page. */
  label: string;
  cancel?: string;
  /** What it costs or changes. */
  children: ReactNode;
  /** An earlier command is still on its way. */
  busy?: boolean;
  onConfirm(): void;
  onCancel(): void;
}

/** Asks before something is spent, changed or lost. The price and both answers come into view together. */
export function Confirm({ label, cancel = 'Để sau', children, busy = false, onConfirm, onCancel }: ConfirmProps) {
  const box = useRef<HTMLDivElement>(null);
  const safe = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // The button that asked is gone, and the keyboard goes on from the answer that costs nothing.
    safe.current?.focus({ preventScroll: true });
    box.current?.scrollIntoView({ block: 'nearest' });
    safe.current?.scrollIntoView({ block: 'nearest' });
  }, []);
  return (
    <div className="world-confirm" ref={box}>
      {children}
      <div className="world-row">
        <Button primary disabled={busy} onClick={onConfirm}>
          {busy ? 'Đang gửi…' : label}
        </Button>
        <Button ref={safe} onClick={onCancel}>
          {cancel}
        </Button>
      </div>
    </div>
  );
}
