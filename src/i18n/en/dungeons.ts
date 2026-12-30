/** What is asked for in the fights of the dungeons, one line over the guardian, and what stands on the floor there. */
import { area } from '../phrase';

export default area({
  // The keeper of the coals and the shade of the kiln
  poundCoal: 'Lure the slam onto the coal pillar',
  poundBoth: 'Lure the slam onto both pillars',
  poundLeft: 'Lure the slam onto the last one · {mark}',
  twoValves: 'Close both valves before the first opens again',
  threeValves: 'Close all three valves before the first opens again',
  touch: 'Close it · {mark}',
  touchTwo: 'Close both · {mark}, {other}',
  lure: 'Lure a blow onto it · {mark}',
  touchOne: 'Close one valve · Lure a blow onto the other',
  touchTwoLure: 'Close two valves · Lure a blow onto the last',

  // The ferryman
  touchBoat: 'Touch the boat, then lead it to the anchor',
  catchBoat: 'Catch the drifting boat, then lead it to the anchor',
  leadBoat: 'Lead the boat to the anchor, away from the slam',
  boatStruck: 'The boat was knocked back · Touch it again, parry the slam or go round',

  // The two guards of the lanterns
  lightBoth: 'Light both lanterns, then parry or dodge',
  answerRed: 'Parry the red blow or dash through it',
  strike: 'Strike the {who}',

  // The lord of the bell
  sealsOn: 'Follow Water, Fire, Ice',
  sealsBack: 'Go back through Ice, Fire, Water',
  next: 'Next · {mark}',
  question: 'Keep the boat or break the bell',
  options: 'Choose: the boat steadies your feet, the bell puts fires out sooner',
  waitChoice: 'Whoever holds the checkpoint is choosing',

  coreOpen: 'The core is open · Attack',

  // On the floor
  coalPillar: 'Coal pillar',
  westPillar: 'West pillar',
  eastPillar: 'East pillar',
  northPillar: 'North pillar',
  southPillar: 'South pillar',
  westValve: 'West valve',
  eastValve: 'East valve',
  northValve: 'North valve',
  southValve: 'South valve',
  westLamp: 'West lantern',
  eastLamp: 'East lantern',
  northLamp: 'North lantern',
  southLamp: 'South lantern',
  boat: 'Boat',
  anchor: 'Anchor',
  water: 'Water',
  fire: 'Fire',
  ice: 'Ice',

  // Each of the two by himself
  westGuard: 'West Lantern Guard',
  eastGuard: 'East Lantern Guard',
});
