/** Conquest Rank and the way to the next one. */
import { RANKS } from '../../game/config';
import { count } from '../format';
import { Meter } from '../parts/Meter';
import { useHud } from '../store';

export function RankPanel() {
  const index = useHud((s) => s.rank);
  const points = useHud((s) => s.rankPoints);
  const floor = useHud((s) => s.rankFloor);
  const next = useHud((s) => s.rankNext);
  const { name, meaning } = RANKS[index];
  const goal = next === null ? `${count(points)} points, highest rank` : `${count(next - points)} points to ${RANKS[index + 1].name}`;

  return (
    <section className="rank" aria-label="Conquest Rank">
      <p className="rank__title">
        <span className="rank__name display" lang="vi">
          {name}
        </span>
        <span className="rank__meaning display-italic">{meaning}</span>
      </p>
      <Meter label="Progress to the next rank" value={next === null ? 1 : (points - floor) / (next - floor)} text={goal} className="meter--thin" />
      <p className="rank__goal">{goal}</p>
    </section>
  );
}
