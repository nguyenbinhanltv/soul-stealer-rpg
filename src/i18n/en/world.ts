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
  noBlows: 'Not enough blows landed',
  noHit: 'Land another skill first',
  noWard: 'No ward is up',
  armsBusy: 'Your arms hold the ward',
  noBeats: 'Your circle must hit more',
  circleAway: 'Your circle is too far away',
  circleShut: 'No way to your circle',
  resting: '{n} s',

  // Under a thumb there is room for the name alone.
  rush: 'Song Kình',
  inscribe: 'Bày Trận',
  cast: 'Phi Kiếm',
  thrust: 'Xuyên Vân',
  wheel: 'Kiếm Luân',
  myriad: 'Vạn Kiếm',
  issen: 'Nhất Thiểm',
  ward: 'Hộ Thể',
  wardOut: 'Phát Kình',
  quake: 'Địa Chấn',
  chain: 'Liên Hoàn',
  chainThrust: 'Xuyên Tâm',
  chainPush: 'Đẩy Sơn',
  chainWhirl: 'Toàn Phong',
  shift: 'Di Trận',
  grand: 'Đại Trận',
  unseal: 'Khai Trận',

  // The page of techniques: what each of them does, and what it takes where that is no rest.
  saysCast: 'Throws your blades at a foe in reach.',
  saysThrust: 'Lunges straight ahead, through every foe on the way.',
  saysWheel: 'Blows that land raise your fervor, the outer ring round the button. From the notch on, your blades turn round you, and a second press throws them. While they turn, you cannot use Phi Kiếm.',
  saysMyriad: 'Guards, dodges and kills raise your sword intent, the inner ring round the button. Once it is full, this takes the place of Kiếm Luân: a rain of swords, then a great one.',
  saysIssen: 'A flurry of blows or a perfect guard opens a foe for a moment. Then you dash right through it with one heavy cut.',
  saysRush: 'Charges at your target and strikes twice.',
  saysWard: 'Crosses your arms, and you can walk behind them. They stop every blow from the front but those no guard can turn, like the ones of Quỷ Môn (Demon Gate). Each one they stop adds a notch and holds the ward longer. With three notches it goes off by itself. A dash or a fall loses it.',
  // In the Tower no blow from the front gets past them
  saysWard_fist: 'Crosses your arms, and you can walk behind them. They stop every blow from the front, and shake a lord whose blow meets them. Each one they stop adds a notch and holds the ward longer. With three notches it goes off by itself. A dash or a fall loses it.',
  saysWardOut: 'Press again while Hộ Thể stands to throw everything it has stopped at the foes ahead. The more notches, the farther and harder.',
  saysQuake: 'Blows that land fill the ring round the button. Once it is full you strike the ground and floor the smaller foes around you. A moment later the same spot bursts again, wider.',
  saysChainThrust: `For 4 seconds after Song Kình lands: two low blows, then one fist through every foe in line. Outside the ${names.arena} you can guard right after the second blow and skip the last.`,
  saysChainPush: `For 4 seconds after Phát Kình lands: two low blows, then both palms push the smaller foes ahead back. Outside the ${names.arena} you can guard right after the second blow and skip the last.`,
  saysChainWhirl: `For 4 seconds after Địa Chấn lands: two low blows, then one full turn that hits every foe around you. Outside the ${names.arena} you can guard right after the second blow and skip the last.`,
  saysInscribe: 'Draws a circle in front of you to meet your foes. You can lay it before they come.',
  saysShift: 'Trades places with your circle, up to 12 m away. You glide to where it was, and no blow stops you on the way. It opens again where you stood.',
  saysGrand: 'Each hit of your circles adds to the ring round the button. Once it is full, your circles grow from 3 m to 5 m, strike everyone inside and hit harder from then on. Circles that have grown add nothing.',
  saysUnseal: 'Ends your circles at once and lands all the hits they have left in one burst of their element. The sooner you use it, the harder it hits. Press it when your foes are about to walk out.',
  takesHeat: 'Enough fervor',
  takesIntent: 'Full intent',
  takesOpening: 'An open foe',
  takesWard: 'During Hộ Thể',
  takesBlows: 'Enough blows',
  takesRush: 'After Song Kình',
  takesWardOut: 'After Phát Kình',
  takesQuake: 'After Địa Chấn',
  takesBeats: 'Enough hits',
  takesCircle: 'A circle nearby',

  closed: `The ${names.world} is down for maintenance. You can still play the ${names.tower}.`,
});
