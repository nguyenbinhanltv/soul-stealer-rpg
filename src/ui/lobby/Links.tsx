/**
 * What the title has always offered by itself, on the page it belongs to. Only between two runs: these screens are over
 * the title, and so the page gives way to them.
 */
import type { PlainKey } from '../../i18n';
import { useT } from '../../i18n/useT';
import { Journal } from '../parts/Journal';
import type { GameCommands } from '../store';
import type { TowerPage } from '../towerPages';

type Link = { name: PlainKey; text: PlainKey; open(game: GameCommands): void };

const LINKS: Partial<Record<TowerPage, readonly Link[]>> = {
  arts: [{ name: 'title.sandbox', text: 'lobby.sandboxText', open: (game) => game.showSandbox(true) }],
  records: [
    { name: 'glossary.book', text: 'lobby.bookText', open: (game) => game.openRecord() },
    { name: 'glossary.leaderboard', text: 'lobby.boardText', open: (game) => game.openLadder('all') },
    { name: 'glossary.daily', text: 'lobby.dailyText', open: (game) => game.openLadder('day') },
  ],
};

export const hasLinks = (page: TowerPage) => !!LINKS[page];

export function Links({ page, game }: { page: TowerPage; game: GameCommands }) {
  const t = useT('tower');
  return (
    <>
      <ul className="lobby-links">
        {LINKS[page]?.map(({ name, text, open }) => (
          <li key={name}>
            <button
              type="button"
              onClick={() => {
                game.closeSettings();
                open(game);
              }}
            >
              <span className="lobby-links__name display">{t(name)}</span>
              <span className="lobby-links__text">{t(text)}</span>
            </button>
          </li>
        ))}
      </ul>
      {page === 'records' && <Journal game={game} />}
    </>
  );
}
