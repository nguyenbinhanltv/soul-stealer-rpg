/** The way to Tầng Kiếp from the title and from the card of the Tower: how many rules he has sworn, or what he has to do first. */
import { OPENS_BEHIND } from '../../engine/vows';
import { flags } from '../../flags';
import { useT } from '../../i18n/useT';
import { useHud, type GameCommands } from '../store';

export function VowsButton({ game }: { game: GameCommands }) {
  const t = useT('tower');
  const open = useHud((s) => s.vowsOpen);
  const sworn = useHud((s) => (s.vowsOpen ? s.vows.length : 0));
  if (!flags.ordeal) return null;
  return (
    <button type="button" className="button display vows-button" data-shut={!open || undefined} data-sworn={sworn > 0 || undefined} onClick={() => game.showVows(true)}>
      <span>
        {t('glossary.vowed')} <small>{!open ? t('vows.shutShort', { floor: OPENS_BEHIND }) : sworn ? t('vows.rules', { n: sworn }) : t('vows.open')}</small>
      </span>
    </button>
  );
}
