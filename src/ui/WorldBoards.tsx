/** The boards as they are opened in the open world and in the arena. */
import { useEffect, useState } from 'react';
import { flags } from '../flags';
import { useT } from '../i18n/useT';
import { Ladder } from '../net/ladder';
import { chosen, type Calling } from '../world/callings';
import { enabled } from '../world/journey';
import { doorsOf } from '../world/runs';
import { ArenaBoard } from './arena/Board';
import { placesFor } from './arena/Ranked';
import { BoardsPage, type BoardId, type Boards } from './boards/BoardsPage';
import { GuestNote } from './boards/GuestNote';
import { Shut } from './boards/Shut';
import WorldBoard from './boards/WorldBoard';
import type { Stop } from './hub/way';
import { useSession } from './lobby/useSession';
import { SpanChoice } from './parts/Choice';
import { Contents, Turns, type Shelf } from './screens/Ladder';
import { hud } from './store';
import type { AdventureProps } from './WorldAdventure';

/** What the server of the leaderboard keeps. Nothing of the open world counts there. */
function Tower({ own }: { own?: Calling }) {
  const t = useT('world');
  const [shelf, fetch] = useState<Shelf>();
  const { session } = useSession(true).known;
  useEffect(() => {
    const ladder = new Ladder(hud, false, undefined, own);
    fetch({ openLadder: (span, from) => void ladder.load(span, from), extendLadder: (where) => void ladder.extend(where), turnLadder: (calling) => void ladder.load(hud.get().ladder.span, 1, calling) });
    void ladder.load('all');
    return () => ladder.dispose();
  }, [own]);
  return (
    <>
      <SpanChoice onChange={(span) => shelf?.openLadder(span)} />
      {shelf ? (
        <>
          <Turns game={shelf} note={<GuestNote mode="tower" session={session} />} />
          <Contents game={shelf} />
        </>
      ) : (
        <p className="ladder__note">{t('carried.loading')}</p>
      )}
    </>
  );
}

/** Without the hub these are the boards of the open world alone, as they were before there was one page for all. */
export function WorldBoards({ hero, tab, frame }: AdventureProps) {
  const [at] = useState<Stop<string>>({ id: 0, page: 'boards', top: 0, tab });
  const reading = { mode: 'world', calling: chosen(hero) } as const,
    kept = enabled(hero, 'boards');
  const places = placesFor(hero),
    doors = doorsOf(hero),
    last = doors.findLast((d) => hero.journey?.runs?.clears[d]);
  const boards: Boards = {
    // What the server does not keep yet has no tab here.
    ...(kept && { realm: () => <WorldBoard {...reading} /> }),
    ...(kept && enabled(hero, 'runs') && { dungeons: () => <WorldBoard {...reading} doors={doors} first={last} /> }),
    ...(flags.hub && { tower: () => <Tower own={chosen(hero)} /> }),
    ...(flags.hub && enabled(hero, 'arena') && { arena: () => (places.length ? <ArenaBoard mode="world" of={places} first="own" /> : <Shut mode="world" why="noRanks" />) }),
  };
  const first: BoardId = frame.arena ? 'arena' : kept ? 'realm' : 'tower';
  return <BoardsPage mode="world" at={at} boards={boards} first={first} />;
}
