/** Which run it is that waits under the page, or has just ended, and how far it has come. */
import { useT } from '../../i18n/useT';
import { GATES, seasons } from '../../engine/rush';
import { rushOf } from '../screens/Verdict';
import { nameOf, PAGES } from '../screens/pages';
import { glossOf, rankAt } from '../format';
import { useHud } from '../store';

export function RunLine() {
  const t = useT('tower');
  const floor = useHud((s) => s.wave);
  const season = useHud((s) => s.biome);
  const omen = useHud((s) => s.omen);
  const rank = useHud((s) => s.rank);
  const duel = useHud((s) => s.duel);
  const rush = useHud((s) => s.rush);
  const kind = useHud((s) => {
    if (s.offline) return 'run.offline';
    if (s.drill || s.practice) return s.practice?.school ? 'run.school' : s.drill ? 'run.rehearsal' : 'run.sandbox';
    return s.onTrial ? 'glossary.daily' : s.sworn.length ? 'glossary.vowed' : null;
  });
  if (duel) {
    const { name } = PAGES[duel];
    return (
      <p className="page-run">
        <span className="page-run__at display" lang="vi">
          {name}
        </span>
        <span>{glossOf(name, nameOf(t, duel))}</span>
        <span>{rush ? `${rushOf(t, rush)}, ${t('pages.gates', { gate: rush.gate + 1, gates: rush.route ? seasons.length : GATES.length })}` : t('fight.duel')}</span>
      </p>
    );
  }
  return (
    <p className="page-run">
      <span className="page-run__at display">{t('run.reached', { floor })}</span>
      <span>{omen ? t('board.seasonUnder', { season: t(`glossary.${season}`), omen: t(`fight.${omen}`) }) : t(`glossary.${season}`)}</span>
      <span lang="vi">{rankAt(t, rank)}</span>
      {kind && <span>{t(kind)}</span>}
    </p>
  );
}
