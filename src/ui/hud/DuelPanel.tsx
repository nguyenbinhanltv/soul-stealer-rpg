/** Stands where a run tells of its waves: whom he fights, how long it has taken, and the time to beat. */
import { DUEL } from '../../game/config';
import type { EnemyKind } from '../../game/types';
import { useT } from '../../i18n/useT';
import { glossOf, pointed, stopwatch } from '../format';
import { PAGES } from '../screens/pages';
import { useHud } from '../store';

export function DuelPanel({ kind }: { kind: EnemyKind }) {
  const t = useT('tower');
  const rush = useHud(s=>s.rush);
  const time = useHud((s) => stopwatch(s.duelTime));
  const best = useHud((s) => s.duels[kind]?.time ?? null);
  const remaining = useHud((s) => s.remaining);
  const { name } = PAGES[kind];
  const meaning = glossOf(name, t(`foes.${kind}`));
  const { count, par } = DUEL.foes[kind];
  const goal = rush
    ? t('fight.gates', { gate: rush.gate + 1, gates: rush.route ? 4 : 10, time: pointed(t, stopwatch(rush.total)) })
    : best === null || best > par
      ? t('fight.par', { seconds: par })
      : t('fight.best', { time: pointed(t, stopwatch(best)) });
  return (
    <section className="wave duel" aria-label={t('fight.duel')}>
      <p className="wave__title display" lang="vi">
        {name}
      </p>
      <p className="wave__detail">
        <span className="wave__season display-italic">{meaning}</span>
        {count > 1 && <span>{t('fight.left', { n: remaining })}</span>}
      </p>
      <p className="duel__time display" role="timer">
        {pointed(t, time)}
      </p>
      <p className="duel__goal">{goal}</p>
    </section>
  );
}
