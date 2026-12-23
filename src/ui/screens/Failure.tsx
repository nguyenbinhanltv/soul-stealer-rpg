import { useRef } from 'react';
import { useFocusWhen } from '../hooks';
import { Button } from '../parts/Button';
import { useHud } from '../store';

export function Failure() {
  const message = useHud((s) => s.error);
  const reload = useRef<HTMLButtonElement>(null);
  useFocusWhen(true, reload);
  return (
    <div className="failure" role="alert">
      <h1 className="failure__title display">Something went wrong</h1>
      <p className="failure__message">{message ?? 'The game stopped for an unknown reason.'}</p>
      <Button ref={reload} primary onClick={() => location.reload()}>
        Reload
      </Button>
    </div>
  );
}
