/** The leaderboard, over the title or the end screen. */
import { useEffect, useRef } from 'react';
import type { Board, BoardRow } from '../../../server/protocol';
import { clock, count } from '../format';
import { useFocusWhen } from '../hooks';
import { Button } from '../parts/Button';
import { SpanChoice } from '../parts/Choice';
import { useHud, type GameCommands } from '../store';
import { Menu, type MenuScreenProps } from './Menu';

function Row({ row }: { row: BoardRow }) {
  return (
    <tr className={row.you ? 'ladder__row ladder__row--you' : 'ladder__row'}>
      <td className="ladder__place display">{row.place}</td>
      <th scope="row" className="ladder__name">
        <bdi>{row.name}</bdi>
        {row.you && <span className="ladder__you">you</span>}
      </th>
      <td className="ladder__wave display">{row.wave}</td>
      <td>{count(row.points)}</td>
      <td className="ladder__time">{clock(row.time)}</td>
    </tr>
  );
}

function Ranking({ board }: { board: Board }) {
  const { rows, you } = board;
  const table = useRef<HTMLTableElement>(null);
  // Straight to the player's own line, wherever it is in the list.
  useEffect(() => {
    const list = table.current?.parentElement;
    const own = table.current?.querySelector<HTMLElement>('tbody .ladder__row--you');
    if (list) list.scrollTop = own ? own.offsetTop - (list.clientHeight - own.offsetHeight) / 2 : 0;
  }, [board]);
  const below = you && !rows.some((row) => row.you) ? you : null;
  return (
    <table ref={table} className="ladder__table">
      <thead>
        <tr>
          <th scope="col">
            <span className="sr-only">Place</span>
          </th>
          <th scope="col">Name</th>
          <th scope="col">Wave</th>
          <th scope="col">Points</th>
          <th scope="col" className="ladder__time">
            Time
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <Row key={row.place} row={row} />
        ))}
      </tbody>
      {below && (
        <tfoot>
          <Row row={below} />
        </tfoot>
      )}
    </table>
  );
}

function Contents({ game }: { game: GameCommands }) {
  const { span, state, board } = useHud((s) => s.ladder);
  if (board && board.rows.length > 0) return <Ranking board={board} />;
  if (state === 'failed') {
    return (
      <div className="ladder__note">
        <p>The leaderboard cannot be reached.</p>
        <Button onClick={() => game.openLadder(span)}>Try again</Button>
      </div>
    );
  }
  if (state === 'loading') return <p className="ladder__note">Loading</p>;
  return <p className="ladder__note">{span === 'week' ? 'Nobody has fallen this week. The first run leads.' : 'Nobody is on the board yet. The first run leads.'}</p>;
}

export function Ladder({ game, open, touch }: MenuScreenProps<GameCommands>) {
  const close = useRef<HTMLButtonElement>(null);
  const total = useHud((s) => s.ladder.board?.total ?? 0);
  useFocusWhen(open, close);
  useEffect(() => {
    if (!open) return;
    const leave = (event: KeyboardEvent) => event.key === 'Escape' && game.closeLadder();
    window.addEventListener('keydown', leave);
    return () => window.removeEventListener('keydown', leave);
  }, [open, game]);

  return (
    <Menu className="ladder" labelledBy="ladder-title" open={open} modal>
      <div className="ladder__sheet">
        <header className="ladder__head">
          <h2 id="ladder-title" className="menu__title display">
            Leaderboard
          </h2>
          <SpanChoice onChange={(span) => game.openLadder(span)} />
          <p className="ladder__total menu__label">{total > 0 && (total === 1 ? '1 player' : `${count(total)} players`)}</p>
        </header>
        <div className="ladder__list" tabIndex={0} role="region" aria-labelledby="ladder-title">
          <Contents game={game} />
        </div>
        <Button ref={close} primary hint={touch ? undefined : 'Esc'} onClick={() => game.closeLadder()}>
          Back
        </Button>
      </div>
    </Menu>
  );
}
