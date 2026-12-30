/** The last run on its way to the leaderboard: the name, then the place, or what went wrong. */
import { useState } from 'react';
import { NAME, type Standing } from '../../../server/protocol';
import { flags } from '../../flags';
import type { Say } from '../../i18n';
import { useT } from '../../i18n/useT';
import type { Entry } from '../../net/ladder';
import { ordinalIn } from '../format';
import { useHud, type GameCommands } from '../store';
import { fighting } from '../voice';
import { Button } from './Button';
import { LineForm } from './LineForm';
import { refusalOf } from './refusals';
import { GAP, Within } from './Within';

function placing(t: Say, { all, day, week, sworn }: Standing): string {
  if (sworn) return t('board.placedVowed', { place: ordinalIn(t, sworn.place), among: t('board.players', { n: sworn.total }), rules: t('vows.rules', { n: sworn.rules }) });
  const { place, total } = day ?? all;
  const at = { place: ordinalIn(t, place), among: t('board.players', { n: total }) };
  return day ? t('board.placedDay', at) : t('board.placed', { ...at, week: ordinalIn(t, week.place) });
}

/** The same among those of the calling he played it with. */
function placingOf(t: Say, { calling, all, day }: NonNullable<Standing['own']>): string {
  const { place, total } = day ?? all;
  return t('board.placedAs', { name: t(`glossary.${calling}`), place: ordinalIn(t, place), among: t('board.players', { n: total }) });
}

function News({ entry, name }: { entry: Entry; name: string }) {
  const t = useT('tower');
  const calling = useHud((s) => fighting(s.hand.calling));
  switch (entry.state) {
    case 'sending':
      return t('board.sending');
    case 'checking':
      return t('board.checking');
    case 'apart':
      return t('board.apart');
    case 'untaken':
      return entry.sworn ? t('board.untakenVowed') : t('board.untaken', { name: t(`glossary.${calling}`) });
    case 'refused':
      return refusalOf(t, entry.reason);
    case 'placed': {
      const { ahead, own } = entry.standing;
      return (
        <>
          <bdi className="signature__name display">{name}</bdi>
          <span>{placing(t, entry.standing)}</span>
          {own && flags.tower_classes && <span>{placingOf(t, own)}</span>}
          {ahead && (
            <span className="signature__ahead">
              <Within line={t('board.next', { name: GAP, floor: ahead.wave, points: ahead.points })}>
                <bdi>{ahead.name}</bdi>
              </Within>
            </span>
          )}
        </>
      );
    }
    default:
      return null;
  }
}

export function Signature({ game }: { game: GameCommands }) {
  const t = useT('tower');
  const entry = useHud((s) => s.entry);
  const name = useHud((s) => s.playerName);
  const [renaming, setRenaming] = useState(false);
  if (entry.state === 'none') return null;

  const sign = (wanted: string) => {
    setRenaming(false);
    game.sign(wanted);
  };
  const asks = entry.state === 'unsigned' || renaming || (entry.state === 'refused' && entry.reason === 'name');
  return (
    <div className="signature">
      <p className="signature__news" role="status">
        {!renaming && <News entry={entry} name={name} />}
      </p>
      {asks && <LineForm label={t('board.yourName')} action={t('board.enter')} initial={name} maxLength={NAME.longest * 2} onSubmit={sign} />}
      {entry.state === 'placed' && !renaming && (
        <button type="button" className="link" onClick={() => setRenaming(true)}>
          {t('board.rename')}
        </button>
      )}
      {entry.state === 'refused' && entry.again && !asks && <Button onClick={() => sign(name)}>{t('board.again')}</Button>}
      {entry.state === 'refused' && entry.reason === 'rules' && <Button onClick={() => location.reload()}>{t('title.update')}</Button>}
    </div>
  );
}
