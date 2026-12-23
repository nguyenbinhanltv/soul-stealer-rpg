/** Conquest Rank and the way to the next one. */
import { count, rankAt, times } from '../format';
import { Meter } from '../parts/Meter';
import { useHud } from '../store';

export function RankPanel() {
  const index = useHud((s) => s.rank);
  const points = useHud((s) => s.rankPoints);
  const floor = useHud((s) => s.rankFloor);
  const next = useHud((s) => s.rankNext);
  const power = useHud((s) => times(s.power));
  const { name, meaning } = rankAt(index);
  const goal = `${count(next - points)} points to ${rankAt(index + 1).name}`;

  return (
    <section className="rank" aria-label="Conquest Rank">
      <p className="rank__title">
        <span className="rank__name display" lang="vi">
          {name}
        </span>
        <span className="rank__meaning display-italic">{meaning}</span>
      </p>
      <Meter label="Progress to the next rank" value={(points - floor) / (next - floor)} text={goal} className="meter--thin" />
      <p className="rank__goal">{goal}</p>
      <p className="rank__power">
        Power <span className="display">{power}</span>
      </p>
    </section>
  );
}
