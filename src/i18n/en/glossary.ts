/**
 * What the game calls things. One name for each of them, the same in all three modes: a sentence that needs one takes it
 * from here. Names of skills stay Vietnamese wherever they are shown as names, and this is what they mean.
 * tests/i18n.test.ts holds the names that the rules and the open world still carry themselves against these.
 */
import { area } from '../phrase';

export default area({
  // The three modes
  tower: 'Infinite Tower',
  world: 'Open World',
  arena: 'Arena',

  // Who he is
  calling: 'Class',
  sword: 'Swordsman',
  fist: 'Brawler',
  seal: 'Seal Master',
  martialWay: 'Martial Way',
  innerWay: 'Qi Cultivation',

  // How far he has come: the realms of the open world, on both ways, and the ranks of a run in the tower
  realm: 'Realm',
  breakthrough: 'Breakthrough',
  cultivation: 'Cultivation',
  power: 'Might',
  martial1: 'Initiate',
  martial2: 'Tempered Bones',
  martial3: 'Open Meridians',
  martial4: 'Inner Force',
  martial5: 'Yielding Force',
  martial6: 'Command of Qi',
  martial7: 'Clear Mind',
  martial8: 'Deep Insight',
  martial9: 'Grandmaster',
  martial10: 'Return to Truth',
  inner1: 'Sense of Qi',
  inner2: 'Guided Qi',
  inner3: 'Opened Gates',
  inner4: 'Gathered Essence',
  inner5: 'Condensed Spirit',
  inner6: 'Command of Things',
  inner7: 'Mirrored Heart',
  inner8: 'Union with the World',
  inner9: 'True One',
  inner10: 'Return to the Source',
  rank1: 'Wanderer',
  rank2: 'Roaming Blade',
  rank3: 'Blade Hero',
  rank4: 'Sword Saint',
  rank5: 'Sword Demon',
  rank6: 'Soul Sovereign',
  rank2_fist: 'Roaming Fist',
  rank3_fist: 'Fist Hero',
  rank4_fist: 'Fist Saint',
  rank5_fist: 'Fist Demon',
  rank2_seal: 'Roaming Seal',
  rank3_seal: 'Seal Hero',
  rank4_seal: 'Seal Saint',
  rank5_seal: 'Seal Demon',
  // The ranks of the Tower are called this in both languages
  rankName1: 'Lãng Khách',
  rankName2: 'Kiếm Khách',
  rankName3: 'Kiếm Hào',
  rankName4: 'Kiếm Thánh',
  rankName5: 'Kiếm Ma',
  rankName6: 'Hồn Chủ',
  rankName2_fist: 'Quyền Khách',
  rankName3_fist: 'Quyền Hào',
  rankName4_fist: 'Quyền Thánh',
  rankName5_fist: 'Quyền Ma',
  rankName2_seal: 'Trận Khách',
  rankName3_seal: 'Trận Hào',
  rankName4_seal: 'Trận Thánh',
  rankName5_seal: 'Trận Ma',

  // What he fights with
  health: 'Health',
  poise: 'Poise',
  slash: 'Slash',
  parry: 'Parry',
  auto: 'Auto attack',
  dash: 'Dash',
  blade: 'Flying blade',
  fan: 'Fan of blades',
  moonSabre: 'Moon sabre',
  thunderSword: 'Thunder sword',
  mountainBreaker: 'Mountain breaker',
  formation: 'Formation',
  wheel: 'Blade wheel',
  myriad: 'Ten thousand swords',
  fervor: 'Fervor',
  intent: 'Sword intent',

  // What he gathers
  soul: 'Souls',
  ash: 'Ash',
  stone: 'Spirit stones',
  sigil: 'Sigil',
  blank: 'Blank',
  materials: 'Materials',

  // Where and when
  // A wave of the tower is a floor on screen, and every fifth one has a lord. The code goes on calling it a wave.
  floor: 'Floor',
  lordFloor: "Lord's floor",
  season: 'Season',
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
  winter: 'Winter',
  daily: 'Trial of the day',
  // The Tower with one to three hard rules, sworn before he sets out
  vowed: 'Tribulation',
  book: 'Book of souls',
  leaderboard: 'Leaderboard',
  school: 'Sword School',
});
