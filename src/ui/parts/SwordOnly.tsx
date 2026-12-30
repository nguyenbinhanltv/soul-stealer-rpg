/** A word to whoever has chosen another calling, where something is the swordsman's alone: he misses nothing by leaving it. */
import { flags } from '../../flags';
import { useT } from '../../i18n/useT';
import { useHud } from '../store';

/** `fight`: he can begin one here, and is the swordsman in it. */
export function SwordOnly({ fight }: { fight?: boolean }) {
  const t = useT('tower');
  const other = useHud((s) => s.calling !== 'sword');
  return flags.tower_classes && other ? <p className="settings__hint">{t(fight ? 'pages.asSword' : 'pages.ofSword')}</p> : null;
}
