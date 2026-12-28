import { useEffect, useState } from 'react';
import { Button } from './Button';

/** Longer than any answer takes that is still coming. */
const PATIENCE = 4000;

/** Stands in for a book that is still on its way. When it does not come, it says so and asks for it again. */
export function Opening({ what, ask }: { what: string; ask(): void }) {
  const [late, wait] = useState(false);
  useEffect(() => {
    if (late) return;
    const timer = setTimeout(() => wait(true), PATIENCE);
    return () => clearTimeout(timer);
  }, [late]);
  return (
    <>
      <p role="status">{late ? 'Chưa mở được ' + what + '. Mạng chậm hoặc bến đang bận.' : 'Đang mở ' + what + '…'}</p>
      {late && (
        <Button
          onClick={() => {
            wait(false);
            ask();
          }}
        >
          Thử lại
        </Button>
      )}
    </>
  );
}
