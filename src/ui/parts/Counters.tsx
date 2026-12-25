/** The three families of blades: which enemies each undoes, and the power it awakens to at the last tier. */
import { BLADES, COUNTER, COUNTERS, ENEMIES, MAX_TIER, RELIC, RELICS, UNDOING } from '../../game/config';
import type { BladeArchetype, EnemyKind } from '../../game/types';
import { roman } from '../format';
import { useHud } from '../store';
import { BladeGlyph } from './BladeGlyph';

const FAMILIES: readonly BladeArchetype[] = ['slash', 'pierce', 'crush'];
const KINDS = Object.keys(UNDOING) as EnemyKind[];
const preyOf = (family: BladeArchetype) => KINDS.filter((kind) => UNDOING[kind].by === family).map((kind) => ENEMIES[kind].name);

export function Counters() {
  const blades = useHud((s) => s.blades);
  const awake = (family: BladeArchetype) => blades.some(({ archetype, tier }) => archetype === family && tier === MAX_TIER);
  return (
    <section className="counters" aria-labelledby="counters-title">
      <h3 id="counters-title" className="menu__label" lang="vi">
        {COUNTER.name}, {RELIC.name}
      </h3>
      <dl>
        {FAMILIES.map((family) => (
          <div key={family} className="counters__row">
            <dt>
              <BladeGlyph archetype={family} tier={MAX_TIER} />
              <span className="sr-only" lang="vi">
                {BLADES[family].name}
              </span>
            </dt>
            <dd>
              <span className="counters__name display" lang="vi">
                {COUNTERS[family].name}
              </span>
              {preyOf(family).join(', ')}
              <span className="counters__relic" data-awake={awake(family)}>
                <span className="display">{roman(MAX_TIER)}</span> <b lang="vi">{RELICS[family].name}</b> <span className="counters__rule">{RELICS[family].rule}</span>
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
