import { useT } from '../../i18n/useT';
import { useHud } from '../store';

/** Now and then a page stays open for so long that the leaderboard has forgotten the game it plays. Before that comes a time in
 * which it counts only the swordsman's runs. */
export function Outdated({ className }: { className: string }) {
  const t = useT('tower');
  const outdated = useHud((s) => s.outdated);
  const renewed = useHud((s) => s.renewed);
  const calling = useHud((s) => s.calling);
  if (!outdated && (!renewed || calling === 'sword')) return null;
  return (
    <p className={className} role="status">
      <span>{outdated ? t('title.outdated') : t('title.renewed', { name: t(`glossary.${calling}`) })} </span>
      <button type="button" className="link" onClick={() => location.reload()}>
        {t('title.update')}
      </button>
    </p>
  );
}
