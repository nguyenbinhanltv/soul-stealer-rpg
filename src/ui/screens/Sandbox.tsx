import { useRef, useState } from 'react';
import { School } from '../parts/School';
import { schoolEnabled } from '../../storage/school';
import { RULES } from 'virtual:rules';
import { encode,decode } from '../../engine/challenge';
import { Loadouts } from '../parts/Loadouts';
import { readPlan, savePlan, type Practice } from '../../engine/practice';
import { BLESSINGS, BONDS, FORMATIONS, FORMATION_ORDER, RELICS, BIOME_NAMES, BIOME_ORDER } from '../../game/config';
import { useT } from '../../i18n/useT';
import { useFocusWhen } from '../hooks';
import { Button } from '../parts/Button';
import { Choice } from '../parts/Choice';
import { useHud, type GameCommands } from '../store';
import { Menu, type MenuScreenProps } from './Menu';

const option = (value: string, name = value) => ({ value, name, content: name });
const waves = ['1', '3', '5', '10', '15', '20'].map((wave) => option(wave));
const seasons = BIOME_ORDER.map((id) => option(id, BIOME_NAMES[id].meaning));
const blades = [option('standard', 'None'), option('slash', 'Slash'), option('pierce', 'Pierce'), option('crush', 'Crush')];
const protection = [option('safe', 'Invincible'), option('normal', 'Normal')];

export function Sandbox({ game, open, touch }: MenuScreenProps<GameCommands>) {
  const t = useT('tower');
  const school = schoolEnabled();
  const begin = useRef<HTMLButtonElement>(null);
  useFocusWhen(open, begin);
  const biome = useHud(s => s.biome);
  const [setup, set] = useState<Practice>({ biome, wave: 1, safe: true, blade: 'standard' });
  const [code,write]=useState('');
  const [status,say]=useState('');
  const [message, notify] = useState('');
  const bond = setup.bond && BONDS[setup.bond];
  const relic = setup.blade !== 'standard' && RELICS[setup.blade];
  const rows = [
    { label: 'Season', options: seasons, value: setup.biome, change: (id: string) => set({ ...setup, biome: id as Practice['biome'] }) },
    { label: 'Starting floor', options: waves, value: String(setup.wave), change: (id: string) => set({ ...setup, wave: Number(id), pattern: undefined }) },
    { label: 'Warden drill · floor 5', options: [option('none','Off'), option('cleave','Cleave'), option('leap','Leap'), option('barrage','Barrage')], value: setup.pattern ?? 'none', change: (id: string) => set({ ...setup, wave: id === 'none' ? setup.wave : 5, pattern: id === 'none' ? undefined : id as Practice['pattern'] }) },
    { label: 'Extra tier V blade', options: blades, value: setup.blade, change: (id: string) => set({ ...setup, blade: id as Practice['blade'] }) },
    { label: 'Dash direction', options: [option('live', 'When moving'), option('hold', 'When pressed')], value: setup.holdDash ? 'hold' : 'live', change: (id: string) => set({ ...setup, holdDash: id === 'hold' }) },
    { label: 'Benchmark', options: [option('normal', 'Frame time'), option('gpu', 'GPU timing')], value: setup.diagnostics ? 'gpu' : 'normal', change: (id: string) => set({ ...setup, diagnostics: id === 'gpu' }) },
    { label: 'Sword arts', options: [option('off','Off'),option('on','On')], value: setup.arts ? 'on':'off', change: (id: string) => set({ ...setup, arts: id === 'on' }) },
    { label: 'Formation', options: FORMATION_ORDER.map(id => option(id, FORMATIONS[id].meaning)), value: setup.formation ?? 'peacock', change: (id: string) => set({ ...setup, formation: id as Practice['formation'] }) },
    { label: 'Blessing bond', options: [option('none','No bond'), ...Object.keys(BONDS).map(id => option(id))], value: setup.bond ?? 'none', change: (id: string) => set({ ...setup, bond: id === 'none' ? undefined : id as Practice['bond'] }) },
    { label: 'Damage', options: protection, value: setup.safe ? 'safe' : 'normal', change: (id: string) => set({ ...setup, safe: id === 'safe' }) },
  ];
  return (
    <Menu className="settings sandbox" labelledBy="practice-title" open={open} modal>
      <div className="settings__sheet">
        <h2 id="practice-title" className="menu__title display">Sandbox</h2>
        <div className="settings__list" tabIndex={0}>
          <section className="settings__part">
            <p className="settings__label">Practice without changing your records or rank. Every fifth floor brings a boss.</p>
            {school && <button type="button" className="school-link" onClick={() => {
              const title = document.getElementById('school-title');
              const control = title?.parentElement?.querySelector('summary') ?? title;
              control?.focus({ preventScroll: true });
              title?.scrollIntoView({ block: 'start' });
            }}>Sword School · Skills &amp; progression ↓</button>}
          </section>
          <section className="settings__part">
            {rows.map(({ label, options, value, change }) => (
              <div className="settings__line" key={label}>
                <p className="settings__label">{label}</p>
                <Choice label={label} className="choice--words" options={options} value={value} onChange={change} />
              </div>
            ))}
          </section>
          <section className="settings__part">
            <h3 className="menu__label">Build codex</h3>
            {setup.arts && <p>Switch when idle or running. Edge +25% cuts, −20% counters. Guard −15% cuts, +50% counters. Chain three parries within 4s each. Perfect dodges leave a decoy.</p>}
            <p>{FORMATIONS[setup.formation ?? 'peacock'].rule}</p>
            {bond && <p>{bond.pair.map(id => BLESSINGS[id].meaning).join(' + ')} · {bond.effect}</p>}
            {relic && <p>{relic.name} · {relic.rule}</p>}
            <div className="settings__line">
              <Button onClick={() => notify(savePlan(setup) ? 'Saved blade, formation and bond' : 'Storage unavailable')}>Save build</Button>
              <Button onClick={() => { const plan = readPlan(); set({ ...setup, ...plan }); notify(plan.blade ? 'Build ready' : 'No saved build'); }}>Load build</Button>
            </div>
            <p role="status">{message}</p>
            <Loadouts game={game} setup={setup} set={set}/>
          </section>
          {school && <School game={game} biome={setup.biome} />}
          <section className="settings__part">
            <h3 className="menu__label">Viễn Chinh Tứ Quý</h3>
            <p>One life across four seasons. Follow the shrine path to heal or challenge a lord and carry a blessing. Local time and flawless seal.</p>
            <Button onClick={()=>game.startRush('expedition')}>Start expedition</Button>
          </section>
          <section className="settings__part">
            <h3 className="menu__label">Thập Quan · Boss Rush</h3>
            <p className="settings__hint">Ten gates, one life. Fixed duel blades, normal damage and 20% healing after each win. Times stay on this device.</p>
            <Button onClick={() => game.startRush()}>Start Boss Rush</Button>
            <p>Separate records for each rule</p>
            <div className="settings__line">
              <Button onClick={()=>game.startRush('attrition')}>Attrition · no gate healing</Button>
              <Button onClick={()=>game.startRush('glass')}>Glass · half HP, +50% power</Button>
            </div>
          </section>
          <section className="settings__part">
            <h3 className="menu__label">Community challenge · local</h3>
            <p>Share your current setup and a new seed. Same game version required.</p>
            <input aria-label="Challenge code" style={{width:'100%',userSelect:'text'}} maxLength={96} value={code} onChange={e=>{write(e.target.value);say('');}} onFocus={e=>e.target.select()}/>
            <div className="settings__line">
              <Button onClick={()=>{write(encode({...setup,seed:1+Math.floor(Math.random()*65535)},RULES));say('Join to play this code');}}>Make code</Button>
              <Button onClick={async()=>{try{await navigator.clipboard.writeText(code);say('Copied');} catch {say('Select and copy the code above');}}}>Copy</Button>
              <Button onClick={()=>{ const p=decode(code,RULES); if(p)game.practice(p);else say('Invalid code or different rules'); }}>Join code</Button>
            </div>
            <p role="status">{status}</p>
          </section>
          <section className="settings__part">
            <h3 className="menu__label">Device benchmark</h3>
            <p>Fixed movement and attacks for 1,800 ticks. Compare with the last run at this viewport and quality. Export from pause.</p>
            <div className="settings__line">{[3,5,20].map(wave=><Button key={wave} onClick={()=>game.practice({wave,blade:'standard',biome:'spring',safe:true,diagnostics:true,benchmark:true})}>Floor {wave}</Button>)}</div>
          </section>
          <p className="settings__hint">Pause to export JSON. GPU timing may slow the game and needs browser support.</p>
        </div>
        <div className="settings__foot">
          <Button ref={begin} primary onClick={() => game.practice(setup)}>Practice</Button>
          <Button hint={touch ? undefined : 'Esc'} onClick={() => game.showSandbox(false)}>{t('common.back')}</Button>
        </div>
      </div>
    </Menu>
  );
}

