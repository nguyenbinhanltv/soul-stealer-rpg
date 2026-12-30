import { requested, type Feature } from '../../src/world/journey';

/** What WORLD_FEATURES opens, for the server and for the orders of its operator. */
export type Switches = {
  /** The features that a fighter has. */
  flags: Feature[];
  /** `account`: signing in without a fighter, and codes for a lost account. A switch of the server, no fighter knows of it.
   * So 'all' leaves it out, and the two below as well: `all,account,tower,season` is everything. */
  accounts: boolean;
  /** `tower` as well: the Tower on the account, and what its runs are worth here. It needs `account`. */
  tower: boolean;
  /** `season` as well: the seasons are shown, and what they bring is given. What counts for one follows from the calendar and
   * from nothing else, so switching this off and on again loses nothing. It needs `account`. */
  season: boolean;
  /** `ranked` as well as the arena and `account`: matches for a place. It is a feature of the fighter like the others, so
   * that it can be tried by some first, but it needs an account that nobody can lose. */
  ranks: boolean;
};
export function switchesOf(modes = ''): Switches {
  const names = modes.split(',').map((s) => s.trim()),
    accounts = names.includes('account'),
    wanted = requested(names.filter((s) => !['account', 'tower', 'season'].includes(s)).join(',')),
    ranks = accounts && (['realm', 'arena', 'ranked'] as const).every((f) => wanted.includes(f));
  return {
    accounts,
    ranks,
    tower: accounts && names.includes('tower'),
    season: accounts && names.includes('season'),
    flags: ranks ? wanted : wanted.filter((f) => f !== 'ranked'),
  };
}
