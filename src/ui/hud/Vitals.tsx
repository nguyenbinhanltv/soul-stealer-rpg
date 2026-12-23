/** Health, and the souls gathered towards the next blade. */
import type { CSSProperties } from 'react';
import { WHEEL } from '../../game/config';
import { clamp01, percent } from '../format';
import { Meter } from '../parts/Meter';
import { useHud } from '../store';

/** The scene starts to lose its colour at the same point. */
const LOW_HEALTH = 0.3;

function Health() {
  const hp = useHud((s) => Math.ceil(s.hp));
  const max = useHud((s) => Math.ceil(s.maxHp));
  const low = hp < max * LOW_HEALTH;
  return (
    <div className={low ? 'health health--low' : 'health'}>
      <p className="health__numbers display" aria-hidden="true">
        <span className="health__now">{hp}</span>
        <span className="health__max">{max}</span>
      </p>
      <Meter label="Health" value={hp / max} text={`${hp} of ${max}`} className="meter--health" trail />
    </div>
  );
}

function Souls() {
  const gauge = useHud((s) => Math.floor(s.gauge));
  const need = useHud((s) => s.need);
  return (
    <>
      <Meter label="Souls towards the next blade" value={gauge / need} text={`${gauge} of ${need}`} className="meter--souls" />
      <p aria-hidden="true">
        Souls {gauge} / {need}
      </p>
    </>
  );
}

/** Recent souls raise attack speed and damage, and past the notch they can turn the blade wheel. This says how much of that is left. */
function Fervor() {
  const fervor = useHud((s) => clamp01(s.fervor));
  const ready = useHud((s) => s.wheelReady || s.volley === 'wheel');
  return (
    <div className="fervor" data-ready={ready} style={{ '--fervor': fervor, '--notch': percent(WHEEL.ready) } as CSSProperties}>
      <Meter label="Fervor" value={fervor} text={percent(fervor)} className="meter--thin" />
      <p className="fervor__label" aria-hidden="true">
        Fervor
      </p>
    </div>
  );
}

export function Vitals() {
  return (
    <section className="vitals" aria-label="Ronin">
      <Health />
      <div className="souls">
        <Souls />
        <Fervor />
      </div>
    </section>
  );
}
