/**
 * Which way leads on from the lobby, by what the server says about whoever is here. Nothing here asks or is drawn:
 * `useSession.ts` asks, and `Details.tsx` draws what becomes of it. The tower is not in here, because it is always open.
 */
import type { Session, Traveler } from '../../net/account';
import { progression } from '../../world/realms';
import type { Newcomer } from '../WorldEntry';

/** Before the first answer, with one, while the server is being serviced, while nobody answers, and on a page that is
 * older than the server. */
export type Reach = 'asking' | 'here' | 'closed' | 'away' | 'old';
/** The last answer stays while the next one is on its way, and while there is none. */
export type Known = { reach: Reach; session?: Session };

/** `open`: straight in. `sign`: to the provider first. `make`: there is no character yet. `link`: there is one without an
 * account. `look`: something about the account has to be settled, which the entry of the open world does. */
export type Door = Exclude<Reach, 'here'> | 'open' | 'sign' | 'make' | 'link' | 'look';

/** What only the entry of the open world can say or settle, before there is a way in. */
export const unsettled = ({ name, pending, leaving, note, moved, account }: Session) =>
  !!(pending || leaving || note || moved || (!name && (account?.until || account?.due || account?.waiting)));

/** The account was just recovered, or has no codes for the next time. The entry says more, but it keeps no character out. */
export const worthALook = ({ name, account }: Session) => !!(name && (account?.until || account?.due));

export function worldDoor({ reach, session }: Known): Door {
  if (reach !== 'here' || !session) return reach === 'here' ? 'asking' : reach;
  if (unsettled(session)) return 'look';
  if (session.name) return 'open';
  return session.account === null && session.provider ? 'sign' : 'make';
}

/** The arena is fought with the character of the open world, and only with one that belongs to an account. */
export function arenaDoor(known: Known): Door {
  const door = worldDoor(known);
  return door === 'open' && !known.session!.linked ? 'link' : door;
}

/** Straight to the choice of a class, where the server has one to offer. */
export const newcomerOf = ({ callings, invite, name, pending }: Session): Newcomer | undefined =>
  callings?.length && !name && !pending ? { callings, invite, confirm: false } : undefined;

/** How far a character has come, or nothing where the server keeps no realms. */
export const stageOf = ({ xp, passed, calling }: Pick<Traveler, 'xp' | 'passed' | 'calling'>) => (passed === undefined ? undefined : { ...progression(xp, passed), calling });
export type Stage = NonNullable<ReturnType<typeof stageOf>>;
