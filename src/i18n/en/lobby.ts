/** The lobby: the way into each mode, and who is here. */
import { area } from '../phrase';
import names from './glossary';

export default area({
  /** The name of the game is the same in every language. */
  game: 'Hồn Kiếm',
  modes: 'Modes',

  // One line under each mode: what it is, or why it is shut
  towerLine: 'Alone against floor after floor',
  towerBest: 'Best: floor {floor}',
  worldLine: 'Bến Đèn, among other players',
  arenaLine: 'One on one, with your own gear',
  worldGuest: 'Sign in to have your character on every device',
  arenaGuest: `Needs an ${names.world} character`,
  /** The same four where an account is enough for the arena. */
  evenLine: 'One on one, on equal terms or with your own gear',
  evenGuest: 'All you need is an account',
  needsCode: 'Needs an invite code',
  arenaUnlinked: 'Needs a character with an account',
  needsNet: 'Needs a connection',
  serviced: 'The server is being serviced',
  dated: 'Needs the new version of the game',
  attention: 'Your account needs a look first',
  leaving: '{name} is waiting to be deleted',

  // The tower
  ownCalling: '{name}, like your fighter',
  swordPlays: 'Souls circle you as flying swords, while you slash, parry and dash.',
  fistPlays: 'No blade: one blow opens the next, and raised arms stop even a boss.',
  sealPlays: 'Keep away: lure them into the circle you have drawn, then burst it.',
  startWith: 'Start with',
  firstSeason: 'First season',
  enterTower: 'Enter the Tower',
  dailyNote: 'new every day',

  // The open world
  standing: 'Standing at',
  dock: 'Bến Đèn',
  lake: 'Băng Hồ',
  next: 'Next',
  /** A realm has three stages, and a door behind the last of some. */
  stage1: 'early stage',
  stage2: 'middle stage',
  stage3: 'late stage',
  complete: 'complete',
  stageOf: '{realm}, {stage}',
  untilNext: '{left} cultivation to go',
  atDoor: 'Enough cultivation. Take the trial at the pier.',
  merit: 'Mark of merit',
  enterWorld: 'Enter the world',
  goesOn: '{name} is waiting for you at the pier.',
  asking: 'Asking the server who you are…',
  makeText: 'Choose a class, give your character a name, and step ashore at Bến Đèn.',
  haveOne: 'I have a character',
  guestText: `Your ${names.world} character lives on the server. What you have in the Tower stays on this device.`,
  /** The same where the Tower can hang on the account. */
  guestJoinText: `Your ${names.world} character lives on the server. What you have in the Tower can go onto the account too. You see both sides first.`,
  signIn: 'Sign in with {provider}',
  code: 'Use a recovery code',
  asGuest: 'Play without an account',
  company: `You team up and play with others in the ${names.world}.`,

  // The arena
  arenaText: `You fight as your ${names.world} character, with the gear they wear.`,
  arenaSignText: `The Arena uses your ${names.world} character and gear. Sign in, make a character, then come back here.`,
  arenaMakeText: `The Arena uses your ${names.world} character and gear. Make a character, then come back here.`,
  arenaLinkText: 'Only a character with an account may fight here. Sign in once, and {name} is yours on every device.',
  evenSignText: 'Sign in, choose a class, and fight. Both sides use standard stats, so it is an even match.',
  evenMakeText: 'Choose a class and a name, and fight. Both sides use standard stats, so it is an even match.',
  /** The two cards, for whoever can fight on equal terms too. */
  evenCard: 'Standard stats, any class',
  ownCard: 'Your character and gear',
  ownNeeds: 'Needs a character there',
  onlyArena: `So far {name} can only enter the Arena. An invite code takes the same character into the ${names.world}.`,
  giveCode: 'Enter an invite code',
  enterArena: 'Enter the Arena',
  make: 'Make a character',
  invite: 'Invite a friend',
  inviteOne: 'Invite',
  evenNote: 'both use standard stats',
  inviteText: 'Pick somebody. You wait in the Arena, and they get your challenge.',
  askingFriends: 'Looking who is online…',
  /** A party ends soon after somebody leaves the world, so only the guild is promised here. */
  noMates: 'Guild mates show up here while they are in the Open World or the Arena.',
  friendsAway: 'Cannot see who is online. Trying again.',

  // When there is no way in
  retryIn: { one: 'Cannot reach the server. Trying again in {n} second.', other: 'Cannot reach the server. Trying again in {n} seconds.' },
  servicedFor: {
    one: 'The server is being serviced. Trying again in {n} second.',
    other: 'The server is being serviced. Trying again in {n} seconds.',
  },
  retrying: 'Trying again…',
  retry: 'Try again',
  towerWorks: `You can still play the ${names.tower}.`,
  datedText: 'The game has changed since this page was opened.',
  attentionText: 'There is something about your account to settle before you go in.',
  leavingText: '{name} will be deleted on {date}, unless you keep them.',
  look: 'Have a look',
  refused: 'The server did not answer. Try again.',

  // Who is here
  guest: 'Guest',
  signInShort: 'Sign in',
  keepLong: 'Sign in to keep this character',
  signedIn: 'Signed in',
  nobody: 'No character yet',
  /** Nothing that keeps him out. */
  worthALook: 'Check your account',
  parting: 'Waiting to be deleted',
  offline: 'Offline',
  unreached: 'Server out of reach',
  account: 'Account',

  // On the pages that open from here
  sandboxText: `Practice, ${names.school}, expedition and boss rush`,
});
