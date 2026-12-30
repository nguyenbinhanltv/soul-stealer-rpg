/** The season on the profile: how far he has come in it, how long it still lasts, and what those before have left him. */
import { useEffect, useState } from 'react';
import { latestAt, termAfter, type Calendar, type Term } from '../../../server/terms';
import type { Board } from '../../../server/protocol';
import { useT } from '../../i18n/useT';
import type { ModeId } from '../../modes';
import { wearHonour, type Session } from '../../net/account';
import { readSeason } from '../../net/ladder';
import { belongsTo } from '../../net/tower';
import { markOf, watchAt, watches, type Honour, type Seasons } from '../../world/terms';
import { titled } from '../arena/standing';
import { GuestNote } from '../boards/GuestNote';
import type { Known } from '../lobby/doors';
import { Button } from '../parts/Button';
import { Crest } from '../parts/Crest';
import { seasonName, SeasonNote, useTime } from '../parts/Season';

/** The season that runs, or the last one, and the farthest floor in it. The account knows of the runs that were proven for
 * it, and the board of every one from this browser, also without an account. In the open world those only count if they
 * belong to the same one. While the open world is away, the board still knows when the seasons are. */
export function useSeason(mode: ModeId, { reach, session }: Known): { calendar: Calendar; term?: Term; floor: number } | undefined {
  const { season, tower } = session ?? {};
  const on = !!season || reach === 'away' || reach === 'closed';
  const [board, show] = useState<Board>();
  useEffect(() => {
    if (!on) return;
    const leaving = new AbortController();
    // Without it the account still knows its own part.
    readSeason(leaving.signal).then((next) => leaving.signal.aborted || show(next), () => {});
    return () => leaving.abort();
  }, [on]);
  const calendar = season ?? board?.calendar, now = useTime(calendar);
  if (!calendar?.terms.length) return;
  const term = latestAt(calendar.terms, now), own = mode === 'tower' || !tower || belongsTo(tower.account);
  const floors = [season?.best?.term === term?.number && season?.best?.wave, own && board?.term === term?.number && board?.you?.wave];
  return { calendar, term, floor: Math.max(0, ...floors.map((floor) => floor || 0)) };
}

/** What he gets for the Tower if it ended now. Only what is proven for the account counts for that. */
function Ahead({ mode, floor }: { mode: ModeId; floor: number }) {
  const t = useT(mode);
  const held = watchAt(floor), next = watches.find(({ from }) => from > floor);
  return (
    <p className="ladders__about">
      {held && t('seasons.holds', { title: titled(t, held) })} {next && t('seasons.ahead', { n: next.from - floor, title: titled(t, next.id) })}
    </p>
  );
}

function Honours({ mode, season: { honours, worn, terms }, ask }: { mode: ModeId; season: Seasons; ask(): void }) {
  const t = useT(mode);
  const [state, turn] = useState<'idle' | 'busy' | 'failed'>('idle');
  if (!honours) return null;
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
          const mark = markOf(honour), on = mark === worn;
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

export function Season({ mode, calendar, session, ask }: { mode: ModeId; calendar: Calendar; session?: Session; ask(): void }) {
  const t = useT(mode), now = useTime(calendar);
  const { season, account } = session ?? {};
  const latest = latestAt(calendar.terms, now), called = latest ?? termAfter(calendar.terms, now);
  const runs = !!latest && now < latest.ends, reached = season?.best?.term === latest?.number ? season?.best?.wave : 0;
  return (
    <section className="ladders__one ladders__season">
      {called && <h3 className="menu__label">{seasonName(t, mode, called)}</h3>}
      <SeasonNote mode={mode} calendar={calendar} term={latest?.number} />
      {runs && account && season?.bring.includes('tower') && <Ahead mode={mode} floor={reached ?? 0} />}
      <GuestNote mode={mode} session={session} />
      {season && <Honours mode={mode} season={season} ask={ask} />}
    </section>
  );
}
