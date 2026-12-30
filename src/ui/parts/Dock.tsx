import type { Frame, Pose } from '../../world/protocol';
import { distance, origin } from '../../world/shore';
import type { PlainKey } from '../../i18n';
import { useT } from '../../i18n/useT';
import { Button } from './Button';

/** Where the server takes what a guild or the market does together. Region.ts measures the same. */
export const atDock = (f: Frame, self: Pose) => f.area === 'shore' && distance(self, origin) < 14;

/** What can only be done at the dock, and the way there. In a fight that comes first. */
export function ToDock({ what, frame: f, track }: { what: PlainKey; frame: Frame; track(id: string): void }) {
  const t = useT('world');
  if (f.combat || f.dead) return <p className="world-unmet">{t(f.dead ? 'refusals.riseFirst' : 'refusals.leaveFight')}</p>;
  return (
    <div className="world-row">
      <p className="world-unmet">{t(what)}</p>
      <Button onClick={() => track(f.area === 'shore' ? 'dock' : 'ferry')}>{t('trade.wayToDock')}</Button>
    </div>
  );
}
