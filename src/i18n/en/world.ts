/** The way into the open world and out of it. */
import { area } from '../phrase';
import names from './glossary';

export default area({
  leave: `Back to the ${names.tower}`,
  entry: `${names.world} · Bến Đèn`,

  // Why a skill did nothing. `n` is what is left of its rest in seconds.
  noFoe: 'No foe in reach',
  noCircle: 'No circle',
  noHeat: 'Not enough fervor',
  noOpening: 'No foe is open',
  noBlades: 'The blades are in the wheel',
  resting: '{n} s',

  // Under a thumb there is room for the name alone.
  rush: 'Song Kình',
  inscribe: 'Bày Trận',
  cast: 'Phi Kiếm',
  thrust: 'Xuyên Vân',
  wheel: 'Kiếm Luân',
  myriad: 'Vạn Kiếm',
  issen: 'Nhất Thiểm',

  // The page of techniques: what each of them does, and what it takes where that is no rest.
  saysCast: 'Throws your blades at a foe in reach.',
  saysThrust: 'Lunges straight ahead, through every foe on the way.',
  saysWheel: 'Blows that land raise your fervor, the outer ring round the button. From the notch on, your blades turn round you, and a second press throws them. While they turn, you cannot use Phi Kiếm.',
  saysMyriad: 'Guards, dodges and kills raise your sword intent, the inner ring round the button. Once it is full, this takes the place of Kiếm Luân: a rain of swords, then a great one.',
  saysIssen: 'A flurry of blows or a perfect guard opens a foe for a moment. Then you dash right through it with one heavy cut.',
  saysRush: 'Charges at your target and strikes twice.',
  saysInscribe: 'Draws a circle in front of you to meet your foes. You can lay it before they come.',
  takesHeat: 'Enough fervor',
  takesIntent: 'Full intent',
  takesOpening: 'An open foe',

  closed: `The ${names.world} is down for maintenance. You can still play the ${names.tower}.`,
});
