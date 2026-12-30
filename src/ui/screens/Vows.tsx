/** Tầng Kiếp, over the title or the lobby: one to three of the oaths, sworn before he sets out. They stay sworn until he takes them back. */
import { useEffect, useRef } from 'react';
import { OPENS_BEHIND, turned } from '../../engine/vows';
import { OATH_ORDER, OATHS } from '../../game/config';
import type { Span } from '../../../server/protocol';
import { useT } from '../../i18n/useT';
import { useFocusWhen } from '../hooks';
import { Button } from '../parts/Button';
import { Emblem } from '../parts/Emblem';
import { tap } from '../parts/tap';
import { useHud, type GameCommands } from '../store';
import { useVoice } from '../voice';
import { Menu, type MenuScreenProps } from './Menu';

/** `taken`: after a rule was chosen with the mouse, which must not leave the focus on it. Enter would take it back. */
function Rules({ game, taken }: { game: GameCommands; taken(): void }) {
  const t = useVoice();
  const open = useHud((s) => s.vowsOpen);
  const vows = useHud((s) => s.vows);
  return (
    <div className="vows__rules" role="group" aria-label={t('glossary.vowed')} onClick={(event) => event.detail > 0 && taken()}>
      {OATH_ORDER.map((id) => (
        <button key={id} type="button" className="vows__rule" aria-pressed={open && vows.includes(id)} disabled={!open} {...tap(() => game.swear(turned(vows, id)))}>
          <Emblem sign={id} />
          <span className="vows__name display" lang="vi">
            {OATHS[id].name}
          </span>
          <span className="vows__meaning display-italic">{t(`gifts.${id}`)}</span>
          <span>{t(`gifts.${id}Gives`)}</span>
          <span className="oath__takes">{t(`gifts.${id}Vowed`)}</span>
        </button>
      ))}
    </div>
  );
}

export function Vows({ game, open, touch }: MenuScreenProps<GameCommands>) {
  const t = useT('tower');
  const primary = useRef<HTMLButtonElement>(null);
  const allowed = useHud((s) => s.vowsOpen);
  const sworn = useHud((s) => s.vows.length);
  const kept = useHud((s) => s.takesSworn);
  useFocusWhen(open, primary);
  useEffect(() => {
    if (!open) return;
    const press = (event: KeyboardEvent) => {
      if (event.key === 'Escape') game.showVows(false);
      // From anywhere on the sheet. A focused button already answers to it.
      if (event.key === 'Enter' && !event.repeat && !(event.target instanceof HTMLButtonElement)) primary.current?.click();
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [open, game]);
  const back = () => game.showVows(false);
  return (
    <Menu className="ladder vows" labelledBy="vows-title" open={open} modal>
      <div className="vows__sheet">
        <h2 id="vows-title" className="menu__title display">
          {t('glossary.vowed')}
        </h2>
        <p>{allowed ? t('vows.about') : t('vows.shut', { floor: OPENS_BEHIND })}</p>
        <Rules game={game} taken={() => primary.current?.focus({ preventScroll: true })} />
        <p className="vows__counts" role="status">
          {allowed && !sworn ? t('vows.none') : t('vows.counts')}
          {allowed && kept === false && ` ${t('board.untakenVowed')}`}
        </p>
        <div className="vows__acts" role="group">
          <Button ref={primary} primary hint={touch ? undefined : allowed ? 'Enter' : 'Esc'} onClick={allowed ? () => game.start() : back}>
            {t(allowed ? 'lobby.enterTower' : 'common.back')}
          </Button>
          {allowed && <Button onClick={back}>{t('common.back')}</Button>}
          {kept && (
            <Button
              onClick={() => {
                back();
                game.openLadder(`sworn-${sworn || 1}` satisfies Span);
              }}
            >
              {t('vows.boards')}
            </Button>
          )}
        </div>
      </div>
    </Menu>
  );
}
