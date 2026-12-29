/** The three things to be shown in a duel: that he won, in good time, and without a scratch. */
import type { Marks } from '../../engine/duels';
import { DUEL } from '../../game/config';
import type { EnemyKind } from '../../game/types';
import { useT } from '../../i18n/useT';

/** `fresh`: those that were not there before. */
export function Laurels({ kind, marks, before }: { kind: EnemyKind; marks: Marks; before?: Marks }) {
  const t = useT('tower');
  const rows = [
    ['won', t('record.won')],
    ['swift', t('record.swift', { seconds: DUEL.foes[kind].par })],
    ['unscathed', t('record.unscathed')],
  ] as const;
  return (
    <ul className="laurels">
      {rows.map(([key, label]) => (
        <li key={key} className="laurels__one" data-on={marks[key]} data-fresh={before ? marks[key] && !before[key] : undefined}>
          <span className="lozenge" data-on={marks[key]} />
          {label}
          <span className="sr-only">{t(marks[key] ? 'record.done' : 'record.open')}</span>
        </li>
      ))}
    </ul>
  );
}
