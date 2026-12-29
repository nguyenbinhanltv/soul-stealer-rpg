/**
 * What the three lotuses hold, written over each of them, and what the black one
 * gives and takes, written beside it. The game moves these labels itself, frame by frame, so React only renders them once per offer.
 */
import { useCallback } from 'react';
import { BLESSINGS, BOND, BONDS, OATH, OATHS } from '../../game/config';
import { useT } from '../../i18n/useT';
import { roman } from '../format';
import { useLinger } from '../hooks';
import type { OathId } from '../../game/types';
import { PLEDGE, useHud, type GameCommands, type HudGift } from '../store';
import { useVoice } from '../voice';

const FADE_MS = 320;

/** Hands the element to the game, which keeps it at its lotus. */
const usePin = (game: GameCommands, index: number) =>
  useCallback(
    (element: HTMLElement | null) => {
      game.pin(index, element);
      return () => game.pin(index, null);
    },
    [game, index],
  );

function Label({ gift: { blessing, level, bond }, index, game }: { gift: HudGift; index: number; game: GameCommands }) {
  const t = useT('tower');
  const near = useHud((s) => s.near === index);
  const pin = usePin(game, index);
  return (
    <li ref={pin} className="offer__pin" data-near={near}>
      <div className="offer__label" data-bond={bond ?? undefined}>
        <p className="offer__name display">
          <span lang="vi">{BLESSINGS[blessing].name}</span>
          {level > 1 && ` ${roman(level)}`}
        </p>
        <p className="offer__meaning display-italic">{t(`gifts.${blessing}`)}</p>
        <p className="offer__effect">{t(level > 1 ? `gifts.${blessing}Again` : `gifts.${blessing}First`)}</p>
        {bond && (
          <p className="offer__bond">
            <span className="offer__twins display" lang="vi">
              <span className="offer__song">{BOND.name}: </span>
              {BONDS[bond].name}
            </span>
            {t(`gifts.${bond}`)}
          </p>
        )}
      </div>
    </li>
  );
}

function Pledge({ oath, index, game }: { oath: OathId; index: number; game: GameCommands }) {
  const t = useVoice();
  const near = useHud((s) => s.near === index);
  const pin = usePin(game, index);
  return (
    <div ref={pin} className="offer__pin" data-near={near}>
      <div className="offer__label offer__label--oath">
        <p className="offer__oath display" lang="vi">
          {OATH.name}
        </p>
        <p className="offer__name display">
          <span lang="vi">{OATHS[oath].name}</span>
        </p>
        <p className="offer__meaning display-italic">{t(`gifts.${oath}`)}</p>
        <p className="offer__effect">{t(`gifts.${oath}Gives`)}</p>
        <p className="offer__effect offer__effect--takes">{t(`gifts.${oath}Takes`)}</p>
      </div>
    </div>
  );
}

export function Offer({ game }: { game: GameCommands }) {
  const t = useT('tower');
  const { shown, leaving } = useLinger(useHud((s) => s.offer), FADE_MS);
  const pledge = useLinger(useHud((s) => s.pledge), FADE_MS);
  return (
    <section className="offer" aria-label={t('fight.choose')} aria-live="polite" data-leaving={leaving}>
      {shown && (
        <ol key={shown.map(({ blessing }) => blessing).join()}>
          {shown.map((gift, index) => (
            <Label key={gift.blessing} gift={gift} index={index} game={game} />
          ))}
        </ol>
      )}
      {pledge.shown && <Pledge key={pledge.shown} oath={pledge.shown} index={PLEDGE} game={game} />}
    </section>
  );
}
