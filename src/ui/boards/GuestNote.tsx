import { useT } from '../../i18n/useT';
import type { ModeId } from '../../modes';
import type { Session } from '../../net/account';

/** Whoever plays without an account is on the board of the season like everybody, and gets nothing at its end, for these runs
 * not after signing in either. Said only where there is an account to be had, and to be shown only while the season runs. */
export function GuestNote({ mode, session }: { mode: ModeId; session?: Session }) {
  const t = useT(mode);
  return session?.account === null && session.season?.bring.includes('tower') ? <p className="season-note">{t('seasons.guest')}</p> : null;
}
