import type { Say } from '../../i18n';
import type { Seen } from '../../world/crafts/craft';
import { full, heat, opening } from '../../world/crafts/sword';
import { percent } from '../format';
import { Meter } from '../parts/Meter';
import { Gauge } from '../parts/Gauge';
import type { Look } from './look';

const filled = ({ heat = 0, intent = 0 }: Seen) => [heat, intent].map((n) => Math.min(1, n / full));
/** Heat runs outside, with a notch from where on the wheel turns, and intent inside. */
function Rings({ craft }: { craft: Seen }) {
  const [warm, clear] = filled(craft);
  return <Gauge outer={warm} notch={heat.ready / full} inner={clear} ready={warm >= heat.ready / full || !!craft.wheel} calls={clear === 1} />;
}
/** The same for whoever cannot see the rings. */
function Meters({ craft, t }: { craft: Seen; t: Say }) {
  const [warm, clear] = filled(craft);
  return (
    <>
      <Meter label={t('glossary.fervor')} value={warm} text={percent(warm)} />
      <Meter label={t('glossary.intent')} value={clear} text={clear === 1 ? t('fight.full') : percent(clear)} />
    </>
  );
}

/** What a swordsman sees of his skills. */
export const sword: Look = {
  skills: {
    cast: { name: 'keys.swordSkill', short: 'world.cast', icon: 'volley', says: 'world.saysCast' },
    thrust: { name: 'keys.thrust', short: 'world.thrust', icon: 'pierce', says: 'world.saysThrust' },
    moon: { name: 'keys.moon', short: 'world.moon', icon: 'moon', says: 'world.saysMoon', trial: true },
    moon_shut: { name: 'keys.moonShut', short: 'world.moonShut', icon: 'moon', says: 'world.saysMoonShut', takes: 'world.takesMoon', trial: true },
    wheel: { name: 'keys.swordWheel', short: 'world.wheel', icon: 'whirl', says: 'world.saysWheel', takes: 'world.takesHeat' },
    myriad: { name: 'keys.swordRain', short: 'world.myriad', icon: 'rain', says: 'world.saysMyriad', takes: 'world.takesIntent' },
    issen: { name: 'keys.issen', short: 'world.issen', icon: 'flash', says: 'world.saysIssen', takes: 'world.takesOpening' },
  },
  // Both of them stand on R.
  slots: { q: 'keys.thrust', e: 'keys.swordSkill', r: 'keys.swordRing', f: 'keys.issen' },
  reasons: { heat: 'world.noHeat', opening: 'world.noOpening', blades: 'world.noBlades' },
  around: ({ craft }, self, actors) => {
    const open = new Set(craft?.open?.map(([id]) => id));
    return { open: open.size > 0 && !!opening(self, actors, ({ id }) => open.has(id)) };
  },
  lit: (id, craft, usable) => (id === 'wheel' ? !!craft.wheel : usable && (id === 'issen' || id === 'myriad' || id === 'moon_shut')),
  gauges: { r: Rings },
  Meters,
};
