/** Live renderer figures and the quality setting. */
import { count } from '../format';
import { QualityChoice } from '../parts/Choice';
import { useHud, type GameCommands, type PerfSample } from '../store';

const FIGURES: readonly [label: string, read: (perf: PerfSample) => string][] = [
  ['Frames per second', (p) => count(p.fps)],
  ['Frame time', (p) => `${p.frameMs.toFixed(1)} ms`],
  ['Draw calls', (p) => count(p.calls)],
  ['Triangles', (p) => count(p.triangles)],
  ['Geometries', (p) => count(p.geometries)],
  ['Textures', (p) => count(p.textures)],
  ['Programs', (p) => count(p.programs)],
  ['Pixel ratio', (p) => p.dpr.toFixed(2)],
];

interface PerfPanelProps {
  game: GameCommands;
  /** False while a menu covers it. */
  active: boolean;
}

export function PerfPanel({ game, active }: PerfPanelProps) {
  const open = useHud((s) => s.debug);
  const perf = useHud((s) => s.perf);
  if (!open) return null;
  return (
    <section className="perf" aria-label="Performance" inert={!active}>
      <dl className="perf__figures">
        {FIGURES.map(([label, read]) => (
          <div key={label} className="perf__row">
            <dt>{label}</dt>
            <dd>{read(perf)}</dd>
          </div>
        ))}
      </dl>
      <QualityChoice onChange={(level) => game.setQuality(level)} />
    </section>
  );
}
