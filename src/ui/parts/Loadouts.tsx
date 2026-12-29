import { useState } from 'react';
import { library, remove, saveNamed } from '../../engine/loadouts';
import type { Practice } from '../../engine/practice';
import { useT } from '../../i18n/useT';
import { useSaved } from '../hooks';
import type { GameCommands } from '../store';
import { Button } from './Button';

export function Loadouts({game, setup, set}: {game:GameCommands;setup:Practice;set:(value:Practice)=>void}) {
  const t = useT('tower');
  const [rows, refresh] = useSaved(library);
  const [note, message] = useState('');
  function change(write:()=>void) {
    try { write(); refresh(library()); message(t('practice.updated')); game.tower?.soon(); }
    catch { message(t('practice.refused')); }
  }
  return <details onToggle={e => { if (e.currentTarget.open) refresh(library()); }}>
    <summary>{t('practice.library')}</summary>
    <p className="settings__hint">{t('practice.libraryText')}</p>
    <Button onClick={() => {
      const name = prompt(t('practice.nameIt'))?.trim().slice(0,28);
      if (name && (!library().some(row => row.name === name) || confirm(t('practice.replaceIt')))) change(() => saveNamed(name,setup));
    }}>{t('practice.saveAs')}</Button>
    <p role="status">{note}</p>
    {rows.map(b => <section className="settings__part" key={b.name}>
      <strong>{b.name}</strong>
      <p>{t(`short.${b.blade}`)} · {t(`short.${b.formation ?? 'peacock'}`)} · {t(b.bond ? `short.${b.bond}` : 'practice.noBond')}</p>
      <p>{t('practice.sessions', { all: b.attempts, kills: b.best, parries: b.parries })}</p>
      <div className="settings__line">
        <Button onClick={() => { set({...setup,blade:b.blade,formation:b.formation,bond:b.bond});message(t('practice.selected', { name: b.name })); }}>{t('practice.equip')}</Button>
        <Button onClick={() => { if (confirm(t('practice.removeIt'))) change(() => remove(b)); }}>{t('practice.remove')}</Button>
      </div>
    </section>)}
  </details>;
}
