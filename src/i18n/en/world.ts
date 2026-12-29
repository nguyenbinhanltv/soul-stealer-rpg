/** The way into the open world and out of it. */
import { area } from '../phrase';
import names from './glossary';

export default area({
  leave: `Back to the ${names.tower}`,
  entry: `${names.world} · Bến Đèn`,

  // Why a skill did nothing. `n` is what is left of its rest in seconds.
  noFoe: 'No foe in reach',
  noCircle: 'No circle',
  resting: '{n} s',

  closed: `The ${names.world} is down for maintenance. You can still play the ${names.tower}.`,
});
