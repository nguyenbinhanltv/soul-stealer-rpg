/** The two ways into the arena, a card for each: what it takes, where he stands there, and how many look for a match in it. */
import { useEffect, useState } from 'react';
import { useT } from '../../i18n/useT';
import { placesOf, readWaiting, type Session } from '../../net/account';
import { honour, type Ladder } from '../../world/ranks';
import { titled } from '../arena/standing';
import { streamName, streams } from '../arena/streams';
import { countIn } from '../format';
import { Crest } from '../parts/Crest';
import { arenaDoor } from './doors';

/** Seconds between two looks. It costs the server next to nothing, and nobody reads the page for long. */
const again = 15;
/** How many look at this moment, as long as the page can be seen. Nothing where the server does not say. */
function useWaiting() {
  const [waiting, learn] = useState<Record<Ladder, number>>();
  useEffect(() => {
    const leaving = new AbortController();
    const look = () => {
      if (!document.hidden) readWaiting(leaving.signal).then(learn, () => leaving.signal.aborted || learn(undefined));
    };
    look();
    const clock = setInterval(look, again * 1000);
    return () => {
      leaving.abort();
      clearInterval(clock);
    };
  }, []);
  return waiting;
}

export function Streams({ session, of: chosen, choose }: { session: Session; of: Ladder; choose: (of: Ladder) => void }) {
  const t = useT('tower'),
    waiting = useWaiting(),
    places = placesOf(session);
  const takes = (of: Ladder) => {
    if (of === 'even') return 'lobby.evenCard';
    return arenaDoor({ reach: 'here', session }, of) === 'open' ? 'lobby.ownCard' : 'lobby.ownNeeds';
  };
  return (
    <div className="lobby__streams" role="group" aria-label={t('ranked.ladder')}>
      {streams.map((of) => {
        const place = places[of],
          title = honour(place, of),
          n = waiting?.[of];
        return (
          <button key={of} type="button" className="lobby__stream" aria-pressed={of === chosen} onClick={() => choose(of)}>
            <span className="display">{streamName(t, of)}</span>
            <span className="lobby__line">{t(takes(of))}</span>
            {title && (
              <span className="lobby__stand">
                <Crest title={title} /> {titled(t, title)}, {countIn(t, place!.rating)}
              </span>
            )}
            {n !== undefined && (
              <span className="lobby__looking" data-on={n > 0}>
                {n ? t('ranked.looking', { n }) : t('ranked.nobody')}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
