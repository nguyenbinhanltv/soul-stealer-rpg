/** The way into the open world and out of it. */
import { area } from '../phrase';
import names from './glossary';

export default area({
  leave: `Back to the ${names.tower}`,
  entry: `${names.world} · Bến Đèn`,
  closed: `The ${names.world} is down for maintenance. You can still play the ${names.tower}.`,
});
