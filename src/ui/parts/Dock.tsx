import type { Frame, Pose } from '../../world/protocol';
import { distance, origin } from '../../world/shore';
import { Button } from './Button';

/** Where the server takes what a guild or the market does together. Region.ts measures the same. */
export const atDock = (f: Frame, self: Pose) => f.area === 'shore' && distance(self, origin) < 14;

/** What can only be done at the dock, and the way there. In a fight that comes first. */
export function ToDock({ what, frame: f, track }: { what: string; frame: Frame; track(id: string): void }) {
  if (f.combat || f.dead)
    return <p className="world-unmet">{f.dead ? 'Hãy hồi sinh trước' : 'Hãy thoát giao tranh trước'}</p>;
  return (
    <div className="world-row">
      <p className="world-unmet">{what} tại Bến Đèn.</p>
      <Button onClick={() => track(f.area === 'shore' ? 'dock' : 'ferry')}>Chỉ đường về bến</Button>
    </div>
  );
}
