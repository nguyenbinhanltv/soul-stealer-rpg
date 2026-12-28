import { useT } from '../../i18n/useT';
import { useHud } from '../store';

/** Now and then a page stays open for so long that the leaderboard has forgotten the game it plays. */
export function Outdated({ className }: { className: string }) {
  const t = useT('tower');
  const outdated = useHud((s) => s.outdated);
  if (!outdated) return null;
  return (
    <p className={className} role="status">
      {t('title.outdated')}{' '}
      <button type="button" className="link" onClick={() => location.reload()}>
        {t('title.update')}
      </button>
    </p>
  );
}
