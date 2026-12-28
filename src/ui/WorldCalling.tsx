import { useRef, useState, type FormEvent } from 'react';
import { leaveLandscape } from '../engine/landscape';
import { useT } from '../i18n/useT';
import { craftsmen, type Calling } from '../world/callings';
import { Button, KeyHint } from './parts/Button';
import { Menu } from './screens/Menu';
import { endTry, exit, tryId, type Newcomer } from './WorldEntry';

/** The first thing asked of somebody new: what to be. The fighters behind the cards are the real ones, and each stands
 * above his own card. Nothing is chosen beforehand and nothing is saved before there is a name. */
export function Choosing({
  newcomer,
  calling,
  pick,
  rehearse,
  enter,
  touch,
}: {
  newcomer: Newcomer;
  calling?: Calling;
  pick: (calling: Calling) => void;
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
    craft = calling && craftsmen[calling];
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (posting.current || !calling) return;
    posting.current = true;
    setBusy(true);
    say('');
    try {
      const response = await fetch('/world/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...Object.fromEntries(new FormData(e.currentTarget)),
          calling,
          action: newcomer.confirm ? 'confirm' : undefined,
          attempt: tryId(),
        }),
        signal: AbortSignal.timeout(12000),
      });
      const data = await response.json();
      if (response.ok) {
        endTry();
        return enter();
      }
      say(data.error || 'Không thể vào thế giới');
    } catch {
      say('Không thể kết nối đến bến');
    } finally {
      posting.current = false;
      setBusy(false);
    }
  }
  return (
    <Menu className="world-callings" labelledBy="calling-name" open>
      <header className="world-callings__head">
        <h1 id="calling-name" className="display" lang="vi">
          {naming && craft ? craft.name : 'Chọn lớp'}
        </h1>
        <Button
          onClick={() => {
            say('');
            if (naming) return name(false);
            leaveLandscape();
            exit();
          }}
        >
          {naming ? 'Chọn lại' : t('world.leave')}
        </Button>
      </header>
      {naming ? (
        <form className="world-entry world-callings__form" onSubmit={submit}>
          <div className="world-entry__fields">
            <input
              aria-label="Tên nhân vật"
              autoFocus={!touch}
              required
              name="name"
              minLength={2}
              maxLength={18}
              placeholder="Tên nhân vật"
              autoComplete="off"
            />
            {newcomer.invite && <input aria-label="Mã mời" placeholder="Mã mời" name="invite" type="password" required />}
          </div>
          <button type="submit" className="button button--primary display" disabled={busy}>
            {busy ? 'Đang vào…' : newcomer.confirm ? 'Tạo và liên kết' : 'Vào thế giới'}
            {!touch && <KeyHint pad="start">Enter</KeyHint>}
          </button>
          <p className="world-entry__note" role="status">
            {message}
          </p>
        </form>
      ) : (
        <>
          <ul className="world-callings__cards" style={{ '--count': callings.length } as React.CSSProperties}>
            {callings.map((id) => {
              const { name, line, price } = craftsmen[id];
              return (
                <li key={id}>
                  <button type="button" className="world-calling" aria-pressed={id === calling} onClick={() => pick(id)}>
                    <span className="world-calling__name display">{name}</span>
                    <span>{line}</span>
                    <span className="world-calling__price">{price}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="world-callings__next" role="group" aria-label="Lớp đã chọn">
            <Button disabled={!craft} onClick={rehearse}>
              Đánh thử
            </Button>
            <Button primary disabled={!craft} onClick={() => name(true)}>
              {craft ? 'Làm ' + craft.name : 'Chưa chọn lớp'}
            </Button>
          </div>
        </>
      )}
    </Menu>
  );
}
