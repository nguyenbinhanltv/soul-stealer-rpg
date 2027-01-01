/** What stands on the screen of the tower while he fights: his health, his blades, the floor and what is left of it. */
import { area } from '../phrase';
import names from './glossary';

export default area({
  screen: 'Run',
  ronin: 'Ronin',
  blades: 'Blades',
  skills: 'Skills',
  tools: 'Game controls',
  progress: 'Progress',
  notes: 'News',

  // Himself
  health: names.health,
  healthNow: '{now} of {most}',
  healthMail: '{now} of {most}, and {mail} of armour',
  souls: 'Souls {now} / {need}',
  soulsFor: 'Souls towards the next blade',
  soulsNow: '{now} of {need}',
  soulsWord: 'souls',
  edge: 'Souls in the katana',
  full: 'Full',
  ready: 'Ready',
  rank: 'Conquest Rank',
  rankWay: 'Progress to the next rank',
  rankGoal: '{points} points to {rank}',
  power: 'Power',

  // His blades
  spirits: 'Spirit blades',
  empty: 'Empty',
  tier: 'tier {tier}',
  home: 'at your side',
  away: 'in the field',
  returning: 'coming back',
  under: 'under your feet',
  awakened: 'awakened to {name}',
  answers: 'undoes the enemy in sight',
  bell: 'Bell',
  change: 'Change formation',
  formation: 'Change formation, now {name}',
  stance: 'Change stance, now {name}',
  stanceEdge: 'Edge',
  stanceGuard: 'Guard',

  // What he can do right now
  slash: names.slash,
  dash: names.dash,
  riding: 'Riding',
  tear: 'Tear free',
  issen: 'One flash',
  last: 'The last stroke',
  wheel: 'Wheel',
  moon: 'Huyền Nguyệt',
  moonShut: 'Khép Nguyệt',
  volley: 'Volley',
  release: 'Release',
  letGo: 'Let go',
  recall: 'Recall',
  rests: 'Ready in {seconds} s',
  recalling: 'Coming back',
  actions: 'Actions',
  lordNext: ', comes with the next One Flash',
  lordRests: ', rests',

  // A brawler, who has no blades: what the same places say for him
  force: 'Nội Lực',
  ronin_fist: names.fist,
  slash_fist: 'Punch',
  soulsFor_fist: 'Souls towards your next Nội Lực',
  lordNext_fist: ', comes with the next Liên Hoàn',
  kneels_fist: 'Beaten down. Liên Hoàn ends it',
  // A master of seals
  force_seal: 'Pháp Lực',
  ronin_seal: names.seal,
  slash_seal: 'Draw',
  soulsFor_seal: 'Souls towards your next Pháp Lực',
  lordNext_seal: ', comes with the next Khai Trận',
  kneels_seal: 'Beaten down. Khai Trận ends it',
  // His bare fists do not let the lightning go.
  laden_fist: { one: '1 skill hit left', other: '{n} skill hits left' },

  // The floor
  floor: 'Floor {floor}',
  floorOf: 'Map. Floor {floor}, {season}',
  lordShort: 'lord',
  leftShort: '{n} left',
  bolts: { one: 'The last bolt', other: '{n} bolts to come' },
  choose: 'Choose a blessing',
  between: 'Next floor is near',
  lordComes: 'A lord is coming',
  conquered: 'Conquered',
  foes: { one: '1 enemy left', other: '{n} enemies left' },
  gate: 'Break the gate, {n} left',
  laden: { one: '1 blow left', other: '{n} blows left' },
  lit: 'In the light',

  // The omens: what each of them means, and what it asks of him
  storm: 'Thunder Rain',
  stormBrief: 'Lightning seeks you',
  blood: 'Blood Moon',
  bloodBrief: 'Souls heal double',
  eclipse: 'Eclipse',
  eclipseBrief: 'Seek the light',

  // A lord, or a duel
  boss: 'Boss',
  bossHealth: '{name} health',
  phase: 'Phase {phase} of 2',
  bossBalance: '{name} balance',
  balanceStands: '{share}% shaken',
  balanceReels: 'Reeling',
  balanceSteady: 'Cannot be shaken',
  reels: 'Reeling. Dash to cut through',
  kneels: 'Beaten down. Dash to end it',
  roars: 'It roars. Nothing touches it',
  duel: 'Crossing swords',
  left: '{n} left',
  gates: 'Gate {gate}/{gates} · {time}',
  par: 'Good time {seconds} s',
  best: 'Your best {time}',

  // What comes from beyond the edge, and whom he races
  strikes: 'Incoming strikes',
  now: 'NOW',
  within: '{left}s',
  ghost: 'Ghost · {points} pts',
  ghostDone: 'Ghost finished · {points} pts',

  // The panel behind F3, and what stands over the picture while it is being made ready
  performance: 'Performance',
  missing: 'Reload the page to see this panel.',
  preparing: 'Preparing encounter…',
  shaders: 'Preparing shaders…',
  paused: 'Download paused · retrying in {seconds}s',

  // The coach of the sandbox, on his last cut
  locked: 'Action locked',
  repeated: 'Repeated press · wait {ms} ms',
  late: '{ms} ms late',
  early: '{ms} ms early',
  inWindow: 'In window · {ms} ms before impact',
});
