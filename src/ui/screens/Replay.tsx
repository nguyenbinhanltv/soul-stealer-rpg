import { useState } from 'react';
import type { Marker } from '../../engine/replayIndex';
import type { Say } from '../../i18n';
import { pointed } from '../format';
import { inWords } from '../notices';
import { Button } from '../parts/Button';
import { vowNames } from '../parts/vows';
import { useHud, type GameCommands } from '../store';
import { useVoice } from '../voice';

const FILTERS = ['All', 'Damage', 'Input', 'Technique'] as const;

const told = (t: Say, m: Marker) => (m.category === 'Damage' ? t('run.harm', { damage: m.damage, foe: t(`short.${m.by}`) }) : t(`run.${m.act}`));

export function Replay({ game }: { game: GameCommands }) {
  const t = useVoice();
  const [filter,setFilter]=useState<string>('All');
  const view = useHud(s => s.replay);
  const note = useHud(s => s.checkpointNote);
  const vows = useHud(s => s.sworn);
  if (!view) return <section className="replay-bar">{inWords(t, note)}<Button onClick={() => game.toTitle()}>{t('run.cancel')}</Button></section>;
  const { tick, length, rate, seeking } = view;
  return <section className="replay-bar" aria-label={t('run.replay')}>
    <details className="replay-bar__marks">
      <summary>{t('run.analysis')}</summary>
      <select aria-label={t('run.filter')} value={filter} onChange={e=>setFilter(e.target.value)}>
        {FILTERS.map(f=><option key={f} value={f}>{t(f === 'All' ? 'run.all' : `run.${f}`)}</option>)}
      </select>
      <div className="replay-bar__list">
        {view.marks.filter(m=>filter==='All'||m.category===filter).reverse().map((m,i)=>
          <div key={i}><Button onClick={()=>{ game.speed(0); game.seek(Math.max(0,m.tick-30)); }}>
            {t('run.markAt', { seconds: pointed(t, (m.tick/60).toFixed(2)), category: t(`run.${m.category}`), text: told(t, m) })}
          </Button></div>)}
      </div>
    </details>
    <span>{t('run.replayAt', { state: t(seeking ? 'run.seeking' : 'run.replay'), now: pointed(t, (tick / 60).toFixed(1)), all: pointed(t, (length / 60).toFixed(1)) })}</span>
    {vows.length > 0 && <span className="oath__takes">{`${t('glossary.vowed')}: ${vowNames(vows)}`}</span>}
    <input aria-label={t('run.replayTime')} type="range" min="0" max={length} value={tick} onChange={e => game.seek(Number(e.target.value))} />
    <Button onClick={() => game.speed(rate ? 0 : 1)}>{t(rate ? 'run.pause' : 'run.play')}</Button>
    <Button onClick={() => game.speed(0.25)}>¼×</Button>
    <Button onClick={() => game.seek(Math.max(0, length - 300))}>{t('run.lastFive')}</Button>
    <Button onClick={() => game.toTitle()}>{t('run.exit')}</Button>
  </section>;
}
