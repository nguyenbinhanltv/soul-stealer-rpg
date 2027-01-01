import { useRef, useState, type FormEvent } from 'react';
import { leaveLandscape } from '../engine/landscape';
import { useT } from '../i18n/useT';
import { answered, askSession } from '../net/account';
import { bodyOf, type BodyId } from '../world/bodies';
import type { Calling } from '../world/callings';
import { BodyChoice } from './parts/BodyChoice';
import { Button, KeyHint } from './parts/Button';
import { Menu } from './screens/Menu';
import { endTry, exit, tryId, type Newcomer } from './WorldEntry';

/** The first thing asked of somebody new: what to be. The fighters behind the cards are the real ones, and each stands
 * above his own card. Nothing is chosen beforehand and nothing is saved before there is a name. */
export function Choosing({
  newcomer,
  calling,
  body,
  pick,
  turn,
  rehearse,
  enter,
  touch,
}: {
  newcomer: Newcomer;
  calling?: Calling;
  /** Missing until it is touched: then each stands there as he always has. */
  body?: BodyId;
  pick: (calling: Calling) => void;
  turn: (body: BodyId) => void;
  rehearse: () => void;
  enter: () => void;
  touch: boolean;
}) {
  const t = useT('world');
  const [naming, name] = useState(false),
    [busy, setBusy] = useState(false),
    [message, say] = useState('');
  const posting = useRef(false);
  const { callings } = newcomer,
    named = (id: Calling) => t(`glossary.${id}`);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (posting.current || !calling) return;
    posting.current = true;
    setBusy(true);
    say('');
    try {
      const { ok, data } = await askSession({
        ...Object.fromEntries(new FormData(e.currentTarget)),
        calling,
        body: bodyOf(calling, body),
        action: newcomer.confirm ? 'confirm' : undefined,
        arena: newcomer.arena,
        attempt: tryId(),
      });
      if (ok) {
        endTry();
        return enter();
      }
      say(answered(t, data.error, data.said) || t('entry.shut'));
    } catch {
      say(t('entry.offline'));
    } finally {
      posting.current = false;
      setBusy(false);
    }
  }
  return (
    <Menu className="world-callings" labelledBy="calling-name" open>
      <header className="world-callings__head">
        <h1 id="calling-name" className="display">
          {naming && calling ? named(calling) : t('entry.choose')}
        </h1>
        <Button
          onClick={() => {
            say('');
            if (naming) return name(false);
            leaveLandscape();
            exit();
          }}
        >
          {naming ? t('entry.chooseAgain') : t('world.leave')}
        </Button>
      </header>
      {naming ? (
        <form className="world-entry world-callings__form" onSubmit={submit}>
          <div className="world-entry__fields">
            <input
              aria-label={t('entry.name')}
              autoFocus={!touch}
              required
              name="name"
              minLength={2}
              maxLength={18}
              placeholder={t('entry.name')}
              autoComplete="off"
            />
            {newcomer.invite && <input aria-label={t('entry.invite')} placeholder={t('entry.invite')} name="invite" type="password" required />}
          </div>
          <button type="submit" className="button button--primary display" disabled={busy}>
            {t(busy ? 'entry.entering' : newcomer.confirm ? 'entry.make' : newcomer.arena ? 'lobby.enterArena' : 'lobby.enterWorld')}
            {!touch && <KeyHint pad="start">Enter</KeyHint>}
          </button>
          <p className="world-entry__note" role="status">
            {message}
          </p>
        </form>
      ) : (
        <>
          <ul className="world-callings__cards" style={{ '--count': callings.length } as React.CSSProperties}>
            {callings.map((id) => (
              <li key={id}>
                <button type="button" className="world-calling" aria-pressed={id === calling} onClick={() => pick(id)}>
                  <span className="world-calling__name display">{named(id)}</span>
                  <span>{t(`way.${id}Line`)}</span>
                  <span className="world-calling__price">{t(`way.${id}Price`)}</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="world-callings__next" role="group" aria-label={t('entry.chosen')}>
            <BodyChoice t={t} value={bodyOf(calling, body)} onChange={turn} />
            <Button disabled={!calling} onClick={rehearse}>
              {t('entry.rehearse')}
            </Button>
            <Button primary disabled={!calling} onClick={() => name(true)}>
              {calling ? t('entry.become', { calling: named(calling) }) : t('entry.notChosen')}
            </Button>
          </div>
        </>
      )}
    </Menu>
  );
}
