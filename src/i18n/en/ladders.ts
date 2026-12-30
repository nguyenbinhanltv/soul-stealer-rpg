/** The page of the boards and the profile: the ladders of all modes, wherever they are opened from. */
import { area } from '../phrase';
import names from './glossary';

export default area({
  tabs: 'Boards',
  dungeons: 'Dungeons',

  title: 'Profile',
  /** The ladder of the arena. */
  rank: 'Rank',
  floorAt: 'Floor {floor}',
  noFloor: 'No run yet',
  bestRun: '{points} points in {time}',
  bestRunAs: '{run}, as a {name}',
  firstLord: 'The first lord waits on floor {floor}.',
  nextLord: { one: 'The next lord waits on floor {floor}, {n} floor further up.', other: 'The next lord waits on floor {floor}, {n} floors further up.' },
  towerWay: 'Way to the next lord',
  cultivated: '{n} cultivation',
  nextRealm: 'Next: {realm}',
  rated: { one: '{points} points after {n} match', other: '{points} points after {n} matches' },

  // Why a ladder is not there. The others go on without it.
  noFighter: `This needs a character in the ${names.world}.`,
  noBoards: 'The server has not opened this board yet.',
  noRealms: 'The server has not opened the realms yet.',
  noRanks: 'There are no ranked matches yet.',
});
