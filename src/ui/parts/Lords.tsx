/** The lords who serve him, in the order in which they come. A line under the one who is next fills while they rest. */
import type { CSSProperties } from 'react';
import { GUARD } from '../../game/config';
import { useT } from '../../i18n/useT';
import { calledOf } from '../screens/pages';
import { useHud } from '../store';
import { Emblem } from './Emblem';

export function Lords({ named = false }: { named?: boolean }) {
  const t = useT('tower');
  const lords = useHud((s) => s.lords);
  const next = useHud((s) => s.lord);
  const ready = useHud((s) => s.lordReady);
  if (lords.length === 0) return null;
  if (named) {
    return (
      <ul className="gifts gifts--named" aria-label={GUARD.name}>
        {lords.map((kind) => (
          <li key={kind} className="gift">
            <Emblem sign={kind} />
            <span className="gift__name display" lang="vi">
              {GUARD[kind].name}
            </span>
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul className="lords" aria-label={GUARD.name} data-ready={ready >= 1} style={{ '--rested': ready } as CSSProperties}>
      {lords.map((kind) => (
        <li key={kind} className="lord" data-next={kind === next}>
          <Emblem sign={kind} />
          <span className="sr-only">
            {calledOf(t, kind)}
            {kind === next && t(ready >= 1 ? 'fight.lordNext' : 'fight.lordRests')}
          </span>
        </li>
      ))}
    </ul>
  );
}
