import { useEffect, useRef, useState, type FormEvent } from 'react';
import '../styles/world.css';
import { enterLandscape, leaveLandscape } from '../engine/landscape';
import { useT } from '../i18n/useT';
import type { Calling } from '../world/callings';
import { xpText } from '../world/progression';
import { greeting } from '../world/voice';
import { VERSION } from '../world/protocol';
import { eraseDays } from '../world/rules';
import { Button, KeyHint } from './parts/Button';
import { useKeyboardInset } from './hooks';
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
/** The same buttons in the words of whoever presses them. */
export const controlsIn = (say: (text: string) => string): readonly Control[] =>
  worldControls.map((c) => ({ ...c, action: say(c.action), touch: c.touch && say(c.touch) }));
export const exit = () => {
  leaveLandscape();
  location.assign(location.pathname);
};

/** Somebody without a fighter, on the way to choose a calling. */
export type Newcomer = { callings: Calling[]; invite: boolean; confirm: boolean };
/** Leaves the entry, for the world or straight for the arena. */
export type JoinWorld = (who?: Newcomer, arena?: boolean) => void;
const tryKey = 'hk-world-try';
let lastTry = '';
/** Making or restoring a fighter keeps one name until it has worked, also across a reload. When only the reply was
 * lost, the server knows the same try again and answers with the same fighter, even if the code is spent. */
export function tryId() {
  try {
    lastTry ||= sessionStorage.getItem(tryKey) ?? '';
    lastTry ||= crypto.randomUUID();
    sessionStorage.setItem(tryKey, lastTry);
  } catch {
    /* Without storage it lasts as long as this page. */
    lastTry ||= crypto.randomUUID();
  }
  return lastTry;
}
export function endTry() {
  lastTry = '';
  try {
    sessionStorage.removeItem(tryKey);
  } catch {
    /* Nothing was kept. */
  }
}

