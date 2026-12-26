import { useState } from 'react';
import { Button } from '../parts/Button';
import { useHud, type GameCommands } from '../store';

export function Replay({ game }: { game: GameCommands }) {
  const [filter,setFilter]=useState('All');
  const view = useHud(s => s.replay);
  const note = useHud(s => s.checkpointNote);
  if (!view) return <section className="replay-bar">{note}<Button onClick={() => game.toTitle()}>Cancel</Button></section>;
  const { tick, length, rate, seeking } = view;
  return <section className="replay-bar" aria-label="Replay">
    <details style={{width:'100%'}}>
      <summary>Combat analysis · last 256 events seen</summary>
      <select aria-label="Filter events" value={filter} onChange={e=>setFilter(e.target.value)}>
        {['All','Damage','Input','Technique'].map(f=><option key={f}>{f}</option>)}
      </select>
      <div style={{maxHeight:'28vh',overflowY:'auto'}}>
        {view.marks.filter(m=>filter==='All'||m.category===filter).reverse().map((m,i)=>
          <div key={i}><Button onClick={()=>{ game.speed(0); game.seek(Math.max(0,m.tick-30)); }}>
            {(m.tick/60).toFixed(2)}s · {m.category} · {m.text} · seek −0.5s
          </Button></div>)}
      </div>
    </details>
    <span>{seeking ? 'Seeking' : 'Replay'} · {(tick / 60).toFixed(1)} / {(length / 60).toFixed(1)} s</span>
    <input aria-label="Replay time" type="range" min="0" max={length} value={tick} onChange={e => game.seek(Number(e.target.value))} />
    <Button onClick={() => game.speed(rate ? 0 : 1)}>{rate ? 'Pause' : 'Play'}</Button>
    <Button onClick={() => game.speed(0.25)}>¼×</Button>
    <Button onClick={() => game.seek(Math.max(0, length - 300))}>Last 5s</Button>
    <Button onClick={() => game.toTitle()}>Exit</Button>
  </section>;
}
