/** Tương Khắc: which blades undo which enemies. */
import { BLADES, COUNTER, COUNTERS, ENEMIES, UNDOING } from '../../game/config';
import type { BladeArchetype, EnemyKind } from '../../game/types';
import { BladeGlyph } from './BladeGlyph';

const FAMILIES: readonly BladeArchetype[] = ['slash', 'pierce', 'crush'];
const KINDS = Object.keys(UNDOING) as EnemyKind[];
const preyOf = (family: BladeArchetype) => KINDS.filter((kind) => UNDOING[kind].by === family).map((kind) => ENEMIES[kind].name);

export function Counters() {
  return (
    <section className="counters" aria-labelledby="counters-title">
      <h3 id="counters-title" className="menu__label" lang="vi">
        {COUNTER.name}
      </h3>
      <dl>
        {FAMILIES.map((family) => (
          <div key={family} className="counters__row">
            <dt>
              <BladeGlyph archetype={family} />
              <span className="sr-only" lang="vi">
                {BLADES[family].name}
              </span>
            </dt>
            <dd>
              <span className="counters__name display" lang="vi">
                {COUNTERS[family].name}
              </span>
              {preyOf(family).join(', ')}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
