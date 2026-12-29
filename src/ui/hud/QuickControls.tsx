/** The corner of small controls that work during play. */
import { useT } from '../../i18n/useT';
import { ActionHint } from '../parts/Button';
import { SeasonSwitch } from '../parts/Choice';
import { Icon } from '../parts/icons';
import { tap } from '../parts/tap';
import { useHud, type GameCommands } from '../store';

function AutoSlashToggle({ onToggle, on }: { onToggle(): void; on: boolean }) {
  const t = useT('tower');
  const label = t('settings.autoSlash');
  return (
    <button type="button" className="tool tool--auto" aria-label={label} aria-pressed={on} title={label} {...tap(onToggle)}>
      <ActionHint action="toggleAuto" pad="r3" />
      <span className="tool__short">{t('controls.autoTouch')}</span>
      <span className="tool__long">{label}</span>
      <span className="tool__long tool__state">{t(on ? 'choices.true' : 'choices.false')}</span>
    </button>
  );
}

function PerformanceToggle({ onToggle }: { onToggle(): void }) {
  const t = useT('tower');
  const on = useHud((s) => s.debug);
  return (
    <button type="button" className="tool" aria-label={t('controls.performance')} aria-pressed={on} title={`${t('controls.performance')} (F3)`} {...tap(onToggle)}>
      <Icon name="performance" />
    </button>
  );
}

export function QuickControls({ game }: { game: GameCommands }) {
  const t = useT('tower');
  const autoSlash = useHud((s) => s.autoSlash);
  const onTrial = useHud((s) => s.onTrial);
  return (
    <div className="quick" role="group" aria-label={t('fight.tools')}>
      <div className="quick__row">
        <AutoSlashToggle on={autoSlash} onToggle={() => game.toggleAuto()} />
        <PerformanceToggle onToggle={() => game.toggleDebug()} />
        <button type="button" className="tool" aria-label={t('controls.pause')} title={`${t('controls.pause')} (Esc)`} {...tap(() => game.pause())}>
          <Icon name="pause" />
        </button>
      </div>
      {!onTrial && <SeasonSwitch onChange={(biome) => game.setBiome(biome)} />}
    </div>
  );
}
