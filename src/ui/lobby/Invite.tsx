/** Whom he can ask for a match before he has gone anywhere. It stands where the modes stand otherwise. The match itself needs
 * him in the arena, so the press takes him there, and from there his friend is asked. */
import { useEffect, useRef, useState } from 'react';
import { languageOf, type Say } from '../../i18n';
import { written } from '../../i18n/phrase';
import { useT } from '../../i18n/useT';
import { readFriends, type Company } from '../../net/account';
import { apart, type Friend } from '../../world/versus';
import { Button } from '../parts/Button';
import type { Call } from '../WorldEntry';

/** Seconds until it looks again. Friends come and go. */
const AGAIN = 8;

function useFriends() {
  const [company, tell] = useState<Company>(),
    [away, fail] = useState(false);
  useEffect(() => {
    const leaving = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const look = async () => {
      const found = await readFriends(leaving.signal).catch(() => undefined);
      if (leaving.signal.aborted) return;
      if (found) tell(found);
      fail(!found);
      timer = setTimeout(look, AGAIN * 1000);
    };
    void look();
    return () => {
      leaving.abort();
      clearTimeout(timer);
    };
  }, []);
  return { company, away };
}

function besides(t: Say, mine: number, { calling, might, busy }: Friend) {
  const far = mine === might ? t('arena.alike') : t(might > mine ? 'arena.stronger' : 'arena.weaker', { n: apart(mine, might) });
  return [t(`glossary.${calling}`), written(languageOf('tower'), might), far, busy && t('arena.busy')].filter(Boolean).join(', ');
}

interface Props {
  back(): void;
  ask(call: Call): void;
  busy: boolean;
  /** What became of the last press, if it did not lead on. */
  message: string;
}
export default function Invite({ back, ask, busy, message }: Props) {
  const t = useT('tower');
  const { company, away } = useFriends();
  const [even, choose] = useState(false);
  const way = useRef<HTMLButtonElement>(null);
  useEffect(() => way.current?.focus({ preventScroll: true }), []);
  const { might = 0, friends = [] } = company ?? {};
  return (
    <section className="lobby__invite" aria-labelledby="lobby-invite">
      <header>
        <h2 id="lobby-invite" className="display">
          {t('lobby.invite')}
        </h2>
        <Button ref={way} onClick={back}>
          {t('common.back')}
        </Button>
      </header>
      <p className="lobby__line" role="status">
        {message || (away ? t('lobby.friendsAway') : !company ? t('lobby.askingFriends') : t(friends.length ? 'lobby.inviteText' : 'lobby.noMates'))}
      </p>
      {friends.length > 0 && (
        <>
          {/* Before the names, because the press on one of them asks at once. */}
          <button type="button" className="lobby__even" aria-pressed={even} onClick={() => choose(!even)}>
            <i className="lozenge" data-on={even} />
            <span>
              {t('arena.even')} <span className="lobby__line">{t('lobby.evenNote')}</span>
            </span>
          </button>
          <p className="lobby__label">{t('arena.friends')}</p>
          <ul>
            {friends.map((friend) => (
              <li key={friend.id}>
                <button type="button" disabled={friend.busy} aria-disabled={busy || undefined} onClick={() => busy || ask({ id: friend.id, even })}>
                  <i className="lozenge" />
                  <span>
                    <span className="lobby__friend display">{friend.name}</span>
                    <span className="lobby__line">{besides(t, might, friend)}</span>
                  </span>
                  {!friend.busy && <span>{t('lobby.inviteOne')}</span>}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
