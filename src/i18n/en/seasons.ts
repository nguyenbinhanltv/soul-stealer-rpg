/** The seasons: when they are, on the boards of the Tower and of the arena alike, and what they leave with somebody. The
 * first one has a name of its own, which the operator gives it (docs/mmorpg/operations.md). */
import { area } from '../phrase';

export default area({
  span: 'Season',
  numbered: 'Season {n}',
  earlier: 'Earlier season',
  later: 'Later season',

  // When it is. The dates are in the time of whoever reads them
  at: '{time} on {date}',
  days: { other: '{n} days left, until {when}.' },
  hours: { other: '{n} hours left, until {when}.' },
  minutes: { one: '{n} minute left, until {when}.', other: '{n} minutes left, until {when}.' },
  ended: 'Ended at {when}.',
  next: '{season} begins at {when}.',
  unplanned: 'There is no date for the next season yet.',
  unheard: 'These dates could not be checked again since {when}.',

  nobody: 'Nobody is on the board of this season yet. The first run leads.',
  nobodyThen: 'Nobody fell in that season.',
  noneYet: 'No season has begun yet.',
  guestHere: 'Your runs count here.',
  guest: 'Only runs played after signing in count for the title at the end of the season.',

  // The profile
  floor: '{season}: floor {floor}',
  noFloor: '{season}: no run yet',
  // Where the board knows of a farther run than the account does
  unproven: 'Only runs played after signing in count for the title. The account has none this season yet.',
  proven: 'Only runs played after signing in count for the title. The account is on floor {floor}.',
  holds: 'So far this season: {title}.',
  ahead: { one: '{n} floor to {title}.', other: '{n} floors to {title}.' },
  honours: 'Titles from past seasons',
  of: '{title}, {season}',
  wear: 'Show with my name',

  // The titles of the Tower, the lowest first: the five watches of a night
  watch1: 'First Watch',
  watch2: 'Second Watch',
  watch3: 'Third Watch',
  watch4: 'Fourth Watch',
  watch5: 'Fifth Watch',
});
