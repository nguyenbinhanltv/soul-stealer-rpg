import { useState } from 'react';
import { library, remove, saveNamed } from '../../engine/loadouts';
import type { Practice } from '../../engine/practice';
import { useSaved } from '../hooks';
import type { GameCommands } from '../store';
import { Button } from './Button';

export function Loadouts({game, setup, set}: {game:GameCommands;setup:Practice;set:(value:Practice)=>void}) {
  const [rows, refresh] = useSaved(library);
  const [note, message] = useState('');
  function change(write:()=>void) {
    try { write(); refresh(library()); message('Library updated'); game.tower?.soon(); }
    catch { message('Check the name, twelve-build limit and available storage'); }
  }
  return <details onToggle={e => { if (e.currentTarget.open) refresh(library()); }}>
    <summary>Loadout library · up to 12 builds</summary>
    <p className="settings__hint">Compare practice bests across all floors. Replacing a name resets its results.</p>
    <Button onClick={() => {
      const name = prompt('Name this build (28 characters)')?.trim().slice(0,28);
      if (name && (!library().some(row => row.name === name) || confirm('Replace this build?'))) change(() => saveNamed(name,setup));
    }}>Save as</Button>
    <p role="status">{note}</p>
    {rows.map(b => <section className="settings__part" key={b.name}>
      <strong>{b.name}</strong>
      <p>{b.blade} · {b.formation} · {b.bond ?? 'No bond'}</p>
      <p>{b.attempts} sessions · Best kills {b.best} · Best parries {b.parries}</p>
      <div className="settings__line">
        <Button onClick={() => { set({...setup,blade:b.blade,formation:b.formation,bond:b.bond});message('Selected ' + b.name); }}>Equip</Button>
        <Button onClick={() => { if (confirm('Remove this build?')) change(() => remove(b)); }}>Remove</Button>
      </div>
    </section>)}
  </details>;
}
