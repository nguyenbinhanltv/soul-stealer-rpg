/**
 * Whom he sets out as in the Tower, behind the switch `tower_classes`, and how that one plays. He shows himself on the screen behind it.
 */
import { useEffect } from 'react';
import { flags } from '../../flags';
import { CALLING_ORDER } from '../../game/config';
import type { CallingId } from '../../game/types';
import { useT } from '../../i18n/useT';
import { useHud, type GameCommands } from '../store';
import type { BodyId } from '../../world/bodies';
import { BodyChoice } from './BodyChoice';
import { CallingSign } from './CallingSign';
import { Choice } from './Choice';

/** `own` and `ownBody`: what his fighter in the open world is. */
export function CallingChoice({ game, className, own, ownBody }: { game: GameCommands; className: string; own?: CallingId; ownBody?: BodyId }) {
  const t = useT('tower');
  const calling = useHud((s) => s.calling);
  const body = useHud((s) => s.body);
  const taken = useHud((s) => s.taken);
  /** How far whoever he has just picked is on his way. */
  const comes = useHud((s) => (s.awaits ? s.preparing : ''));
  useEffect(() => {
    if (flags.tower_classes && own) game.ownCalling(own, ownBody);
  }, [game, own, ownBody]);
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
      <BodyChoice t={t} value={body} onChange={(id) => game.setBody(id)} />
      <p className="calling__says" role="status">
        <span>
          {t(`lobby.${calling}Plays`)}
          {taken && !taken.includes(calling) && ` ${t('board.untaken', { name: t(`glossary.${calling}`) })}`}
        </span>
        {comes && <span className="calling__comes">{comes}</span>}
      </p>
    </div>
  );
}
