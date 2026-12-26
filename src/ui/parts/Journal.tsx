import { useState } from 'react';
import { RULES } from 'virtual:rules';
import { weekly } from '../../engine/weekly';
import { checkpoint } from '../../engine/checkpoint';
import { journal, titleFor } from '../../engine/history';
import type { GameCommands } from '../store';
import { Button } from './Button';

export function Journal({ game }: { game: GameCommands }) {
  const [{ entries, mastery }] = useState(journal);
  const [week] = useState(() => weekly());
  const [saved] = useState(() => checkpoint(RULES));
  return <section className="settings__part">
    <h3 className="menu__label">Offline journey</h3>
    <p className="settings__hint">Unranked. Saves on wave entry or pause for this rules version, up to an hour.</p>
    <div className="settings__line">
      <Button onClick={() => { if (!saved || confirm('Replace the offline checkpoint?')) game.localRun(false); }}>New offline run</Button>
      {saved && <Button onClick={() => game.localRun(true)}>Continue wave {saved.wave}</Button>}
    </div>
    <h3 className="menu__label">Weekly challenge</h3>
    <p>{week.earned ? '◆ Complete' : week.goal.title} · {Math.floor(week.progress)} / {week.goal.target}</p>
    <p>Streak · {week.streak} days · {week.medals.length} weekly seals</p>
    <p>{week.days.map((played, i) => (played ? '● ' : '○ ') + 'MTWTFSS'[i]).join('  ')}</p>
    <p className="settings__hint">Normal and daily runs only. A new challenge every Monday UTC. Personal progress stays on this device.</p>
    <h3 className="menu__label">Blade mastery</h3>
    <p className="settings__hint">Earn new seals at 50, 250 and 1,000 damaging blade hits. Seals give no combat bonus.</p>
    {Object.entries(mastery).map(([family, hits]) => <p className="settings__label" key={family}>{family} · {titleFor(hits)} · {hits}</p>)}
    <h3 className="menu__label">Run journal</h3>
    {!entries.length && <p className="settings__hint">Your last ten runs will appear here. Practice and duels are separate.</p>}
    {entries.map((run, i) => <details key={i}>
      <summary>Wave {String(run.wave)} · {run.points} points · {new Date(run.at).toLocaleDateString()}</summary>
      <p>{String(run.time)} s · {String(run.kills)} defeated · {Math.round(run.taken)} damage taken</p>
      <p>{run.downfall ? 'Last hit · ' + run.downfall.by + ' · most damage · ' + run.downfall.worst : 'Retired'}</p>
      <p>{run.details.blades.map(([name,tier]) => name + ' ' + tier).join(' · ')}</p>
      <p>{Object.entries(run.details.blessings ?? {}).map(([name,level]) => name + ' ×' + level).join(' · ')}</p>
      {run.rules === RULES && run.tape ? <Button onClick={() => game.watch(run)}>Watch replay</Button> :
        <p className="settings__hint">Summary only · old rules or recording unavailable</p>}
    </details>)}
  </section>;
}
