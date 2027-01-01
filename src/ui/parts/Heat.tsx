/**
 * Fervor as a ring round his face, for every calling. It lies on the frame of the coin and so takes no room of its own, and it is as
 * bright and as thick as that allows: he looks at the fight, and has to see it from the corner of his eye.
 */
import { useId } from 'react';
import { useT } from '../../i18n/useT';
import { clamp01, percent } from '../format';
import { useHud } from '../store';

/** From here on it counts as full. */
const FULL = 0.95;
/** The signs on the frame, which the ring runs under. */
const SIGNS = [[0, -45], [47, 0], [0, 45], [-47, 0]] as const;

export function Heat() {
  const t = useT('tower');
  const mask = useId();
  // In steps of two hundredths, which nobody can tell apart.
  const heat = useHud((s) => Math.round(clamp01(s.fervor) * 50) / 50);
  return (
    <svg className="hub-heat" viewBox="-53 -53 106 106" data-full={heat >= FULL} role="meter" aria-label={t('glossary.fervor')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(heat * 100)} aria-valuetext={percent(heat)}>
      <mask id={mask}>
        <circle r="53" />
        {SIGNS.map(([x, y]) => (
          <circle key={`${x},${y}`} cx={x} cy={y} r="10" />
        ))}
      </mask>
      <g mask={`url(#${mask})`}>
        <circle className="hub-heat__bed" r="42.5" />
        <circle className="hub-heat__ring" r="42.5" pathLength={1} strokeDasharray={`${heat} 1`} />
      </g>
    </svg>
  );
}
