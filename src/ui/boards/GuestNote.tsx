import { useT } from '../../i18n/useT';
import type { ModeId } from '../../modes';
import type { Session } from '../../net/account';

/** Whoever plays without an account is on the board of the season like everybody, and gets nothing at its end, for these runs
 * not after signing in either. Said only where there is an account to be had, and to be shown only while the season runs.
 * `board`: it stands on the board that they count on. */
export function GuestNote({ mode, session, board }: { mode: ModeId; session?: Session; board?: boolean }) {
  const t = useT(mode);
  if (session?.account !== null || !session.season?.bring.includes('tower')) return null;
  return <p className="season-note">{[board && t('seasons.guestHere'), t('seasons.guest')].filter(Boolean).join(' ')}</p>;
}
