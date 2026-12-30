/** The three families of blades: which enemies each undoes, and the power it awakens to at the last tier. */
import { BLADES, COUNTER, COUNTERS, MAX_TIER, RELIC, RELICS, UNDOING } from '../../game/config';
import type { BladeArchetype, EnemyKind } from '../../game/types';
import { useT } from '../../i18n/useT';
import { roman } from '../format';
import { looks } from '../crafts';
import { useHud } from '../store';
import { BladeGlyph } from './BladeGlyph';

const FAMILIES: readonly BladeArchetype[] = ['slash', 'pierce', 'crush'];
const KINDS = Object.keys(UNDOING) as EnemyKind[];
const preyOf = (family: BladeArchetype) => KINDS.filter((kind) => UNDOING[kind].by === family);

export function Counters() {
  const t = useT('tower');
  const blades = useHud((s) => s.blades);
  // Whoever has no blades undoes them with his skills, and nothing of his awakens.
  const undoes = useHud((s) => s.hand.calling && looks[s.hand.calling].undoes);
  const awake = (family: BladeArchetype) => blades.some(({ archetype, tier }) => archetype === family && tier === MAX_TIER);
  return (
    <section className="counters" aria-labelledby="counters-title">
      <h3 id="counters-title" className="menu__label" lang="vi">
        {undoes ? COUNTER.name : `${COUNTER.name}, ${RELIC.name}`}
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
              {preyOf(family).map((kind) => t(`foes.${kind}Name`)).join(', ')}
              {undoes ? (
                <span className="counters__relic" lang="vi">
                  {undoes[family].map((key) => t(key)).join(', ')}
                </span>
              ) : (
                <span className="counters__relic" data-awake={awake(family)}>
                  <span className="display">{roman(MAX_TIER)}</span> <b lang="vi">{RELICS[family].name}</b> <span className="counters__rule">{t(`notices.${family}Awake`)}</span>
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
