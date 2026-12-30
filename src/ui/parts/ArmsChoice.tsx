/** What he sets out with. There is nothing to choose before the first marks from duels, and nothing to see. */
import { marksIn, nextAfter, openWith } from '../../engine/arms';
import { carriesBlades } from '../../engine/calling';
import { ARMS } from '../../game/config';
import { useT } from '../../i18n/useT';
import type { ArmsId } from '../../game/types';
import { roman } from '../format';
import { useHud } from '../store';
import { BladeGlyph } from './BladeGlyph';
import { tap } from './tap';
import { GAP, Within } from './Within';

function Rack({ id }: { id: ArmsId }) {
  const { blades } = ARMS[id];
  // Without a blade of his own he has the outline of one, the widest, because of the others too little would be left.
  if (blades.length === 0) return <BladeGlyph archetype="crush" tier={1} />;
  return blades.map(([archetype, tier]) => (
    <span key={archetype} className="arms__blade">
      <BladeGlyph archetype={archetype} tier={tier} />
      {tier > 1 && <span className="display">{roman(tier)}</span>}
    </span>
  ));
}

export function ArmsChoice({ onChange }: { onChange(arms: ArmsId): void }) {
  const t = useT('tower');
  const marks = useHud((s) => marksIn(s.duels));
  const arms = useHud((s) => s.arms);
  const open = openWith(marks);
  if (open.length < 2) return null;
  return (
    <div className="arms">
      <div role="group" aria-label={t('title.arms')} className="choice arms__rack">
        {open.map((id) => (
          <button key={id} type="button" className="choice__option arms__one" data-empty={ARMS[id].blades.length === 0} aria-label={`${ARMS[id].name}, ${t(`arms.${id}Meaning`)}`} aria-pressed={id === arms} {...tap(() => onChange(id))}>
            <Rack id={id} />
          </button>
        ))}
      </div>
      <p className="arms__told" role="status">
        <span className="arms__name display" lang="vi">
          {ARMS[arms].name}
        </span>{' '}
        <span className="display-italic">{t(`arms.${arms}Meaning`)}</span>
        <span className="arms__what">{t(`arms.${arms}`)}</span>
      </p>
    </div>
  );
}

/** For the pages where marks are earned: what the last `earned` of them have opened, or else how far it is to the next arms. Whoever
 * carries no blades has none ahead of him. */
export function ArmsAhead({ earned = 0 }: { earned?: number }) {
  const t = useT('tower');
  const armed = useHud((s) => carriesBlades(s.calling));
  const marks = useHud((s) => marksIn(s.duels));
  const fresh = openWith(marks).filter((id) => ARMS[id].marks > marks - earned);
  if (fresh.length > 0) {
    return (
      <p className="record__advice arms__ahead" data-fresh>
        <Within line={t('record.opened', { arms: GAP })}>
          <span lang="vi">{fresh.map((id) => ARMS[id].name).join(', ')}</span>
        </Within>
        {!armed && ` ${t('pages.ofSword')}`}
      </p>
    );
  }
  const next = armed && nextAfter(marks);
  if (!next) return null;
  return (
    <p className="record__advice arms__ahead">
      <Within line={t('record.ahead', { n: ARMS[next].marks - marks, arms: GAP })}>
        <span lang="vi">{ARMS[next].name}</span>
      </Within>
    </p>
  );
}
