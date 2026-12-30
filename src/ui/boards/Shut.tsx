/** A ladder that is not here: in its place one line says why, and the others beside it go on. */
import { useT } from '../../i18n/useT';
import type { ModeId } from '../../modes';
import type { Session } from '../../net/account';
import type { useSession } from '../lobby/useSession';
import { Button } from '../parts/Button';

type Missing = 'noFighter' | 'noBoards' | 'noRealms' | 'noRanks';
/** What stands between him and something that the server of the open world keeps. */
export type Why = Missing | 'asking' | 'away' | 'closed' | 'old';

/** Nothing if the way is free. `kept`: what the server says about it, once it knows who asks. */
export function whyNot({ reach, session }: ReturnType<typeof useSession>['known'], missing: Missing, kept: (session: Session) => boolean): Why | undefined {
  if (reach !== 'here') return reach;
  if (!session?.name || session.leaving) return 'noFighter';
  return kept(session) ? undefined : missing;
}

export function Shut({ mode, why, left, ask }: { mode: ModeId; why: Why; left?: number; ask?: () => void }) {
  const t = useT(mode);
  const words = () => {
    switch (why) {
      case 'asking':
        return t('lobby.asking');
      case 'old':
        return t('lobby.datedText');
      case 'away':
      case 'closed':
        return left === undefined ? t('lobby.retrying') : t(why === 'away' ? 'lobby.retryIn' : 'lobby.servicedFor', { n: left });
      default:
        return t(`ladders.${why}`);
    }
  };
  return (
    <div className="ladder__note">
      <p>{words()}</p>
      {ask && (why === 'away' || why === 'closed') && <Button onClick={ask}>{t('lobby.retry')}</Button>}
    </div>
  );
}
