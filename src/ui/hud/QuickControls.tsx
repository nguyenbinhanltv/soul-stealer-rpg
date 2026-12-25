/** The corner of small controls that work during play. */
import { ActionHint } from '../parts/Button';
import { SeasonSwitch } from '../parts/Choice';
import { Icon } from '../parts/icons';
import { tap } from '../parts/tap';
import { useHud, type GameCommands } from '../store';

function AutoSlashToggle({ onToggle }: { onToggle(): void }) {
  const on = useHud((s) => s.autoSlash);
  return (
    <button type="button" className="tool tool--auto" aria-label="Auto-slash" aria-pressed={on} title="Auto-slash" {...tap(onToggle)}>
      <ActionHint action="toggleAuto" pad="r3" />
      <span>
        Auto<span className="tool__long">-slash</span>
      </span>
      <span className="tool__long tool__state">{on ? 'On' : 'Off'}</span>
    </button>
  );
}

function PerformanceToggle({ onToggle }: { onToggle(): void }) {
  const on = useHud((s) => s.debug);
  return (
    <button type="button" className="tool" aria-label="Performance" aria-pressed={on} title="Performance (F3)" {...tap(onToggle)}>
      <Icon name="performance" />
    </button>
  );
}

export function QuickControls({ game }: { game: GameCommands }) {
  const onTrial = useHud((s) => s.onTrial);
  return (
    <div className="quick" role="group" aria-label="Game controls">
      <div className="quick__row">
        <AutoSlashToggle onToggle={() => game.toggleAuto()} />
        <PerformanceToggle onToggle={() => game.toggleDebug()} />
        <button type="button" className="tool" aria-label="Pause" title="Pause (Esc)" {...tap(() => game.pause())}>
          <Icon name="pause" />
        </button>
      </div>
      {!onTrial && <SeasonSwitch onChange={(biome) => game.setBiome(biome)} />}
    </div>
  );
}
