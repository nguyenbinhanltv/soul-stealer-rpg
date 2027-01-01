/**
 * Which way leads on from the lobby, by what the server says about whoever is here. Nothing here asks or is drawn:
 * `useSession.ts` asks, and `Details.tsx` draws what becomes of it. The tower is not in here, because it is always open.
 */
import type { Session, Traveler } from '../../net/account';
import type { Ladder } from '../../world/ranks';
import { progression } from '../../world/realms';
import type { Newcomer } from '../WorldEntry';

/** Before the first answer, with one, while the server is being serviced, while nobody answers, and on a page that is
 * older than the server. */
export type Reach = 'asking' | 'here' | 'closed' | 'away' | 'old';
/** The last answer stays while the next one is on its way, and while there is none. */
export type Known = { reach: Reach; session?: Session };

/** `open`: straight in. `sign`: to the provider first. `make`: there is no character yet. `link`: there is one without an
 * account. `look`: something about the account has to be settled, which the entry of the open world does. `code`: it has
 * only been let into the arena, and the entry takes an invitation for the rest. */
export type Door = Exclude<Reach, 'here'> | 'open' | 'sign' | 'make' | 'link' | 'look' | 'code';

/** What only the entry of the open world can say or settle, before there is a way in. */
export const unsettled = ({ name, pending, leaving, note, moved, account }: Session) =>
  !!(pending || leaving || note || moved || (!name && (account?.until || account?.due || account?.waiting)));

/** The account was just recovered, or has no codes for the next time. The entry says more, but it keeps no character out. */
export const worthALook = ({ name, account }: Session) => !!(name && (account?.until || account?.due));

export function worldDoor({ reach, session }: Known): Door {
  if (reach !== 'here' || !session) return reach === 'here' ? 'asking' : reach;
  if (unsettled(session)) return 'look';
  if (session.name) return session.arenaOnly ? 'code' : 'open';
  return session.account === null && session.provider ? 'sign' : 'make';
}

/** The arena is fought only with a character that belongs to an account. With equal numbers it may be one that is not let into
 * the open world yet, and with its own strength it has to be one of there, wherever both are to be had. */
export function arenaDoor(known: Known, of: Ladder = 'even'): Door {
  const door = worldDoor(known);
  if (door === 'code') return of === 'own' && known.session!.even ? 'code' : 'open';
  return door === 'open' && !known.session!.linked ? 'link' : door;
}
/** Which of the two he finds chosen who has not chosen yet: that of his fighter, or the one that takes none. */
export const streamOf = ({ name, arenaOnly }: Session): Ladder => (name && !arenaOnly ? 'own' : 'even');

/** Whether an account alone leads on into the arena. */
export const evenFor = ({ even, account }: Session) => !!(even && account);
/** Straight to the choice of a class, where the server has one to offer. For the `arena` an account does instead of an invitation. */
export const newcomerOf = ({ callings, invite, name, pending, ...rest }: Session, arena = false): Newcomer | undefined =>
  callings?.length && !name && !pending
    ? { callings, confirm: false, ...(arena && evenFor(rest as Session) ? { invite: false, arena } : { invite }) }
    : undefined;

/** How far a character has come, or nothing where the server keeps no realms. */
export const stageOf = ({ xp, passed, calling }: Pick<Traveler, 'xp' | 'passed' | 'calling'>) => (passed === undefined ? undefined : { ...progression(xp, passed), calling });
export type Stage = NonNullable<ReturnType<typeof stageOf>>;
