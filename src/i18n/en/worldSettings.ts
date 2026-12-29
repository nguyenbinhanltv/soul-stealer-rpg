/** The settings of the open world that the tower has not, and what it calls those that do something else there. */
import { area } from '../phrase';
import names from './glossary';

export default area({
  shared: `Shared with the ${names.tower}. Changes take effect at once.`,

  rumbleHint: 'On a perfect parry, or when you are hit',
  looks: 'Camera turns as you reach the harbour',
  effects: 'Blades and foes',
  effects_fist: 'Blows and foes',
  effects_seal: 'Blows and foes',

  largeText: 'Large text',
  fieldMusic: 'Music of the world',
  fieldMusicHint: `Leaves the music of the ${names.tower} as it is`,
  others: 'Sounds of others',
  allyFx: 'Effects of allies',
  allyFxHint: 'Allied array areas and enemy blows always show',
  allyFull: 'Full',
  allySoft: 'Less',
  allyOff: 'Minimal',
});
