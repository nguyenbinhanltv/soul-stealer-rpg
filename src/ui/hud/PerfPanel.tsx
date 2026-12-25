/** The panel behind F3. What it shows comes in a file of its own, so whoever never opens it does not fetch it. */
import { lazy, Suspense } from 'react';
import { useHud, type GameCommands } from '../store';

/** After a release the old files are gone, and a page from before cannot fetch them any more. */
const Missing = () => <p className="perf__note">Reload the page to see this panel.</p>;

const Inspector = lazy(() => import('./Inspector').then(({ Inspector }) => ({ default: Inspector })).catch(() => ({ default: Missing })));

interface PerfPanelProps {
  game: GameCommands;
  /** False while a menu covers it. */
  active: boolean;
}

export function PerfPanel({ game, active }: PerfPanelProps) {
  const open = useHud((s) => s.debug);
  if (!open) return null;
  return (
    <section className="perf" aria-label="Performance" inert={!active}>
      <Suspense fallback={null}>
        <Inspector game={game} />
      </Suspense>
    </section>
  );
}
