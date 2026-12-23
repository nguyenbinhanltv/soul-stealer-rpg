/** The sign of a blessing, drawn in the current text colour. */
import { EMBLEMS } from '../../emblems';
import type { BlessingId } from '../../game/types';

export function Emblem({ blessing }: { blessing: BlessingId }) {
  return (
    <svg className="icon emblem" viewBox="0 0 24 24" aria-hidden="true">
      <path d={EMBLEMS[blessing]} />
    </svg>
  );
}
