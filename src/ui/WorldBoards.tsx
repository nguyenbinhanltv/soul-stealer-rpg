/** The boards as they are opened in the open world and in the arena. */
import { useEffect, useState } from 'react';
import { flags } from '../flags';
import { Ladder } from '../net/ladder';
import { chosen } from '../world/callings';
import { enabled } from '../world/journey';
import { doorsOf } from '../world/runs';
import { ArenaBoard } from './arena/Board';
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
function Tower() {
  const [shelf, fetch] = useState<Shelf>();
  const { session } = useSession(true).known;
  useEffect(() => {
    const ladder = new Ladder(hud, false);
    fetch({ openLadder: (span, from) => void ladder.load(span, from), extendLadder: (where) => void ladder.extend(where), turnLadder: (calling) => void ladder.load(hud.get().ladder.span, 1, calling) });
    void ladder.load('all');
    return () => ladder.dispose();
  }, []);
  if (!shelf) return null;
  return (
    <>
      <SpanChoice onChange={(span) => shelf.openLadder(span)} />
      <Turns game={shelf} note={<GuestNote mode="tower" session={session} />} />
      <Contents game={shelf} />
    </>
  );
}

/** Without the hub these are the boards of the open world alone, as they were before there was one page for all. */
export function WorldBoards({ hero, tab, frame }: AdventureProps) {
  const [at] = useState<Stop<string>>({ id: 0, page: 'boards', top: 0, tab });
  const reading = { mode: 'world', calling: chosen(hero) } as const,
    kept = enabled(hero, 'boards');
  const doors = doorsOf(hero),
    last = doors.findLast((d) => hero.journey?.runs?.clears[d]);
  const boards: Boards = {
    // What the server does not keep yet has no tab here, for the realm and the dungeons alike.
    ...(kept && { realm: () => <WorldBoard {...reading} /> }),
    ...(kept && enabled(hero, 'runs') && { dungeons: () => <WorldBoard {...reading} doors={doors} first={last} /> }),
    ...(flags.hub && {
      tower: () => <Tower />,
      arena: () => (enabled(hero, 'ranked') ? <ArenaBoard mode="world" /> : <Shut mode="world" why="noRanks" />),
    }),
  };
  const first: BoardId = frame.arena ? 'arena' : kept ? 'realm' : 'tower';
  return <BoardsPage mode="world" at={at} boards={boards} first={first} />;
}
