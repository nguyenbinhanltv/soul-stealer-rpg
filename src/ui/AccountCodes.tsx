import { useState } from 'react';
import { useT } from '../i18n/useT';
import { Button } from './parts/Button';

/** A new set of recovery codes. Nobody can show them again, not even the server. */
export function AccountCodes({ codes }: { codes: string[] }) {
  const t = useT('world');
  const [said, say] = useState<'copied' | 'copyByHand'>();
  async function copy() {
    try {
      await navigator.clipboard.writeText(codes.join('\n'));
      say('copied');
    } catch {
      say('copyByHand');
    }
  }
  return (
    <>
      <ol className="world-codes" translate="no">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ol>
      <Button onClick={() => void copy()}>{t(said === 'copied' ? 'account.copied' : 'account.copy')}</Button>
      {said === 'copyByHand' && <p role="alert">{t('account.copyByHand')}</p>}
    </>
  );
}
