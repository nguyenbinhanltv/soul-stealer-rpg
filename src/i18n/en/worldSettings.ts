/** Of the settings of the tower, those the open world goes by, in its own words. */
import { area } from '../phrase';
import names from './glossary';
import settings from './settings';

export default area({
  shared: `Shared with the ${names.tower}. Changes take effect at once.`,
  picture: settings.picture,
  audio: settings.audio,
  warnings: 'Warnings',
  motion: 'Motion',
  world: names.world,

  quality: settings.quality,
  adaptive: settings.adaptive,
  adaptiveHint: 'Less sharp when frames run long',
  sound: settings.sound,
  effects: 'Blades and foes',
  output: settings.output,
  warning: settings.warning,
  warningHint: settings.warningHint,
  patterns: settings.patterns,
  patternsHint: 'Rings to parry, dots where a slam lands, stripes to evade',
  flashes: settings.flashes,
  looks: 'Camera turns as you reach the harbour',
  rumble: settings.rumble,
  rumbleHint: 'On a perfect parry, or when you are hit',
  largeText: 'Large text',
  fieldMusic: 'Music of the world',
  fieldMusicHint: `Leaves the music of the ${names.tower} as it is`,
  others: 'Sounds of others',
  allyFx: 'Effects of allies',
  allyFxHint: 'Allied array areas and enemy blows always show',
  shake: settings.shake,

  allyFull: 'Full',
  allySoft: 'Less',
  allyOff: 'Minimal',
});
