import { useRef, useState } from 'react';
import { RULES } from 'virtual:rules';
import { portable, importProfile, MAX_FILE } from '../../storage/portable';
import { useT } from '../../i18n/useT';
import { Button } from './Button';

export function Profile() {
  const t = useT('tower');
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');
  function save() {
    try {
      const a = document.createElement('a');
      a.download = 'hon-kiem-profile.json';
      a.href = URL.createObjectURL(new Blob([portable()], { type: 'application/json' }));
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch { setMessage(t('journal.noStorage')); }
  }
  async function load(input: HTMLInputElement) {
    const chosen = input.files?.[0];
    input.value = '';
    if (!chosen || !confirm(t('journal.profileAsk'))) return;
    try {
      if (chosen.size > MAX_FILE) throw Error();
      await importProfile(await chosen.text(),RULES);
      location.reload();
    } catch { setMessage(t('journal.noRestore')); }
  }
  return <section className="settings__part">
    <h3 className="menu__label">{t('journal.profile')}</h3>
    <p className="settings__hint">{t('journal.profileText')}</p>
    <div className="settings__line">
      <Button onClick={save}>{t('journal.save')}</Button>
      <Button onClick={() => file.current?.click()}>{t('journal.restore')}</Button>
      <input hidden type="file" accept=".json" ref={file} onChange={e => void load(e.currentTarget)} />
    </div>
    <p role="status">{message}</p>
  </section>;
}
