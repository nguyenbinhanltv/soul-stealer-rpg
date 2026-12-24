/**
 * What the three lotuses hold, written over each of them. The game moves these
 * labels itself, frame by frame, so React only renders them once per offer.
 */
import { useCallback } from 'react';
import { BLESSINGS, BOND, BONDS } from '../../game/config';
import { roman } from '../format';
import { useLinger } from '../hooks';
import { useHud, type GameCommands, type HudGift } from '../store';

const FADE_MS = 320;

function Label({ gift: { blessing, level, bond }, index, game }: { gift: HudGift; index: number; game: GameCommands }) {
  const near = useHud((s) => s.near === index);
  const { name, meaning, first, again } = BLESSINGS[blessing];
  const pin = useCallback(
    (element: HTMLLIElement | null) => {
      game.pin(index, element);
      return () => game.pin(index, null);
    },
    [game, index],
  );
  return (
    <li ref={pin} className="offer__pin" data-near={near}>
      <div className="offer__label" data-bond={bond ?? undefined}>
        <p className="offer__name display">
          <span lang="vi">{name}</span>
          {level > 1 && ` ${roman(level)}`}
        </p>
        <p className="offer__meaning display-italic">{meaning}</p>
        <p className="offer__effect">{level > 1 ? again : first}</p>
        {bond && (
          <p className="offer__bond">
            <span className="offer__twins display" lang="vi">
              <span className="offer__song">{BOND.name}: </span>
              {BONDS[bond].name}
            </span>
            {BONDS[bond].effect}
          </p>
        )}
      </div>
    </li>
  );
}

export function Offer({ game }: { game: GameCommands }) {
  const { shown, leaving } = useLinger(useHud((s) => s.offer), FADE_MS);
  return (
    <section className="offer" aria-label="Choose a blessing" aria-live="polite" data-leaving={leaving}>
      {shown && (
        <ol key={shown.map(({ blessing }) => blessing).join()}>
          {shown.map((gift, index) => (
            <Label key={gift.blessing} gift={gift} index={index} game={game} />
          ))}
        </ol>
      )}
    </section>
  );
}
