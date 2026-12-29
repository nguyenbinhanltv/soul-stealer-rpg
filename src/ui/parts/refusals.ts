import { NAME, type Refusal } from '../../../server/protocol';
import type { Say } from '../../i18n';

const LINES = {
  ticket: 'board.refusedTicket',
  result: 'board.refusedResult',
  request: 'board.refusedRequest',
  rules: 'board.refusedRules',
  code: 'board.refusedCode',
  busy: 'board.refusedBusy',
  down: 'board.refusedDown',
} as const satisfies Record<Exclude<Refusal, 'name'>, string>;

/** Why the leaderboard turned something down, in the words of the player. */
export const refusalOf = (t: Say, reason: Refusal): string =>
  reason === 'name' ? t('board.refusedName', { shortest: NAME.shortest, longest: NAME.longest }) : t(LINES[reason]);
