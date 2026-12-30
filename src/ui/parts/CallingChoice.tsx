/**
 * Whom he sets out as in the Tower, behind the switch `tower_classes`, and how that one plays. He shows himself on the screen behind it.
 */
import { useEffect } from 'react';
import { flags } from '../../flags';
import { CALLING_ORDER } from '../../game/config';
import type { CallingId } from '../../game/types';
import { useT } from '../../i18n/useT';
import { useHud, type GameCommands } from '../store';
import { CallingSign } from './CallingSign';
import { Choice } from './Choice';

/** `own`: what his fighter in the open world is. */
export function CallingChoice({ game, className, own }: { game: GameCommands; className: string; own?: CallingId }) {
  const t = useT('tower');
  const calling = useHud((s) => s.calling);
  const taken = useHud((s) => s.taken);
  const renewed = useHud((s) => s.renewed);
  useEffect(() => {
    if (flags.tower_classes && own) game.ownCalling(own);
  }, [game, own]);
  if (!flags.tower_classes) return null;
  const options = CALLING_ORDER.map((value) => {
    const name = t(`glossary.${value}`);
    const content = (
      <>
        <CallingSign of={value} />
        {name}
      </>
    );
    return { value, name: value === own ? t('lobby.ownCalling', { name }) : name, content };
  });
  return (
    <div className={className} data-own={own}>
      <Choice label={t('glossary.calling')} className="choice--words choice--callings" options={options} value={calling} onChange={(id) => game.setCalling(id)} />
      <p role="status">
        {t(`lobby.plays_${calling}`)}
        {taken && !taken.includes(calling) && ` ${t('board.untaken', { name: t(`glossary.${calling}`) })}`}
        {renewed && calling !== 'sword' && (
          <>
            {` ${t('board.renewed', { name: t(`glossary.${calling}`) })} `}
            <button type="button" className="link" onClick={() => location.reload()}>
              {t('title.update')}
            </button>
          </>
        )}
      </p>
    </div>
  );
}
