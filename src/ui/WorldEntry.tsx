import { useEffect, useRef, useState, type FormEvent } from 'react';
import '../styles/world.css';
import { enterLandscape, leaveLandscape } from '../engine/landscape';
import { VERSION } from '../world/protocol';
import { Button, KeyHint } from './parts/Button';
import { type Control, ControlList } from './parts/ControlList';
import { Icon } from './parts/icons';
import { Menu } from './screens/Menu';
import { useHud } from './store';

export const worldControls: readonly Control[] = [
  { action: 'Di chuyển', does: ['up', 'left', 'down', 'right'], touch: 'Kéo bên trái', pad: ['stick'] },
  { action: 'Chém và đỡ', does: ['slash'], mouse: 'left', touch: 'Chém', pad: ['west'] },
  { action: 'Lướt', does: ['dash'], touch: 'Lướt', pad: ['south'] },
  { action: 'Phi kiếm', does: ['volley'], mouse: 'right', touch: 'Phi kiếm', pad: ['r1'] },
  { action: 'Tương tác', does: ['formation'], touch: 'Chạm tên', pad: ['east'] },
  { action: 'Bản đồ', does: ['wheel'], pad: ['north'] },
  { action: 'Kiếm phổ', does: ['cycleTarget'], pad: ['l1'] },
  { action: 'Đồng hành', does: ['myriad'], pad: ['l2'] },
  { action: 'Tự chém', does: ['toggleAuto'], pad: ['r3'] },
  { action: 'Trình đơn', keys: [['Esc']], pad: ['start'] },
];
export const exit = () => {
  leaveLandscape();
  location.assign(location.pathname);
};

export default function WorldEntry({
  touch,
  join,
  toggleSound,
  back = exit,
}: {
  back?: () => void;
  toggleSound: () => void;
  touch: boolean;
  join: () => void;
}) {
  const [account, setAccount] = useState<{ name: string | null; invite: boolean }>();
  const [message, say] = useState(''),
    [busy, setBusy] = useState(false);
  const [restore, setRestore] = useState(false);
  const [attempt, retry] = useState(0);
  const posting = useRef<AbortController | null>(null);
  const sound = useHud((s) => s.settings.sound !== 'off');
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/world/session', { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]) })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data = await r.json();
        if (data.v !== VERSION) throw Error();
        if (!controller.signal.aborted) setAccount(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) say('Thế giới đang bảo trì. Bạn vẫn có thể vào sân hồ.');
      });
    return () => {
      controller.abort();
      posting.current?.abort();
    };
  }, [attempt]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.repeat) return;
      if (e.code === 'Escape') { leaveLandscape(); back(); }
      if (e.code === 'Enter' && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement))
        form.current?.requestSubmit();
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [back]);
  async function enter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!account || busy || posting.current) return;
    void enterLandscape();
    setBusy(true);
    const controller = new AbortController();
    posting.current = controller;
    try {
      const res = await fetch('/world/session', {
        method: 'POST',
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          account.name
            ? { action: 'continue' }
            : {
                ...Object.fromEntries(new FormData(e.currentTarget)),
                action: restore ? 'restore' : undefined,
              },
        ),
      });
      const data = await res.json();
      if (controller.signal.aborted) return;
      if (!res.ok) {
        leaveLandscape();
        if (res.status === 401 && account.name) {
          setAccount(undefined);
          retry((n) => n + 1);
        }
        say(data.error || 'Không thể vào thế giới');
        setBusy(false);
        return;
      }
    } catch {
      if (controller.signal.aborted) return;
      leaveLandscape();
      say('Không thể kết nối đến bến');
      setBusy(false);
      return;
    } finally {
      posting.current = null;
    }
    join();
  }
  return (
    <Menu className="title world-entry" labelledBy="title-name" open>
      <header className="title__head">
        <h1 id="title-name" className="title__name display" lang="vi">
          <span>Hồn</span> <span>Kiếm</span>
        </h1>
        <p className="title__sub display-italic">Thế giới mở · Bến Đèn</p>
      </header>
      <form ref={form} className="title__start" onSubmit={enter}>
        {account &&
          !account.name &&
          (restore ? (
            <div className="world-entry__fields">
              <input
                name="code"
                type="password"
                aria-label="Mã khôi phục"
                placeholder="Mã khôi phục"
                required
                maxLength={64}
                autoComplete="off"
                spellCheck={false}
              />
            </div>
          ) : (
            <div className="world-entry__fields">
              <input
                aria-label="Tên kiếm sĩ"
                required
                name="name"
                minLength={2}
                maxLength={18}
                placeholder="Tên kiếm sĩ"
                autoComplete="off"
              />
              {account.invite && <input aria-label="Mã mời" placeholder="Mã mời" name="invite" type="password" required />}
            </div>
          ))}
        {account && (
          <button type="submit" className="button button--primary display" disabled={busy}>
            {busy ? 'Đang vào…' : account.name ? 'Tiếp tục' : restore ? 'Khôi phục' : 'Vào thế giới'}
            {!touch && <KeyHint pad="start">Enter</KeyHint>}
          </button>
        )}
        <Button onClick={() => { leaveLandscape(); back(); }}>Về sân hồ</Button>
      </form>
      <p className="world-entry__note" role="status">
        {message ||
          (account?.name
            ? 'Kiếm sĩ · ' + account.name
            : account
              ? restore
                ? 'Dùng mã sẽ kết thúc phiên cũ.'
                : 'Đã có kiếm sĩ?'
              : 'Đang kết nối…')}
        {!account && message && (
          <button
            type="button"
            className="world-restore"
            onClick={() => {
              say('');
              retry((n) => n + 1);
            }}
          >
            Kết nối lại
          </button>
        )}
        {account && !account.name && (
          <button
            type="button"
            disabled={busy}
            className="world-restore"
            onClick={() => {
              say('');
              setRestore(!restore);
            }}
          >
            {restore ? 'Tạo kiếm sĩ' : 'Dùng mã khôi phục'}
          </button>
        )}
      </p>
      <ControlList touch={touch} controls={worldControls} compact />
      <div className="title__tools">
        <button className="tool" aria-label="Âm thanh" title="Âm thanh (M)" aria-pressed={sound} onClick={toggleSound}>
          <Icon name={sound ? 'sound' : 'silence'} />
        </button>
      </div>
    </Menu>
  );
}
