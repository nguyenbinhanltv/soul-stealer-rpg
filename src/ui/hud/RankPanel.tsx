/** Conquest Rank and the way to the next one. */
import { useT } from '../../i18n/useT';
import { pointed, rankAt, rankIn, times } from '../format';
import { Meter } from '../parts/Meter';
import { useHud } from '../store';

export function RankPanel() {
  const t = useT('tower');
  const index = useHud((s) => s.rank);
  const points = useHud((s) => s.rankPoints);
  const floor = useHud((s) => s.rankFloor);
  const next = useHud((s) => s.rankNext);
  const power = useHud((s) => times(s.power));
  const meaning = rankIn(t, index);
  const goal = t('fight.rankGoal', { points: Math.round(next - points), rank: rankAt(index + 1).name });

  return (
    <section className="rank" aria-label={t('fight.rank')}>
      <p className="rank__title">
        <span className="rank__name display" lang="vi">
          {rankAt(index).name}
        </span>
        {meaning && <span className="rank__meaning display-italic">{meaning}</span>}
      </p>
      <Meter label={t('fight.rankWay')} value={(points - floor) / (next - floor)} text={goal} className="meter--thin" />
      <p className="rank__goal">{goal}</p>
      <p className="rank__power">
        {t('fight.power')} <span className="display">{pointed(t, power)}</span>
      </p>
    </section>
  );
}
