import { NAME, type Refusal } from '../../../server/protocol';

/** Why the leaderboard turned something down, in the words of the player. */
export const REFUSALS: Record<Refusal, string> = {
  name: `Use ${NAME.shortest} to ${NAME.longest} letters, digits or spaces.`,
  ticket: 'The leaderboard no longer knows this run.',
  result: 'The leaderboard did not accept this run.',
  request: 'The leaderboard did not accept this.',
  rules: 'The game has changed since this page was opened, so this run does not count.',
  code: 'This code is not known, or it has run out.',
  busy: 'Too many tries. Wait a moment.',
  down: 'The leaderboard cannot be reached.',
};
