/** The pages of the tower: what they say themselves. What they show has its words in the other areas. */
import { area } from '../phrase';
import names from './glossary';

export default area({
  // The menu, which is the pause
  settingsText: 'Keys, sound, picture and the colour of warnings',
  restartText: 'This run ends here, and a new one begins on its first floor',
  againText: 'The same foe once more',
  drillText: 'Back to the same moment',
  raceText: 'The same race once more, from its first floor',
  practiceText: 'The same practice once more, from its beginning',
  rushText: 'From the first gate, with new blades',
  paintText: 'Go round this moment and keep it as a picture',
  bookText: 'This duel ends here',
  toLobby: 'Back to the lobby',
  titleText: 'This run ends here',
  modeText: 'This run ends here. {line}',

  // The character
  noGifts: 'No blessing yet. A lotus opens between floors.',
  twin: 'With {blessing}: {effect}',
  lords: 'Lords who serve you',
  fresh: 'Every run begins anew. Rank, blades and blessings are won on the way up.',
  bestRun: 'Farthest run',
  souls: 'Foes met',
  forged: 'Blades forged',
  marks: 'Marks from duels',
  share: '{now} of {all}',

  // The arts
  blades: 'Flying blades',
  carried: 'Blades with you',
  merge: 'Two of a kind and tier become one of the next tier.',
  noBlades: 'No blade yet. The souls you take are forged into them.',
  formationRule: 'It changes as soon as the fight goes on.',
  nextArms: 'The next run begins with',

  // The map
  floors: 'Floors {from} to {to}',
  here: 'you are here',
  behind: 'behind you',
  clear: 'Clear sky',
  veiled: 'Omen not seen yet',
  hidden: 'Lord not seen yet',
  among: 'It can be: {names}',
  stranger: { one: 'one you have never met', other: '{n} you have never met' },
  next: 'The lord on floor {floor}',
  unknown: 'Nobody can tell who waits there. You will know when they rise.',
  before: 'Seasons behind you',
  omens: 'From floor {floor} on every season has an omen. It shows itself when the season begins.',
  duel: 'A duel has no way up. There is only the one before you.',
  gates: 'Gate {gate} of {gates}',

  // The records
  tabs: 'Records',
  trial: names.daily,
  runs: 'Runs',
  feats: 'Training',
  foes: 'Foes',
  upClose: 'See it up close',
  asSword: 'You fight here as the swordsman.',
  ofSword: 'For the swordsman alone.',
  readOnly: 'From here you can only read. What starts something new waits in the lobby.',
  readOwn: 'Back to the board',
  heat: 'Fervor {heat}: your blows are {damage} stronger and {speed} faster. Souls raise it, and it cools by itself.',

  // Practice
  ends: 'Whatever you start here ends the run that waits.',
});
