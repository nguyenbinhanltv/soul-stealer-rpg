/** Stands where a run tells of its waves: whom he fights, how long it has taken, and the time to beat. */
import { DUEL } from '../../game/config';
import type { EnemyKind } from '../../game/types';
import { stopwatch } from '../format';
import { PAGES } from '../screens/pages';
import { useHud } from '../store';

export function DuelPanel({ kind }: { kind: EnemyKind }) {
  const rush = useHud(s=>s.rush);
  const time = useHud((s) => stopwatch(s.duelTime));
  const best = useHud((s) => s.duels[kind]?.time ?? null);
  const remaining = useHud((s) => s.remaining);
  const { name, meaning } = PAGES[kind];
  const { count, par } = DUEL.foes[kind];
  return (
    <section className="wave duel" aria-label={DUEL.meaning}>
      <p className="wave__title display" lang="vi">
        {name}
      </p>
      <p className="wave__detail">
        <span className="wave__season display-italic">{meaning}</span>
        {count > 1 && <span>{remaining} left</span>}
      </p>
      <p className="duel__time display" role="timer">
        {time}
      </p>
      <p className="duel__goal">{rush ? `Gate ${rush.gate+1}/${rush.route?4:10} · ${stopwatch(rush.total)}` : best === null || best > par ? `Good time ${par} s` : `Your best ${stopwatch(best)}`}</p>
    </section>
  );
}
