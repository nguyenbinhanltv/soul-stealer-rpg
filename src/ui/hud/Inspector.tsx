/** What a frame costs, pass by pass, and what goes on in the fight. For whoever works on the game. */
import { HUYEN_NGUYET } from '../../game/config';
import type { DamageSource } from '../../game/types';
import { t } from '../../i18n';
import { memoryNote } from '../../render/gpuMemory';
import type { PassCost, PassName } from '../../render/meter';
import { count, percent } from '../format';
import { QualityChoice } from '../parts/Choice';
import { nameOf } from '../screens/pages';
import { useHud, type GameCommands, type PerfSample } from '../store';

const FIGURES: readonly [label: string, read: (perf: PerfSample) => string][] = [
  ['Frames per second', (p) => count(p.fps)],
  ['Frame time', (p) => ms(p.frameMs)],
  ['Script', (p) => ms(p.scriptMs)],
  ['Pixel ratio', (p) => p.dpr.toFixed(2)],
  ['Geometries', (p) => count(p.geometries)],
  ['Textures', (p) => count(p.textures)],
  ['Programs', (p) => count(p.programs)],
];

/** In the order in which they are shown. */
const PASS_NAMES: Record<PassName, string> = { mirror: 'Reflection', shadow: 'Shadows', scene: 'Scene', bloom: 'Bloom', grade: 'Grading' };
const PASSES = Object.keys(PASS_NAMES) as PassName[];

type Named = 'sky' | 'army' | 'rumble' | 'star' | 'burst' | 'quake' | 'chain' | 'circle' | 'grand' | 'unseal';
const SOURCES: Record<Exclude<DamageSource, Named>, string> = {
  katana: 'Katana',
  parry: 'Answering blade',
  turned: 'Turned fire',
  hurl: 'Foes sent flying',
  halfmoon: HUYEN_NGUYET.name,
  issen: 'Nhất Thiểm',
  ride: 'Riding',
  crane: 'Crane',
  slash: 'Moon sabres',
  pierce: 'Thunder swords',
  crush: 'Breakers',
  recall: 'Recall',
  cleave: 'Recall, cleave',
  wheel: 'Wheel',
  bell: 'Golden bell',
  crescent: 'Crescent',
  core: 'Bursting cores',
  gale: 'Wind step',
  thunder: 'Thunder seal',
  levin: 'Blades of thunder',
  moon: 'Moon',
  heaven: 'Heaven’s bolt',
  peaks: 'Peaks',
  guard: 'Guardians',
  myriad: 'Ten thousand swords',
  bamboo: 'Bamboo',
  ice: 'Bursting ice',
  wind: 'Whirl of leaves',
};

const sourceOf = (source: DamageSource) => (source === 'sky' || source === 'army' ? nameOf(t, source) : source in SOURCES ? SOURCES[source as keyof typeof SOURCES] : t(`short.${source as Exclude<Named, 'sky' | 'army'>}`));

const ms = (value: number) => `${value.toFixed(1)} ms`;
const short = (value: number) => (value < 1000 ? count(value) : `${count(value / 1000)}k`);

type Row = readonly [label: string, value: string];

const Rows = ({ rows }: { rows: readonly Row[] }) => (
  <dl className="perf__figures">
    {rows.map(([label, value], i) => (
      <div key={i} className="perf__row">
        <dt>{label}</dt>
        <dd>{value}</dd>
      </div>
    ))}
  </dl>
);

/** Always as long as `length`, so that nothing below it jumps. */
function List({ title, rows, length }: { title: string; rows: readonly Row[]; length: number }) {
  return (
    <div className="perf__list" style={{ minHeight: `calc(${length + 1} * (1lh + 3px))` }}>
      <h3>{title}</h3>
      <Rows rows={rows.slice(0, length)} />
    </div>
  );
}

function Passes() {
  const { passes, calls, triangles } = useHud((s) => s.perf);
  if (!passes) return null;
  const clocked = passes.scene.gpuMs !== null;
  const line = (name: string, cost: PassCost) => (
    <tr key={name}>
      <th scope="row">{name}</th>
      <td>{count(cost.calls)}</td>
      <td>{short(cost.triangles)}</td>
      <td>{cost.gpuMs === null ? '–' : cost.gpuMs.toFixed(1)}</td>
    </tr>
  );
  return (
    <table className="perf__passes">
      <thead>
        <tr>
          <th scope="col">Pass</th>
          <th scope="col">Calls</th>
          <th scope="col">Triangles</th>
          <th scope="col">GPU ms</th>
        </tr>
      </thead>
      <tbody>{PASSES.map((pass) => line(PASS_NAMES[pass], passes[pass]))}</tbody>
      <tfoot>{line('Together', { calls, triangles, gpuMs: clocked ? PASSES.reduce((sum, pass) => sum + (passes[pass].gpuMs ?? 0), 0) : null })}</tfoot>
    </table>
  );
}

function Fight() {
  // On the title and in a picture nobody fights, and both have something to say where the lists would be.
  const fight = useHud((s) => (s.screen === 'title' || s.screen === 'picture' ? null : s.fight));
  if (!fight) return null;
  const { windups, hitstop, halted, dealt, suffered } = fight;
  return (
    <div className="perf__fight">
      <Rows
        rows={[
          ['Hit-stop left', ms(hitstop * 1000)],
          ['Hit-stop, last 5 s', percent(halted)],
        ]}
      />
      <List title={`Winding up: ${windups.length}`} length={3} rows={windups.map(({ kind, attack, left }) => [`${nameOf(t, kind)}, ${attack}`, `${left.toFixed(1)} s`])} />
      <List title="Damage a second" length={4} rows={dealt.map(([source, rate]) => [sourceOf(source), count(rate)])} />
      <List title="Damage taken in this run" length={3} rows={suffered.map(([by, damage]) => [nameOf(t, by), count(damage)])} />
    </div>
  );
}

export function Inspector({ game }: { game: GameCommands }) {
  const perf = useHud((s) => s.perf);
  const fight = useHud(s=>s.screen==='playing' ? s.fight : null);
  const { quality } = useHud((s) => s.settings);
  return (
    <>
      {fight && <details className="perf__windows">
        <summary>Combat windows</summary>
        <Rows rows={fight.windows}/>
      </details>}
      <Rows rows={FIGURES.map(([label, read]) => [label, read(perf)])} />
      {perf.profile && <div>
        <svg viewBox="0 0 180 36" width="100%" height="36" aria-label="Recent frame intervals">
          <path d="M0 19H180" stroke="#bc9c68"/>
          <polyline fill="none" stroke="currentColor" points={perf.profile.ms.map((v,i)=>i+','+Math.max(0,36-v)).join(' ')}/>
        </svg>
        <div>p99 {perf.profile.p99.toFixed(1)} ms · Lost ticks {perf.profile.dropped}</div>
        <div>GC peak {perf.profile.gcMax===null?'unavailable':perf.profile.gcMax.toFixed(1)+' ms'}</div>
        {perf.profile.systems.slice(0,3).map(s=><div key={s.name}>{s.name} · {s.ms.toFixed(2)} ms</div>)}
      </div>}
      <div>Frame budget · {perf.bottleneck}</div>
      <div>GPU memory · {memoryNote(quality, perf.gpuMemory)}</div>
      <Passes />
      <QualityChoice onChange={(level) => game.set({ quality: level })} />
      <Fight />
    </>
  );
}