export function PracticeResult({ game }: { game: GameCommands }) {
  const note = useHud(s=>s.benchNote);
  const sample = useHud(s => s.sample);
  const practice = useHud(s => s.practice);
  const result = useHud(s => s.schoolResult);
  const paused = useHud(s => s.screen === 'paused');
  if (!practice || !sample) return null;
  if (practice.school) return (
    <p className="practice-result">
      {result ? <>
        {paused ? 'On exit' : 'Earned'} · +{result.gained} XP · Floor {result.wave} · {result.kills} kills
        <br />{result.finishers} finishers · {result.cancels} cancels · {result.perfects} perfect defenses
        <br />{result.flanks} flank hits · {result.breaks} poise breaks
      </> : 'Progress could not be saved. Check local storage.'}
    </p>
  );
  return (
    <p className="practice-result">
      {practice.benchmark && <>{note ?? 'Benchmark in progress'}<br/></>}
      Sandbox · {practice.safe ? 'Invincible' : sample.hits + ' hits'} · {sample.frames} frames
      <br />
      {sample.fps ?? '–'} FPS · {sample.low === null ? '1% low after 100 frames' : sample.low + ' FPS 1% low · ' + sample.p99ms + ' ms p99'}
      {practice.pattern && <><br />{practice.pattern} · {sample.reactions}/{sample.warnings} responses · mean {sample.reactionMs ?? '–'} ms</>}
      <br />Parry · {sample.parries} contacts / {sample.attempts} timed presses
      <br />{sample.feedback || 'Tap slash in the final 280 ms before a marked blow.'}
      <br />{sample.droppedTicks} dropped ticks · <button type="button" onClick={() => game.exportBenchmark()}>Export JSON</button>
    </p>
  );
}
