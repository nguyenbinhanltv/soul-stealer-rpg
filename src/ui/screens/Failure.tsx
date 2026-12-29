import { useRef } from 'react';
import { useT } from '../../i18n/useT';
import { useFocusWhen } from '../hooks';
import { inWords } from '../notices';
import { Button } from '../parts/Button';
import { useHud } from '../store';

export function Failure() {
  const t = useT('tower');
  const message = useHud((s) => s.error);
  const reload = useRef<HTMLButtonElement>(null);
  useFocusWhen(true, reload);
  return (
    <div className="failure" role="alert">
      <h1 className="failure__title display">{t('carried.failed')}</h1>
      <p className="failure__message">{message ? inWords(t, message) : t('carried.failedHint')}</p>
      <Button ref={reload} primary onClick={() => location.reload()}>
        {t('carried.reload')}
      </Button>
    </div>
  );
}
