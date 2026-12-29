/** What is in one place and in the other, and what the two come to. */
import type { Say } from '../../../i18n';
import type { TowerProfile } from '../../../tower/profile';
import { linesOf, type Cell } from './sides';

function Place({ t, cell }: { t: Say; cell: Cell }) {
  if (!cell)
    return (
      <td>
        <span aria-label={t('saves.nothing')}>–</span>
      </td>
    );
  const [value, note] = cell;
  return (
    <td>
      <span className="display">{value}</span>
      {note && <small>{note}</small>}
    </td>
  );
}

/** `one` and `two` are named by whoever shows them. The last column is always what they come to. */
export function Comparison({ t, one, two, both }: { t: Say; one: readonly [name: string, profile: TowerProfile]; two: readonly [name: string, profile: TowerProfile]; both: TowerProfile }) {
  return (
    <table className="saves-sides">
      <thead>
        <tr>
          <td />
          {[one[0], two[0], t('saves.after')].map((name) => (
            <th key={name} scope="col">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {linesOf(t, [one[1], two[1], both]).map(({ id, name, cells }) => (
          <tr key={id}>
            <th scope="row">{name}</th>
            {cells.map((cell, i) => (
              <Place key={i} t={t} cell={cell} />
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
