/** What a run has brought to the open world. The board has to have played it again first, so it comes a moment after the
 * place there. A trial of the day brings nothing, and neither does a run that has not left the first floor. */
import { useT } from '../../i18n/useT';
import { useHud } from '../store';

export function Brought() {
  const t = useT('tower');
  const tower = useHud((s) => s.tower);
  const counts = useHud((s) => s.entry.state === 'placed' && !s.onTrial && s.wave > 1);
  if (tower.state !== 'kept' || !counts) return null;
  const { today, brought } = tower;
  if (!today) return <p className="fallen__brought">{t('saves.nobody')}</p>;
  return (
    <p className="fallen__brought" role="status">
      {brought && (brought.ash ? t('saves.brought', { ash: brought.ash, ...today }) : t('saves.dayFull', { most: today.most }))}
    </p>
  );
}
