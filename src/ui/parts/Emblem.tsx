/** The sign of a blessing or an oath, drawn in the current text colour. */
import { EMBLEMS, type SignId } from '../../emblems';

export function Emblem({ sign }: { sign: SignId }) {
  return (
    <svg className="icon emblem" viewBox="0 0 24 24" aria-hidden="true">
      <path d={EMBLEMS[sign]} />
    </svg>
  );
}
