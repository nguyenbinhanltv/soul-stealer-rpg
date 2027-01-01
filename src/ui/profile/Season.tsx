/** The season on the profile: how far he has come in it, how long it still lasts, and what those before have left him. */
import { useEffect, useState } from 'react';
import { latestAt, termAfter, UNHEARD_AFTER, type Calendar, type Term } from '../../../server/terms';
import type { Board } from '../../../server/protocol';
import { useT } from '../../i18n/useT';
import type { ModeId } from '../../modes';
import { placesOf, wearHonour, type Session } from '../../net/account';
import { readSeason } from '../../net/ladder';
import { belongsTo } from '../../net/tower';
import { markOf, shownOf, watchAt, watches, type Honour } from '../../world/terms';
import { titled } from '../arena/standing';
import { GuestNote } from '../boards/GuestNote';
import type { Known } from '../lobby/doors';
import { Button } from '../parts/Button';
import { Crest } from '../parts/Crest';
import { seasonName, SeasonNote, useTime } from '../parts/Season';

/** `term`: the season that runs, or the last one. `floor`: the farthest in it, or nothing as long as nobody has said. `proven`:
 * the farthest that counts for a title. */
type Sight = { calendar: Calendar; term?: Term; floor?: number; proven: number };
/** The account knows of the runs that were proven for it, and the board of every one from this browser, also without an
 * account. In the open world those only count if they belong to the same one. While the open world is away, the board may
 * have heard of the seasons later than this page. */
export function useSeason(mode: ModeId, { reach, session }: Known): Sight | undefined {
  const { season, tower } = session ?? {};
  const away = reach === 'away' || reach === 'closed', on = !!season || away;
  /** Nothing before it has answered, and null if it cannot be reached. */
  const [board, show] = useState<Board | null>();
  useEffect(() => {
    if (!on) return;
    const leaving = new AbortController();
    const learn = (next: Board | null) => leaving.signal.aborted || show(next);
    readSeason(leaving.signal).then(learn, () => learn(null));
    return () => leaving.abort();
  }, [on]);
  const calendar = (away && board?.calendar) || season, now = useTime(calendar);
  if (!calendar?.terms.length) return;
  const term = latestAt(calendar.terms, now), own = mode === 'tower' || !tower || belongsTo(tower.account);
  const proven = (season?.best?.term === term?.number && season?.best?.wave) || 0,
    counted = !own ? 0 : board && board.term === term?.number ? (board.you?.wave ?? 0) : undefined;
  // Neither of the two can be asked.
  const old = away && calendar === season && board !== undefined && now - calendar.now > UNHEARD_AFTER;
  return {
    calendar: old ? { ...calendar, unheard: calendar.now } : calendar,
    term,
    floor: proven || counted !== undefined ? Math.max(proven, counted ?? 0) : undefined,
    proven,
  };
}

/** What he gets for the Tower if it ended now. */
function Ahead({ mode, floor = 0, proven }: { mode: ModeId } & Pick<Sight, 'floor' | 'proven'>) {
  const t = useT(mode);
  const held = watchAt(proven), next = watches.find(({ from }) => from > proven);
  const lines = [
    floor > proven && (proven ? t('seasons.proven', { floor: proven }) : t('seasons.unproven')),
    held && t('seasons.holds', { title: titled(t, held) }),
    next && t('seasons.ahead', { n: next.from - proven, title: titled(t, next.id) }),
  ];
  return <p className="ladders__about">{lines.filter(Boolean).join(' ')}</p>;
}

function Honours({ mode, session, ask }: { mode: ModeId; session: Session; ask(): void }) {
  const t = useT(mode);
  const [state, turn] = useState<'idle' | 'busy' | 'failed'>('idle');
  const { season } = session;
  if (!season?.honours) return null;
  const { honours, terms } = season, shown = shownOf(season, placesOf(session));
  const wear = async (mark: string | null) => {
    turn('busy');
    const done = await wearHonour(mark).then(() => true, () => false);
    turn(done ? 'idle' : 'failed');
    if (done) ask();
  };
  const called = ({ title, term }: Honour) => t('seasons.of', { title: titled(t, title), season: seasonName(t, mode, terms.find(({ number }) => number === term) ?? { number: term }) });
  return (
    <>
      <h3 className="menu__label">{t('seasons.honours')}</h3>
      <ul className="honours">
        {honours.map((honour) => {
          const mark = markOf(honour), on = honour === shown;
          return (
            <li key={mark}>
              <Crest title={honour.title} large />
              <span>{called(honour)}</span>
              <Button aria-pressed={on} sending={state === 'busy'} onClick={() => void wear(on ? null : mark)}>
                {t('seasons.wear')}
              </Button>
            </li>
          );
        })}
      </ul>
      {state === 'failed' && <p role="alert">{t('lobby.refused')}</p>}
    </>
  );
}

export function Season({ mode, season: { calendar, term, ...climbed }, session, ask }: { mode: ModeId; season: Sight; session?: Session; ask(): void }) {
  const t = useT(mode), now = useTime(calendar);
  const called = term ?? termAfter(calendar.terms, now), runs = !!term && now < term.ends;
  return (
    <section className="ladders__one ladders__season">
      {called && <h3 className="menu__label">{seasonName(t, mode, called)}</h3>}
      <SeasonNote mode={mode} calendar={calendar} term={term?.number} />
      {runs && session?.account && session.season?.bring.includes('tower') && <Ahead mode={mode} {...climbed} />}
      {runs && <GuestNote mode={mode} session={session} />}
      {session && <Honours mode={mode} session={session} ask={ask} />}
    </section>
  );
}
