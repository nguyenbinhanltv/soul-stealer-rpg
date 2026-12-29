/** The arena, before a match and during it. */
import { area } from '../phrase';
import names from './glossary';

export default area({
  enter: `Enter the ${names.arena}`,
  leave: `Leave the ${names.arena}`,
  unlinked: `Link an account to enter the ${names.arena}.`,
  find: 'Find an opponent',
  answer: 'See the challenge',
  search: 'Fights',
  record: 'Results',

  // Whoever is there
  nobody: 'Nobody is free yet. Raise your flag and wait for an opponent.',
  rooms: '{on} of {limit} rings in use',
  asks: '{name} challenges you',
  asksEven: '{name} challenges you with equal strength',
  waits: 'Waiting for {name}',
  flagged: 'Your flag is up ({kind}). Whoever raises the same one fights you.',
  flying: 'Flag up: {kind}',
  resting: 'You can fight again in {seconds} s',
  barred: 'You cannot fight at the moment.',

  // With what
  strength: 'Strength',
  own: 'Your own',
  even: 'Equal',
  ownText: 'Health, power and speed are those of your fighter. Animals, blessings and single-use items do not count.',
  relicsText: 'Robes and jades have no effect in a match either.',
  evenText: 'Both fight with the plain numbers of their class.',
  ring: `The match is held in the ${names.arena}. You come back here afterwards.`,

  raise: 'Raise your flag',
  lower: 'Lower the flag',
  challenge: 'Challenge',
  accept: 'Accept',
  decline: 'Decline',
  withdraw: 'Withdraw',

  // Both sides beside each other
  you: 'You',
  base: 'Class',
  forge: 'Reinforcement',
  weapon: 'Weapon',
  charm: 'Charm',
  skills: 'Skills',
  line: 'Engraving',
  blow: 'Blow',
  // The second button, which every class has another skill on.
  swordSecond: names.blade,
  fistSecond: 'Song Kình',
  sealSecond: 'Bày Trận',
  recovery: 'Recovery',
  seconds: '{n} s',

  // The match
  begins: 'Begins in {seconds} s',
  tally: 'Dealt {mine}% · Took {theirs}%',
  over: 'When time runs out, whoever has the larger share of health left wins. Leaving the ring gives the match away.',
  call: 'Call it off',
  concede: 'Give up',
  concedeAsk: 'This match counts as lost.',
  concedeSure: 'Yes, give up',
  goOn: 'Fight on',
});