type Traveler = { name: string; rank?: string; xp: number; area: string };
type Account = {
  name: string | null;
  invite: boolean;
  callings?: Calling[];
  provider?: string;
  linked?: boolean;
  /** `erase`: the owner has signed in again to delete the current fighter. */
  pending?: { target?: Traveler; current?: Traveler; erase?: boolean };
  /** When this fighter will be erased, unless its owner keeps it before then. */
  leaving?: number;
  note?: string;
  /** The arena is open. */
  arena?: boolean;
};
function summary(player: Traveler) {
  return [player.name, player.rank, xpText(player.xp) + ' tu vi', player.area === 'lake' ? 'Băng Hồ' : 'Bến Đèn']
    .filter(Boolean)
    .join(' · ');
}
export default function WorldEntry({
  touch,
  join,
  toggleSound,
  back = exit,
}: {
  back?: () => void;
  toggleSound: () => void;
  touch: boolean;
  join: JoinWorld;
}) {
  const t = useT('world');
  useKeyboardInset();
  const [account, setAccount] = useState<Account>();
  const [message, say] = useState(
      new URLSearchParams(location.search).has('login') ? 'Đăng nhập chưa hoàn tất. Bạn có thể thử lại.' : '',
    ),
    [busy, setBusy] = useState(false);
  const [restore, setRestore] = useState(false);
  const [attempt, retry] = useState(0);
  const [parting, part] = useState(false);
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
        if (controller.signal.aborted) return;
        setAccount(data);
        if (data.note) say(data.note);
      })
      .catch(() => {
        if (!controller.signal.aborted) say(t('world.closed'));
      });
    return () => {
      controller.abort();
      posting.current?.abort();
    };
  }, [attempt]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.repeat) return;
      if (e.code === 'Escape') {
        leaveLandscape();
        back();
      }
      // Deleting a fighter takes the button itself, not a key pressed somewhere on the page.
      if (form.current?.dataset.erase) return;
      if (e.code === 'Enter' && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLInputElement))
        form.current?.requestSubmit();
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [back]);
  // A calling comes before the name, and both are asked for where the fighters can be seen.
  const newcomer: Newcomer | undefined =
    account?.callings?.length && !account.name && !restore && (!account.pending || (!account.pending.target && !account.pending.erase))
      ? { callings: account.callings, invite: account.invite, confirm: !!account.pending }
      : undefined;
  const v = greeting(!!account?.callings?.length);
  function read() {
    setAccount(undefined);
    part(false);
    retry((t) => t + 1);
  }
  async function accountAction(action: 'signin' | 'discard' | 'link' | 'logout') {
    if (busy) return;
    setBusy(true);
    say('');
    try {
      const response = await fetch('/world/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
        signal: AbortSignal.timeout(12000),
      });
      const data = await response.json();
      if (!response.ok) say(data.error || 'Đăng nhập không thành công');
      else if (data.url) location.assign(data.url);
      else read();
    } catch {
      say('Chưa thể đăng nhập. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }
  async function enter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!account || busy || posting.current) return;
    const arena = (e.nativeEvent as SubmitEvent).submitter?.dataset.to === 'arena';
    if (arena && !account.linked) return say(t('arena.unlinked'));
    if (newcomer) {
      void enterLandscape();
      return join(newcomer);
    }
    // Only somebody who goes on into the world turns the phone.
    const stay = account.pending?.erase ? 'erase' : account.leaving ? 'keep' : '';
    if (!stay) void enterLandscape();
    setBusy(true);
    const controller = new AbortController();
    posting.current = controller;
    try {
      const res = await fetch('/world/session', {
        method: 'POST',
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          stay
            ? { action: stay }
            : account.pending
              ? { ...Object.fromEntries(new FormData(e.currentTarget)), action: 'confirm' }
              : account.name
                ? { action: 'continue' }
                : {
                    ...Object.fromEntries(new FormData(e.currentTarget)),
                    action: restore ? 'restore' : undefined,
                    attempt: tryId(),
                  },
        ),
      });
      const data = await res.json();
      if (controller.signal.aborted) return;
      if (!res.ok) {
        leaveLandscape();
        // Someone is signed in after all, or no longer. Ask again who it is before offering a button.
        if (res.status === 409 || (res.status === 401 && account.name)) read();
        say(data.error || 'Không thể vào thế giới');
        setBusy(false);
        return;
      }
      // The proof has run out in the meantime, so nothing is deleted yet and the owner signs in again.
      if (data.url) return location.assign(data.url);
      endTry();
      if (stay || data.leaving) {
        leaveLandscape();
        say(stay === 'keep' ? 'Đã giữ lại ' + data.name + '.' : '');
        read();
        setBusy(false);
        return;
      }
    } catch {
      if (controller.signal.aborted) return;
      leaveLandscape();
      say(
        restore && !account.name
          ? 'Chưa nhận được trả lời. Thử lại ngay, mã này vẫn dùng được.'
          : 'Không thể kết nối đến bến',
      );
      setBusy(false);
      return;
    } finally {
      posting.current = null;
    }
    join(undefined, arena);
  }
  return (
    <Menu className="title world-entry" labelledBy="title-name" open>
      <header className="title__head">
        <h1 id="title-name" className="title__name display" lang="vi">
          <span>Hồn</span> <span>Kiếm</span>
        </h1>
        <p className="title__sub display-italic">{t('world.entry')}</p>
      </header>
      <form ref={form} className="title__start" onSubmit={enter} data-erase={account?.pending?.erase}>
        {account &&
          !account.name &&
          !account.pending?.target &&
          !newcomer &&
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
                aria-label={v('Tên kiếm sĩ')}
                required
                name="name"
                minLength={2}
                maxLength={18}
                placeholder={v('Tên kiếm sĩ')}
                autoComplete="off"
              />
              {account.invite && <input aria-label="Mã mời" placeholder="Mã mời" name="invite" type="password" required />}
            </div>
          ))}
        {account?.pending && (
          <div className="world-entry__identity">
            {account.pending.current && (
              <p>
                {account.pending.erase ? account.provider : 'Khách'} · {summary(account.pending.current)}
              </p>
            )}
            {account.pending.erase && <p>Trong {eraseDays} ngày, vào lại là giữ được. Sau đó không lấy lại được nữa.</p>}
            {account.pending.target && (
              <p>
                {account.provider} · {summary(account.pending.target)}
              </p>
            )}
            {account.pending.current && account.pending.target && (
              <p>{v('Giữ riêng hai kiếm sĩ.')} Cần mã khôi phục khách để chuyển.</p>
            )}
          </div>
        )}
        {account && (
          <button type="submit" className="button button--primary display" disabled={busy}>
            {busy
              ? 'Đang vào…'
              : newcomer
                ? 'Chọn lớp'
                : account.pending?.erase
                ? 'Xóa ' + account.name
                : account.leaving
                  ? 'Giữ lại ' + account.name
                  : account.pending
                    ? account.pending.target
                      ? v('Chọn kiếm sĩ này')
                      : account.name
                        ? 'Xác nhận liên kết'
                        : 'Tạo và liên kết'
                    : account.name
                      ? 'Tiếp tục'
                      : restore
                        ? 'Khôi phục'
                        : 'Vào thế giới'}
            {!touch && !account.pending?.erase && <KeyHint pad="start">Enter</KeyHint>}
          </button>
        )}
        {account?.arena && account.name && !account.pending && !account.leaving && (
          <button type="submit" className="button display" data-to="arena" disabled={busy}>
            {t('glossary.arena')}
          </button>
        )}
        {account?.leaving && (
          <Button
            disabled={busy}
            onClick={() => {
              if (account.linked || parting) return void accountAction('logout');
              part(true);
              say('Đổi rồi thì chỉ còn mã khôi phục mới giữ lại được ' + account.name + '.');
            }}
          >
            {parting ? 'Vẫn đổi' : v('Dùng kiếm sĩ khác')}
          </Button>
        )}
        {(account?.pending || (account?.provider && !account.linked && !account.leaving)) && (
          <Button onClick={() => void accountAction(account.pending ? 'discard' : account.name ? 'link' : 'signin')}>
            {account.pending?.erase
              ? v('Giữ kiếm sĩ')
              : account.pending
                ? 'Hủy đăng nhập'
                : account.name
                  ? 'Đổi tài khoản'
                  : 'Đăng nhập · ' + account.provider}
          </Button>
        )}
        <Button
          onClick={() => {
            leaveLandscape();
            back();
          }}
        >
          {t('world.leave')}
        </Button>
      </form>
      <p className="world-entry__note" role="status">
        {message ||
          (account?.leaving
            ? account.name + ' sẽ bị xóa ngày ' + new Date(account.leaving).toLocaleDateString('vi-VN') + '.'
            : account?.pending
              ? 'Xác nhận với ' + account.provider
              : account?.name
                ? v('Kiếm sĩ') + ' · ' + account.name
                : account
                  ? restore
                    ? 'Dùng mã sẽ kết thúc phiên cũ.'
                    : v('Đã có kiếm sĩ?')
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
        {account && !account.name && !account.pending && (
          <button
            type="button"
            disabled={busy}
            className="world-restore"
            onClick={() => {
              say('');
              setRestore(!restore);
            }}
          >
            {restore ? v('Tạo kiếm sĩ') : 'Dùng mã khôi phục'}
          </button>
        )}
      </p>
      <ControlList touch={touch} controls={worldControls} compact />
      <div className="title__tools">
        <button className="tool" aria-label={t('common.sound')} title={t('common.soundKey')} aria-pressed={sound} onClick={toggleSound}>
          <Icon name={sound ? 'sound' : 'silence'} />
        </button>
      </div>
    </Menu>
  );
}
