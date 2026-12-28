/** The corner of small controls that work during play. */
import { ActionHint } from '../parts/Button';
import { SeasonSwitch } from '../parts/Choice';
import { Icon } from '../parts/icons';
import { tap } from '../parts/tap';
import { useHud, type GameCommands } from '../store';

/** `vi` is what the open world calls it. */
export function AutoSlashToggle({ onToggle, on, vi }: { onToggle(): void; on: boolean; vi?: string }) {
  const label = vi ?? 'Auto-slash';
  return (
    <button type="button" className="tool tool--auto" aria-label={label} aria-pressed={on} title={label} {...tap(onToggle)}>
      <ActionHint action="toggleAuto" pad="r3" />
      <span className="tool__short">Auto</span>
      <span className="tool__long">{label}</span>
      <span className="tool__long tool__state">{vi ? (on ? 'Bật' : 'Tắt') : (on ? 'On' : 'Off')}</span>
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
  const autoSlash = useHud((s) => s.autoSlash);
  const onTrial = useHud((s) => s.onTrial);
  return (
    <div className="quick" role="group" aria-label="Game controls">
      <div className="quick__row">
        <AutoSlashToggle on={autoSlash} onToggle={() => game.toggleAuto()} />
        <PerformanceToggle onToggle={() => game.toggleDebug()} />
        <button type="button" className="tool" aria-label="Pause" title="Pause (Esc)" {...tap(() => game.pause())}>
          <Icon name="pause" />
        </button>
      </div>
      {!onTrial && <SeasonSwitch onChange={(biome) => game.setBiome(biome)} />}
    </div>
  );
}
