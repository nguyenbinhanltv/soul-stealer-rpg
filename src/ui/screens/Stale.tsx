import { useRef } from 'react';
import { languageOf } from '../../i18n';
import { useT } from '../../i18n/useT';
import { useFocusWhen } from '../hooks';
import { Button } from '../parts/Button';

/** After a release the old files are gone, and a page from before cannot fetch the ones it had not opened yet. */
export function Stale() {
  const t = useT('world');
  const reload = useRef<HTMLButtonElement>(null);
  useFocusWhen(true, reload);
  return (
    <div className="failure" role="alert" lang={languageOf('world')}>
      <h1 className="failure__title display">{t('carried.stale')}</h1>
      <p className="failure__message">{t('carried.staleHint')}</p>
      <Button ref={reload} primary onClick={() => location.reload()}>
        {t('carried.reload')}
      </Button>
    </div>
  );
}
