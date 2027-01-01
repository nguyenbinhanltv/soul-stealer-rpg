/** The boards as they are opened over the lobby and over a run. The Tower draws its own, and of the others there are those
 * that the server of the open world says it keeps. Nothing of that world is loaded before somebody turns to it. */
import { Suspense, useState, type ReactNode } from 'react';
import { languageOf, loadOpenWorld } from '../../i18n';
import { useT } from '../../i18n/useT';
import { placesOf } from '../../net/account';
import { ArenaBoard } from '../arena/Board';
import { streams } from '../arena/streams';
import type { Stop } from '../hub/way';
import { streamOf } from '../lobby/doors';
import { useSession } from '../lobby/useSession';
import { worldPage } from '../worldPage';
import { BoardsPage, type Boards } from './BoardsPage';
import { GuestNote } from './GuestNote';
import { Shut, whyNot } from './Shut';

const outside = import.meta.env.VITE_WORLD === '1';
/** Its words come in the language of the lobby, which is not always that of the open world. */
const fetched = () => Promise.all([import('./WorldBoard'), loadOpenWorld(languageOf('tower'))]).then(([module]) => module);
const WorldBoard = outside ? worldPage(fetched) : null;

/** `tower` is handed what there is to say beside the season that runs. */
export function LobbyBoards({ tower }: { tower: (note: ReactNode) => ReactNode }) {
  const t = useT('tower');
  const [at] = useState<Stop<string>>({ id: 0, page: 'boards', top: 0 });
  const { known, left, ask } = useSession(outside);
  const boards: Boards = { tower: () => tower(<GuestNote mode="tower" session={known.session} />) };
  if (WorldBoard && known.session) {
    const { boards: kept, arena, fighter } = known.session,
      stands = placesOf(known.session),
      places = streams.filter((of) => stands[of]),
      first = streamOf(known.session),
      waiting = <p className="ladder__note">{t('carried.loading')}</p>;
    const unless = (why: ReturnType<typeof whyNot>, board: ReactNode) => (why ? <Shut mode="tower" why={why} left={left} ask={ask} /> : board);
    const world = (doors?: typeof kept) => () =>
      unless(
        whyNot(known),
        <Suspense fallback={waiting}>
          <WorldBoard mode="tower" doors={doors} calling={fighter?.calling} />
        </Suspense>,
      );
    if (kept) boards.realm = world();
    if (kept?.length) boards.dungeons = world(kept);
    if (arena) boards.arena = () => unless(whyNot(known, () => !places.length && 'noRanks'), <ArenaBoard mode="tower" of={places} first={first} />);
  }
  return <BoardsPage mode="tower" at={at} boards={boards} />;
}
