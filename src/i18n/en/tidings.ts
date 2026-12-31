/** What the region, the rooms and the matches tell a player while he is out there. None of it is written into the
 * journal. */
import { area } from '../phrase';

export default area({
  // Quests along the road
  wayOpened: 'Shortcut opened · The old shrine and the snow dock',
  tabletKept: 'You will come back to life at this tablet',
  bridgeDown: 'The bamboo bridge is down',
  firstLamp: 'The first lantern · Break Quỷ Môn (Demon Gate)',
  threeLamps: 'All three lanterns · You can cross to Băng Hồ',
  mounted: 'Mounted · 25% faster on the road',
  dismounted: 'Dismounted',
  wardSet: 'Trấn Lộ (Guarded Road) · 30 s',
  shortcut: 'Shortcut · {place}',

  // Being led
  ledNoMore: 'No longer in the same party · You are not led any more',
  ledStopped: 'You are not led any more',
  ledIntoFight: 'A fight · Stopped',
  ledIntoBlow: 'Watch out for the blow · Stopped',
  mateGone: 'Your companion is no longer here · Stopped',
  mateReached: 'You have reached {who}',
  reached: 'You have reached {place}',
  wayBlocked: 'The way is blocked · Choose another one',
  wayShut: 'The way has closed · Look at the map',
  mateTooFar: 'Your companion is still far away · The guide has stopped',

  // The gate
  gateStands: 'Time is up · Quỷ Môn (Demon Gate) still stands',
  gateIdle: 'More than 45 seconds without a blow · Next time strike until the gate breaks',
  gateNoShare: 'No share yet · Strike the gate or parry its keepers',

  // Why the hunt that goes on by itself came to an end
  haltTime: 'Time is up',
  haltBag: 'The bag is full',
  haltDay: 'Nothing left for today',
  haltHurt: 'You need to recover',
  haltGoods: 'Enough materials',
  haltEmpty: 'No targets left',
  haltYield: 'The camp is left to others',
  haltBlocked: 'The way is blocked',
  haltLost: 'Connection lost',
  haltFell: 'You fell',
  haltSpecial: 'A special place',
  haltServer: 'The server is pausing',
  haltRegion: 'You changed the region',
  haltPause: 'Paused',
  haltLeft: 'You left the world',
  haltSession: 'The game went on in another tab',
  haltHand: 'You took over',
  haltStopped: 'Stopped',

  // Gathering for a dungeon or a hunt
  dungeonReady: '{dungeon} · Open Companions to confirm',
  huntReady: '{grade} hunt · Open the page Hunts to confirm',
  inHunt: 'You are on a hunt',
  inDungeon: 'You are in a dungeon',
  queueMoved: 'You left the queue · Wait at Bến Đèn, out of any fight',
  queueUnfit: 'You left the queue · These cannot go together',
  queueHolder: 'Whoever held the checkpoint has left · The queue is closed',
  queueOver: 'The wait for a party is over',
  notReady: 'Not ready: {names}',
  seekMore: 'Looking for others',
  confirmAgain: 'Open Companions to confirm again',
  runLate: 'Time is up',
  runFallen: 'The whole party has fallen',
  runLeft: 'You left the hunt',
  runWon: 'The lord is defeated',
  huntPaid: 'You keep the pay for {n} of {all} stages',

  // Matches
  matchOff: 'Match cancelled · No result',
  challenged: '{who} asks you for a match',
  challengedEven: '{who} asks you for a match · Equal strength',
  friendAsks: '{who} asks you for a match in the Arena',
  friendAsksEven: '{who} asks you for a match in the Arena · Equal strength',
  otherLeft: 'Your opponent is gone · Still searching',
  seekStopped: 'The search has ended',
  duelAsked: '{who} asks you for a lantern duel · Open Companions',
  flagDown: 'Your flag is down · No opponent came',
  warShort: 'One of your side is missing · The substitute comes in at the break',
  warCallsSub: 'Your side is short · Open Lantern duel to stand ready',
  warOpen: 'The lantern war is on · Open Lantern duel to stand ready',
  placeGiven: 'You gave your place to {who}',
  subEnters: '{who} comes in',

  // The connection
  arenaBack: 'Connected to the Arena again',
  regionBack: 'Connected to the region again',
  arenaRests: 'The Arena is being restored…',
  regionRests: 'The region is being restored…',
  arenaEntered: 'You are in the Arena',
  arenaLeft: 'You left the Arena',
  arrived: 'You have arrived at {place}',
  dealAsked: '{who} asks you to trade · Open Companions, page Dock market',

  // What a member of the party calls
  calledHere: '{who} · Come here',
  calledDanger: '{who} · Danger',
  calledHome: '{who} · Back to the dock',

  // What the companion found
  birdOre: 'Lantern Bird · Ore near {place}',
  birdReed: 'Lantern Bird · Bamboo near {place}',
  foxCall: 'Bamboo Fox · {call} · {n} m',
  foxCallLake: 'Bamboo Fox · {call} · over at Băng Hồ',
  foxCallShore: 'Bamboo Fox · {call} · over at Bến Đèn',
  foxCamp: 'Bamboo Fox · Foes left at {place}',

  // What somebody fell to
  fellBy: '{who} · {how}',
  fellSweep: 'A wide sweep · Dash past the edge of the fan',
  fellQuake: 'The ground shook · Get out of the ring',
  fellGate: 'A lane from Quỷ Môn (Demon Gate) · Dash sideways past its edge',
  fellWisp: 'A soul shot · Dash as the ring closes',
  fellBrute: 'A ground slam · Get behind it',
  fellHusk: 'A claw · Parry as the fan closes',
  fellBamboo: 'Falling bamboo · Dash sideways',

  // Of the last visit
  lastKept: 'Last saved',
});
