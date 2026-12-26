/** The number of the wave, the way to the next boss, what is left to do, and the omen over it all. */
import { BIOME_NAMES, LEVIN, OMENS, stepOf, WAVES_PER_ZONE } from '../../game/config';
import type { LordKind, WavePhase } from '../../game/types';
import { useHud } from '../store';

const LORDS: Record<LordKind, string> = { warden: 'Defeat the warden', rival: 'Defeat your reflection', dragon: 'Defeat the dragon', giant: 'Defeat the giant', fox: 'Defeat the fox' };

function goal(phase: WavePhase, remaining: number, offered: boolean, gate: boolean, lord: LordKind | null, bolts: number): string {
  if (bolts > 0) return bolts === 1 ? 'The last bolt' : `${bolts} bolts to come`;
  if (offered) return 'Choose a blessing';
  switch (phase) {
    case 'intermission':
      return 'Next wave is near';
    case 'boss':
      return lord ? LORDS[lord] : 'A lord is coming';
    case 'cleared':
      return 'Conquered';
    case 'fighting':
      if (gate) return `Break the gate, ${remaining} left`;
      return remaining === 1 ? '1 enemy left' : `${remaining} enemies left`;
  }
}

function Omen() {
  const omen = useHud((s) => s.omen);
  const lit = useHud((s) => s.lit);
  if (!omen) return null;
  const { name, brief } = OMENS[omen];
  return (
    <p className="wave__omen" data-omen={omen} data-lit={lit}>
      <span className="wave__sign display" lang="vi">
        {name}
      </span>
      <span>{lit ? 'In the light' : brief}</span>
    </p>
  );
}

/** His blades have lightning in them. */
function Levin() {
  const laden = useHud((s) => s.laden);
  if (laden === 0) return null;
  return (
    <p className="wave__omen" data-omen="levin">
      <span className="wave__sign display" lang="vi">
        {LEVIN.name}
      </span>
      <span>{laden === 1 ? '1 blow left' : `${laden} blows left`}</span>
    </p>
  );
}

export function WavePanel() {
  const wave = useHud((s) => s.wave);
  const practice = useHud((s) => s.practice);
  const phase = useHud((s) => s.wavePhase);
  const season = useHud((s) => BIOME_NAMES[s.biome].meaning);
  const remaining = useHud((s) => s.remaining);
  const offered = useHud((s) => s.offer !== null);
  const gate = useHud((s) => s.gate);
  const lord = useHud((s) => s.boss?.kind ?? null);
  const bolts = useHud((s) => s.bolts);
  const step = stepOf(wave);
  const markState = (mark: number) => (mark < step || phase === 'cleared' ? 'done' : mark === step ? 'now' : 'ahead');

  return (
    <section className="wave" aria-label="Progress">
      <p className="wave__title display">Wave {wave}</p>
      <ol className="wave__marks" aria-hidden="true">
        {Array.from({ length: WAVES_PER_ZONE }, (_, i) => (
          <li key={i} className={`wave__mark wave__mark--${markState(i + 1)}`} />
        ))}
      </ol>
      <p className="wave__detail">
        <span className="wave__season display-italic">{practice?.school ? 'Kiếm Đường' : practice ? 'Sandbox' : season}</span>
        <span>{goal(phase, remaining, offered, gate, lord, bolts)}</span>
      </p>
      <Omen />
      <Levin />
    </section>
  );
}
