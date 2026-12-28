import { useState } from 'react';
import { accountText as text } from './accountText';
import { Button } from './parts/Button';

/** A new set of recovery codes. Nobody can show them again, not even the server. */
export function AccountCodes({ codes }: { codes: string[] }) {
  const [said, say] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(codes.join('\n'));
      say(text.copied);
    } catch {
      say(text.copyByHand);
    }
  }
  return (
    <>
      <ol className="world-codes" translate="no">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ol>
      <Button onClick={() => void copy()}>{said === text.copied ? said : text.copy}</Button>
      {said && said !== text.copied && <p role="alert">{said}</p>}
    </>
  );
}
