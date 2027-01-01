import type { Say } from '../../i18n';
import type { Seen } from '../../world/crafts/craft';
import { chain, full, lastsFor, skills, ward } from '../../world/crafts/fist';
import { percent } from '../format';
import { Gauge } from '../parts/Gauge';
import { Meter } from '../parts/Meter';
import type { Look } from './look';

const charged = ({ blows = 0 }: Seen) => Math.min(1, blows / full);
/** How much of a ward is left, and of the time in which Liên Hoàn can follow. */
const standing = ([since, notches, whole = lastsFor(notches)]: NonNullable<Seen['ward']>) =>
  Math.max(0, Math.min(1, 1 - (since - skills.ward.startup) / (whole - skills.ward.startup)));

/** A ward that runs out, and inside it the blows it has taken. */
const Ward = ({ craft }: { craft: Seen }) =>
  craft.ward ? <Gauge outer={standing(craft.ward)} inner={craft.ward[1] / ward.most} ready calls={craft.ward[1] === ward.most} /> : null;
const Blows = ({ craft }: { craft: Seen }) => <Gauge outer={charged(craft)} ready={charged(craft) === 1} />;
const Link = ({ craft }: { craft: Seen }) => (craft.link ? <Gauge outer={Math.min(1, craft.link[1] / chain.window)} ready /> : null);
/** The same for whoever cannot see the rings. */
function Meters({ craft, t }: { craft: Seen; t: Say }) {
  const blows = charged(craft);
  return (
    <>
      <Meter label={t('keys.quake')} value={blows} text={blows === 1 ? t('fight.full') : percent(blows)} />
      {craft.ward && <Meter label={t('keys.ward')} value={craft.ward[1] / ward.most} text={craft.ward[1] + ' / ' + ward.most} />}
    </>
  );
}

/** What a fist fighter sees of his skills. */
export const fist: Look = {
  skills: {
    rush: { name: 'keys.fistSkill', short: 'world.rush', icon: 'rush', says: 'world.saysRush', former: true },
    thunder: { name: 'keys.thunder', short: 'world.thunder', icon: 'thunder', says: 'world.saysThunder' },
    ward: { name: 'keys.ward', short: 'world.ward', icon: 'ward', says: 'world.saysWard' },
    ward_out: { name: 'keys.wardOut', short: 'world.wardOut', icon: 'release', says: 'world.saysWardOut', takes: 'world.takesWard' },
    quake: { name: 'keys.quake', short: 'world.quake', icon: 'quake', says: 'world.saysQuake', takes: 'world.takesBlows' },
    chain_thrust: { name: 'keys.chainThrust', short: 'world.chainThrust', icon: 'drive', says: 'world.saysChainThrust', takes: 'world.takesThunder', outside: 'world.saysChainGuard', before: { says: 'world.saysChainThrustBefore', takes: 'world.takesRush' } },
    chain_push: { name: 'keys.chainPush', short: 'world.chainPush', icon: 'push', says: 'world.saysChainPush', takes: 'world.takesWardOut', outside: 'world.saysChainGuard' },
    chain_whirl: { name: 'keys.chainWhirl', short: 'world.chainWhirl', icon: 'spin', says: 'world.saysChainWhirl', takes: 'world.takesQuake', outside: 'world.saysChainGuard' },
  },
  // What he hits with next decides how it ends.
  waits: { f: { name: 'keys.chain', short: 'world.chain', icon: 'chain' } },
  slots: { q: 'keys.thunder', e: 'keys.ward', r: 'keys.quake', f: 'keys.chain' },
  reasons: { blows: 'world.noBlows', hit: 'world.noHit', ward: 'world.noWard', held: 'world.armsBusy' },
  lit: (id, _, usable) => usable && id !== 'rush' && id !== 'thunder' && id !== 'ward',
  gauges: { e: Ward, r: Blows, f: Link },
  Meters,
  shares: { e: ({ ward }) => ward && standing(ward), r: charged, f: ({ link }) => (link ? Math.min(1, link[1] / chain.window) : 0) },
  undoes: { slash: ['world.chainWhirl'], pierce: ['world.thunder', 'world.chainThrust'], crush: ['world.thunder', 'world.quake', 'world.wardOut', 'world.chainPush'] },
  ends: 'f',
};
