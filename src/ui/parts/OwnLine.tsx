/** What a player can do about his own line on the leaderboard: another name, another device, or off it. */
import { useEffect, useState } from 'react';
import { CODE, NAME } from '../../../server/protocol';
import type { Own } from '../../net/ladder';
import { useT } from '../../i18n/useT';
import { useHud, type GameCommands } from '../store';
import { Button } from './Button';
import { LineForm } from './LineForm';
import { refusalOf } from './refusals';

/** Turns true when the time has come. */
function usePast(moment: number): boolean {
  const [past, setPast] = useState(false);
  useEffect(() => {
    setPast(false);
    const timer = setTimeout(() => setPast(true), Math.max(0, moment - Date.now()));
    return () => clearTimeout(timer);
  }, [moment]);
  return past;
}

function Code({ code, until }: { code: string; until: number }) {
  const t = useT('tower');
  const past = usePast(until);
  if (past) return <p>{t('board.codeOver')}</p>;
  const half = CODE.length / 2;
  return (
    <>
      <p className="own__code display" aria-label={[...code].join(' ')}>
        {code.slice(0, half)} {code.slice(half)}
      </p>
      <p>{t('board.codeText')}</p>
    </>
  );
}

function News({ own }: { own: Own }) {
  const t = useT('tower');
  if (own.state === 'busy') return t('board.moment');
  if (own.state === 'failed') return own.reason === 'request' ? t('board.noLine') : refusalOf(t, own.reason);
  return own.state === 'done' ? t(`board.${own.what}`) : null;
}

function Leaving({ game }: { game: GameCommands }) {
  const t = useT('tower');
  const [sure, setSure] = useState(false);
  if (!sure) return <Button onClick={() => setSure(true)}>{t('board.leave')}</Button>;
  return (
    <>
      <p>{t('board.leaveText')}</p>
      <div className="own__choice" role="group" aria-label={t('board.leaveAsk')}>
        <Button onClick={() => setSure(false)}>{t('board.stay')}</Button>
        <Button
          onClick={() => {
            setSure(false);
            game.leaveLadder();
          }}
        >
          {t('board.takeOff')}
        </Button>
      </div>
    </>
  );
}

export function OwnLine({ game }: { game: GameCommands }) {
  const t = useT('tower');
  const own = useHud((s) => s.own);
  const name = useHud((s) => s.playerName);
  return (
    <div className="own">
      <p className="own__news" role="status">
        <News own={own} />
      </p>
      {name && (
        <section className="own__part">
          {/* Begins anew with the name that was taken over from the other device. */}
          <LineForm key={name} label={t('board.yourName')} action={t('board.change')} initial={name} maxLength={NAME.longest * 2} onSubmit={(text) => game.rename(text)} />
        </section>
      )}
      <section className="own__part">
        <h3 className="own__title display">{t('board.device')}</h3>
        <p>{t('board.deviceText')}</p>
        {own.state === 'code' ? <Code code={own.code} until={own.until} /> : name && <Button onClick={() => game.makeCode()}>{t('board.code')}</Button>}
        <LineForm label={t('board.codeFrom')} action={t('board.join')} maxLength={CODE.length + 4} code onSubmit={(text) => game.useCode(text)} />
      </section>
      {name && (
        <section className="own__part">
          <Leaving game={game} />
        </section>
      )}
      <p className="own__kept">{t('board.kept')}</p>
    </div>
  );
}
