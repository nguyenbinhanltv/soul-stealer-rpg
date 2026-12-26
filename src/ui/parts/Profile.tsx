import { useRef, useState } from 'react';
import { RULES } from 'virtual:rules';
import { portable, importProfile, MAX_FILE } from '../../storage/portable';
import { Button } from './Button';

export function Profile() {
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');
  function save() {
    try {
      const a = document.createElement('a');
      a.download = 'hon-kiem-profile.json';
      a.href = URL.createObjectURL(new Blob([portable()], { type: 'application/json' }));
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch { setMessage('Browser storage is unavailable.'); }
  }
  async function load(input: HTMLInputElement) {
    const chosen = input.files?.[0];
    input.value = '';
    if (!chosen || !confirm('Replace saved progress and settings from this backup and reload? Incompatible checkpoints will be skipped.')) return;
    try {
      if (chosen.size > MAX_FILE) throw Error();
      await importProfile(await chosen.text(),RULES);
      location.reload();
    } catch { setMessage('Cannot restore this file. Check storage, format and checkpoint rules.'); }
  }
  return <section className="settings__part">
    <h3 className="menu__label">Local profile</h3>
    <p className="settings__hint">V2 includes settings, records, Boss Rush best, mastery, weekly progress, replay history, compatible checkpoint and named builds. Leaderboard identity stays on this device.</p>
    <div className="settings__line">
      <Button onClick={save}>Save backup</Button>
      <Button onClick={() => file.current?.click()}>Restore backup</Button>
      <input hidden type="file" accept=".json" ref={file} onChange={e => void load(e.currentTarget)} />
    </div>
    <p role="status">{message}</p>
  </section>;
}
