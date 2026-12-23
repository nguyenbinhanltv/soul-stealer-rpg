/** Zone, wave and what is left of it. */
import type { WavePhase } from '../../game/types';
import { roman } from '../format';
import { useHud } from '../store';

function goal(phase: WavePhase, remaining: number, offered: boolean): string {
  if (offered) return 'Choose a blessing';
  switch (phase) {
    case 'intermission':
      return 'Next wave is near';
    case 'boss':
      return 'Defeat the warden';
    case 'cleared':
      return 'Conquered';
    case 'fighting':
      return remaining === 1 ? '1 enemy left' : `${remaining} enemies left`;
  }
}

export function WavePanel() {
  const zone = useHud((s) => s.zone);
  const wave = useHud((s) => s.wave);
  const total = useHud((s) => s.waveTotal);
  const phase = useHud((s) => s.wavePhase);
  const remaining = useHud((s) => s.remaining);
  const offered = useHud((s) => s.offer !== null);
  const markState = (index: number) => (index < wave || phase === 'cleared' ? 'done' : index === wave ? 'now' : 'ahead');

  return (
    <section className="wave" aria-label="Progress">
      <p className="wave__title display">
        Wave {wave} of {total}
      </p>
      <ol className="wave__marks" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <li key={i} className={`wave__mark wave__mark--${markState(i + 1)}`} />
        ))}
      </ol>
      <p className="wave__detail">
        <span className="wave__zone display-italic">Zone {roman(zone)}</span>
        <span>{goal(phase, remaining, offered)}</span>
      </p>
    </section>
  );
}
