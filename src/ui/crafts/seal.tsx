import type { Say } from '../../i18n';
import { groundOf, type Seen } from '../../world/crafts/craft';
import { full, unseal } from '../../world/crafts/seal';
import { percent } from '../format';
import { Gauge } from '../parts/Gauge';
import { Meter } from '../parts/Meter';
import type { Look } from './look';

const charged = ({ charge = 0 }: Seen) => Math.min(1, charge / full);
/** How many of its strokes the fullest of her circles still has. */
const strokes = ({ circles = [] }: Seen) => Math.max(0, ...circles.map(({ left }) => left));

const Charge = ({ craft }: { craft: Seen }) => <Gauge outer={charged(craft)} ready={charged(craft) === 1} />;
/** It empties with every beat, and with it goes what Khai Trận is worth. */
const Left = ({ craft }: { craft: Seen }) => (craft.circles?.length ? <Gauge outer={strokes(craft) / unseal.strokes} ready /> : null);
/** The same for whoever cannot see the rings. */
function Meters({ craft, t }: { craft: Seen; t: Say }) {
  const charge = charged(craft);
  return (
    <>
      <Meter label={t('keys.grand')} value={charge} text={charge === 1 ? t('fight.full') : percent(charge)} />
      {!!craft.circles?.length && <Meter label={t('keys.unseal')} value={strokes(craft) / unseal.strokes} text={strokes(craft) + ' / ' + unseal.strokes} />}
    </>
  );
}

/** What a master of seals sees of her skills. */
export const seal: Look = {
  skills: {
    shift: { name: 'keys.shift', short: 'world.shift', icon: 'swap', says: 'world.saysShift' },
    star: { name: 'keys.star', short: 'world.star', icon: 'star', says: 'world.saysStar', trial: true },
    inscribe: { name: 'keys.sealSkill', short: 'world.inscribe', icon: 'array', says: 'world.saysInscribe' },
    grand: { name: 'keys.grand', short: 'world.grand', icon: 'widen', says: 'world.saysGrand', takes: 'world.takesBeats' },
    unseal: { name: 'keys.unseal', short: 'world.unseal', icon: 'burst', says: 'world.saysUnseal', takes: 'world.takesCircle' },
  },
  slots: { q: 'keys.shift', e: 'keys.sealSkill', r: 'keys.grand', f: 'keys.unseal' },
  reasons: { circle: 'world.noCircle', beats: 'world.noBeats', away: 'world.circleAway', shut: 'world.circleShut' },
  around: (f, self) => ({ place: { at: self, ground: groundOf(f) } }),
  lit: (id, _, usable) => usable && id === 'grand',
  gauges: { r: Charge, f: Left },
  Meters,
  shares: { r: charged, f: (craft) => strokes(craft) / unseal.strokes },
  undoes: { slash: ['things.slash_seal'], pierce: ['things.pierce_seal'], crush: ['things.crush_seal'] },
  ends: 'f',
};
