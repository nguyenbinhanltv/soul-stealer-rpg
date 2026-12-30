/**
 * Whom he sets out as in the Tower, behind the switch `tower_classes`. He shows himself on the screen behind it, so here are only the
 * names, and whether the leaderboard counts his runs yet.
 */
import { isTaken } from '../../engine/calling';
import { flags } from '../../flags';
import { CALLING_ORDER } from '../../game/config';
import { useT } from '../../i18n/useT';
import { useHud, type GameCommands } from '../store';
import { Choice } from './Choice';

export function CallingChoice({ game, className }: { game: GameCommands; className: string }) {
  const t = useT('tower');
  const calling = useHud((s) => s.calling);
  if (!flags.tower_classes) return null;
  const options = CALLING_ORDER.map((value) => ({ value, name: t(`glossary.${value}`), content: t(`glossary.${value}`) }));
  return (
    <div className={className}>
      <Choice label={t('glossary.calling')} className="choice--words" options={options} value={calling} onChange={(id) => game.setCalling(id)} />
      <p role="status">{!isTaken(calling) && t('board.untaken', { name: t(`glossary.${calling}`) })}</p>
    </div>
  );
}
