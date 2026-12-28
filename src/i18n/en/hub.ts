/** The pages that lie over a fight, in the frame that every mode shares. */
import { area } from '../phrase';

export default area({
  groups: 'Pages',
  character: 'Character',
  arts: 'Arts',
  map: 'Map',
  company: 'Company',
  records: 'Records',
  menu: 'Menu',

  close: 'Close',
  // The one button straight back: on with a fight that stands still, or into one that has gone on.
  resume: 'Continue',
  rejoin: 'Back to the fight',
  stopped: 'Fight paused',
  state: 'State of the fight',
  checking: 'Checking…',
  sending: 'Sending…',
  soon: 'There is nothing on this page yet.',
});
