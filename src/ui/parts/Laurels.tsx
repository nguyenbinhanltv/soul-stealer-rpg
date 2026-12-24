/** The three things to be shown in a duel: that he won, in good time, and without a scratch. */
import type { Marks } from '../../engine/duels';
import { DUEL } from '../../game/config';
import type { EnemyKind } from '../../game/types';

/** `fresh`: those that were not there before. */
export function Laurels({ kind, marks, before }: { kind: EnemyKind; marks: Marks; before?: Marks }) {
  const rows = [
    ['won', 'Won'],
    ['swift', `Within ${DUEL.foes[kind].par} seconds`],
    ['unscathed', 'Unscathed'],
  ] as const;
  return (
    <ul className="laurels">
      {rows.map(([key, label]) => (
        <li key={key} className="laurels__one" data-on={marks[key]} data-fresh={before ? marks[key] && !before[key] : undefined}>
          <span className="lozenge" data-on={marks[key]} />
          {label}
          <span className="sr-only">{marks[key] ? ', done' : ', not yet'}</span>
        </li>
      ))}
    </ul>
  );
}
