/** The sign that a calling has beside a name, and in the choice among them. */
import type { CallingId } from '../../game/types';
import { useT } from '../../i18n/useT';
import { BLOWS } from '../crafts';
import { Icon } from './icons';

/** `says`: no word beside it tells the same. */
export function CallingSign({ of, says }: { of: CallingId; says?: boolean }) {
  const t = useT('tower');
  const name = t(`glossary.${of}`);
  return (
    <span className="calling-sign" data-of={of} title={says ? name : undefined}>
      <Icon name={BLOWS[of][0]} />
      {says && <span className="sr-only">{name}</span>}
    </span>
  );
}
