import { useRef, useState } from 'react';
import type { Practice } from '../../engine/practice';
import { BIOME_NAMES, BIOME_ORDER } from '../../game/config';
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
  const begin = useRef<HTMLButtonElement>(null);
  useFocusWhen(open, begin);
  const biome = useHud(s => s.biome);
  const [setup, set] = useState<Practice>({ biome, wave: 1, safe: true, blade: 'standard' });
  const rows = [
    { label: 'Season', options: seasons, value: setup.biome, change: (id: string) => set({ ...setup, biome: id as Practice['biome'] }) },
    { label: 'Starting wave', options: waves, value: String(setup.wave), change: (id: string) => set({ ...setup, wave: Number(id) }) },
    { label: 'Extra tier V blade', options: blades, value: setup.blade, change: (id: string) => set({ ...setup, blade: id as Practice['blade'] }) },
    { label: 'Dash direction', options: [option('live', 'When moving'), option('hold', 'When pressed')], value: setup.holdDash ? 'hold' : 'live', change: (id: string) => set({ ...setup, holdDash: id === 'hold' }) },
    { label: 'Benchmark', options: [option('normal', 'Frame time'), option('gpu', 'GPU timing')], value: setup.diagnostics ? 'gpu' : 'normal', change: (id: string) => set({ ...setup, diagnostics: id === 'gpu' }) },
    { label: 'Damage', options: protection, value: setup.safe ? 'safe' : 'normal', change: (id: string) => set({ ...setup, safe: id === 'safe' }) },
  ];
  return (
    <Menu className="settings sandbox" labelledBy="practice-title" open={open} modal>
      <div className="settings__sheet">
        <h2 id="practice-title" className="menu__title display">Sandbox</h2>
        <div className="settings__list" tabIndex={0}>
          <section className="settings__part">
            <p className="settings__label">Practice without changing your records or rank. Every fifth wave brings a boss.</p>
          </section>
          <section className="settings__part">
            {rows.map(({ label, options, value, change }) => (
              <div className="settings__line" key={label}>
                <p className="settings__label">{label}</p>
                <Choice label={label} className="choice--words" options={options} value={value} onChange={change} />
              </div>
            ))}
          </section>
          <p className="settings__hint">Pause to export JSON. GPU timing may slow the game and needs browser support.</p>
        </div>
        <div className="settings__foot">
          <Button ref={begin} primary onClick={() => game.practice(setup)}>Practice</Button>
          <Button hint={touch ? undefined : 'Esc'} onClick={() => game.showSandbox(false)}>Back</Button>
        </div>
      </div>
    </Menu>
  );
}

export function PracticeResult({ game }: { game: GameCommands }) {
  const sample = useHud(s => s.sample);
  const practice = useHud(s => s.practice);
  if (!practice || !sample) return null;
  return (
    <p className="practice-result">
      Sandbox · {practice.safe ? 'Invincible' : sample.hits + ' hits'} · {sample.frames} frames
      <br />
      {sample.fps ?? '–'} FPS · {sample.low === null ? '1% low after 100 frames' : sample.low + ' FPS 1% low · ' + sample.p99ms + ' ms p99'}
      <br />Parry · {sample.parries} contacts / {sample.attempts} timed presses
      <br />{sample.feedback || 'Tap slash in the final 280 ms before a marked blow.'}
      <br />{sample.droppedTicks} dropped ticks · <button type="button" onClick={() => game.exportBenchmark()}>Export JSON</button>
    </p>
  );
}
