import { useState } from 'react';
import { compatible } from '../../storage/compat';
import { RULES } from 'virtual:rules';
import { favourite, weekly } from '../../engine/weekly';
import { checkpoint } from '../../engine/checkpoint';
import { journal, titleFor } from '../../engine/history';
import type { GameCommands } from '../store';
import { Button } from './Button';

import { paths, pages } from '../../engine/manual';
export function Journal({ game }: { game: GameCommands }) {
  const [book] = useState(pages);
  const [{ entries, mastery }] = useState(journal);
  const best=entries.filter(e=>e.tape && compatible(e.rules,RULES)).sort((a,b)=>b.points-a.points||b.wave-a.wave)[0];
  const [week, refresh] = useState(() => weekly());
  const { current, previous } = week;
  const delta = (value:number, last:number) => previous.runs ? ' (' + (value>last ? '+' : '') + (value-last) + ')' : '';
  const [slot,select] = useState(0);
  const [saves] = useState(()=>[0,1,2].map(i=>[checkpoint(RULES,false,i),checkpoint(RULES,true,i)]));
  const [saved,older]=saves[slot];
  return <section className="settings__part">
    <h3 className="menu__label">Offline journey</h3>
    <div role="group" aria-label="Save Vault" className="settings__line">
      {saves.map(([current,last],i)=><Button key={i} aria-pressed={i===slot} onClick={()=>select(i)}>
        {i===slot?'◆ ':''}Slot {i+1} · {current || last ? 'Floor '+(current??last)!.wave : 'Empty'}
      </Button>)}
    </div>
    {older && <Button onClick={()=>{if(confirm('Restore the previous save in this slot?'))game.localRun(true,true,slot)}}>Previous · floor {older.wave} · {Math.floor(older.ticks/60)} s</Button>}
    <p className="settings__hint">Unranked. Saves on entering a floor or on pause for this rules version, up to an hour.</p>
    <div className="settings__line">
      <Button onClick={() => { if ((!saved && !older) || confirm('Replace the offline checkpoint?')) game.localRun(false,false,slot); }}>New offline run</Button>
      {saved && <Button onClick={() => game.localRun(true,false,slot)}>Continue floor {saved.wave}</Button>}
    </div>
    <h3 className="menu__label">Weekly challenge</h3>
    <p>{week.earned ? '◆ Complete' : week.goal.title} · {Math.floor(week.progress)} / {week.goal.target}</p>
    <p>Streak · {week.streak} days · {week.medals.length} weekly seals</p>
    <p>{week.days.map((played, i) => (played ? '● ' : '○ ') + 'MTWTFSS'[i]).join('  ')}</p>
    <p className="settings__hint">Normal and daily runs only. A new challenge every Monday UTC. Personal progress stays on this device.</p>
    <h3 className="menu__label">Kiếm Phổ · Weekly recap</h3>
    <p>{current.runs} runs · Best floor {current.wave}{delta(current.wave,previous.wave)}</p>
    <p>Parries {current.parries}{delta(current.parries,previous.parries)} · Bosses {current.bosses}{delta(current.bosses,previous.bosses)}</p>
    <p>Most blade hits · {favourite(current)}</p>
    <p className="settings__hint">{previous.runs ? 'Changes compare this week with last week.' : 'Finish runs in consecutive weeks to see changes.'}</p>
    <p>{current.parries>=week.target && '◆ '}Personal parry goal · {current.parries} / {week.target}</p>
    <div className="settings__line" role="group" aria-label="Weekly parry goal">
      {[10,25,50,100].map(goal => <Button key={goal} aria-pressed={goal===week.target}
        onClick={()=>refresh(weekly(Date.now(),undefined,0,undefined,goal))}>{goal}</Button>)}
    </div>
    {!week.saved && <p role="status">Storage unavailable. Goal applies to this view only.</p>}
    <h3 className="menu__label">Kiếm Phổ Kỹ Năng · {book[3] ? '◆ Jade Sword' : 'Skill seals'}</h3>
    {paths.map(([name,skill,goal],i)=><p key={name} className="settings__label">
      {book[i]===goal?'◆':'◇'} {name} · {skill} · {i===3 && paths.slice(0,3).some((p,j)=>book[j]<p[2])?'Unlock all three seals first':book[i]+'/'+goal}
    </p>)}
    <h3 className="menu__label">Blade mastery</h3>
    <p className="settings__hint">Earn new seals at 50, 250 and 1,000 damaging blade hits. Seals give no combat bonus.</p>
    {Object.entries(mastery).map(([family, hits]) => <p className="settings__label" key={family}>{family} · {titleFor(hits)} · {hits}</p>)}
    <h3 className="menu__label">Run journal</h3>
    {best && <Button onClick={()=>game.raceGhost(best)}>Race Ghost · {best.points} pts · unranked</Button>}
    {!entries.length && <p className="settings__hint">Your last ten runs will appear here. Practice and duels are separate.</p>}
    {entries.map((run, i) => <details key={i}>
      <summary>Floor {String(run.wave)} · {run.points} points · {new Date(run.at).toLocaleDateString()}</summary>
      <p>{String(run.time)} s · {String(run.kills)} defeated · {Math.round(run.taken)} damage taken</p>
      <p>{run.downfall ? 'Last hit · ' + run.downfall.by + ' · most damage · ' + run.downfall.worst : 'Retired'}</p>
      <p>{run.details.blades.map(([name,tier]) => name + ' ' + tier).join(' · ')}</p>
      <p>{Object.entries(run.details.blessings ?? {}).map(([name,level]) => name + ' ×' + level).join(' · ')}</p>
      {compatible(run.rules,RULES) && run.tape ? <Button onClick={() => game.watch(run)}>Watch replay</Button> :
        <p className="settings__hint">Summary only · old rules or recording unavailable</p>}
    </details>)}
  </section>;
}
