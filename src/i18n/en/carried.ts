/**
 * What the page says before a dictionary is there, and when files cannot be had, of which a dictionary may be one. It
 * carries these lines with it.
 */
import { area } from '../phrase';

export default area({
  loading: 'Loading',
  almostReady: 'Almost ready',
  reload: 'Reload',
  failed: 'Something went wrong',
  failedHint: 'The game stopped for an unknown reason.',
  noWebgl: 'This browser could not start WebGL 2. Turn on hardware acceleration or try another browser, then reload.',
  // The glossary may not be here yet. tests/i18n.test.ts sees to it that the name is the same.
  stale: 'Could not enter the Open World',
  staleHint: 'There is a new version of the game, or the connection was lost. Reload the page to go on.',
});
