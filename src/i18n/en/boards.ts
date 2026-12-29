/** The boards of the open world. */
import { area } from '../phrase';

export default area({
  tabs: 'Boards',
  dungeons: 'Dungeons',
  byRealm: 'Ranked by cultivation. On a tie, whoever got there first stands higher. Updated every minute.',
  byTime: 'Only the time spent fighting counts, and the same party has to clear every fight. Clears from before this board have no time.',

  dungeon: 'Dungeon',
  back: 'Previous dungeon',
  on: 'Next dungeon',
  mode: 'Difficulty',
  story: 'Story',
  hard: 'Perilous',
  people: 'People',
  party: { one: '1 person', other: '{n} people' },
  more: 'and {n} more',

  nobody: 'No times here yet. The first to clear it takes the lead.',
  empty: 'Nobody has any cultivation yet.',
});
