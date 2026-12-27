import { useEffect, useState } from 'react';
import { useMediaQuery } from '../hooks';

/** A short, non-interactive hint. No overlay or simulated canvas rotation. */
export function RotateTip({ vi = false, hidden = false }) {
  const portrait = useMediaQuery('(pointer: coarse) and (orientation: portrait) and (max-width: 600px)');
  const [visible, show] = useState(false);
  useEffect(() => {
    if (!portrait) {
      show(false);
      return;
    }
    const start = window.setTimeout(() => show(true), 450);
    const end = window.setTimeout(() => show(false), 4800);
    return () => {
      clearTimeout(start);
      clearTimeout(end);
    };
  }, [portrait]);
  if (hidden || !portrait || !visible) return null;
  return (
    <p className="rotate-tip" role="status" lang={vi ? 'vi' : 'en'}>
      <svg aria-hidden="true" viewBox="0 0 28 24" className="icon">
        <rect x="2" y="9" width="24" height="13" rx="2" />
        <path d="M22.5 15v1M5 6C8 .5 15 .5 19 5.5M15 5.5h4v-4" />
      </svg>
      {vi ? 'Xoay ngang để chơi' : 'Rotate to landscape'}
    </p>
  );
}
