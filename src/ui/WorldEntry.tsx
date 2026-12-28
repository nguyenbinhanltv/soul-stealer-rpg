import { useEffect, useRef, useState, type FormEvent } from 'react';
import '../styles/world.css';
import { enterLandscape, leaveLandscape } from '../engine/landscape';
import { askSession, readSession, type Answer, type Session, type Traveler } from '../net/account';
import type { Calling } from '../world/callings';
import { xpText } from '../world/progression';
import { greeting } from '../world/voice';
import { VERSION } from '../world/protocol';
import { eraseDays } from '../world/rules';
import { AccountCodes } from './AccountCodes';
import { accountText as text } from './accountText';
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

function summary(player: Traveler) {
  return [player.name, player.rank, xpText(player.xp) + ' tu vi', player.area === 'lake' ? 'Băng Hồ' : 'Bến Đèn']
    .filter(Boolean)
    .join(' · ');
}
type Act = 'choose' | 'erase' | 'codes' | 'recover' | 'keep' | 'confirm' | 'continue' | 'restore' | 'create';
export default function WorldEntry({
  touch,
  join,
  toggleSound,
  back = exit,
}: {
  back?: () => void;
  toggleSound: () => void;
  touch: boolean;
  join: (who?: Newcomer) => void;
}) {
  useKeyboardInset();
  const [account, setAccount] = useState<Session>();
  const [message, say] = useState(
      new URLSearchParams(location.search).has('login') ? 'Đăng nhập chưa hoàn tất. Bạn có thể thử lại.' : '',
    ),
    [busy, setBusy] = useState(false);
  const [restore, setRestore] = useState(false);
  const [attempt, retry] = useState(0);
  const [parting, part] = useState(false);
  /** New recovery codes on the screen, and whether the way leads into the world from here. */
  const [shown, show] = useState<{ codes: string[]; into: boolean }>();
  const posting = useRef<AbortController | null>(null);
  const sound = useHud((s) => s.settings.sound !== 'off');
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    readSession(controller.signal)
      .then((data) => {
        if (data.v !== VERSION || data.closed) throw Error();
        if (controller.signal.aborted) return;
        setAccount(data);
        if (data.note) say(data.note);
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
      // Leaving would lose the codes, which nobody can show again.
      if (e.repeat || shown) return;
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
  }, [back, shown]);
  // A calling comes before the name, and both are asked for where the fighters can be seen.
  const pending = account?.pending,
    held = account?.account,
    provider = account?.provider ?? '';
  /** Back from the provider without a fighter. Where accounts are open that is enough, and a fighter can come later. */
  const signing = !!pending && !pending.target && !pending.current && !pending.erase && !pending.codes && !pending.recover;
  const opening = signing && held !== undefined;
  const newcomer: Newcomer | undefined =
    account?.callings?.length && !account.name && !restore && (!pending || (signing && !opening))
      ? { callings: account.callings, invite: account.invite, confirm: signing }
      : undefined;
  /** What Enter and the first button do. */
  const act: Act | undefined = !account
    ? undefined
    : newcomer
      ? 'choose'
      : pending?.erase
        ? 'erase'
        : pending?.codes
          ? 'codes'
          : pending?.recover
            ? 'recover'
            : account.leaving
              ? 'keep'
              : pending
                ? 'confirm'
                : account.name
                  ? 'continue'
                  : restore
                    ? 'restore'
                    : 'create';
  const named = act === 'create' || (act === 'confirm' && signing && !opening);
  /** The second button, for everybody but an account without a fighter. */
  const other = pending ? 'discard' : account?.name ? 'link' : restore && held !== undefined ? 'recover' : 'signin';
  const v = greeting(!!account?.callings?.length);
  function read() {
    setAccount(undefined);
    part(false);
    retry((t) => t + 1);
  }
  async function accountAction(action: 'signin' | 'discard' | 'link' | 'logout' | 'codes' | 'recover' | 'erase') {
    if (busy) return;
    setBusy(true);
    say('');
    try {
      const { ok, data } = await askSession({ action });
      if (!ok) say(data.error || 'Đăng nhập không thành công');
      else if (data.url) location.assign(data.url);
      else if (data.codes) show({ codes: data.codes, into: false });
      else read();
    } catch {
      say('Chưa thể đăng nhập. Vui lòng thử lại.');
    } finally {
      setBusy(false);
    }
  }
  /** Somebody who has just signed in and has no codes gets them now, when nobody asks for the provider again. */
  async function firstCodes(data: Answer, into: boolean) {
    if (data.account?.codes !== 0) return false;
    const answer = await askSession({ action: 'codes' }).catch(() => undefined);
    if (!answer?.data.codes) return false;
    show({ codes: answer.data.codes, into });
    return true;
  }
  /** After something that leads back to this screen. */
  function stayed(message: string) {
    leaveLandscape();
    say(message);
    read();
    setBusy(false);
  }
  async function enter(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!account || busy || posting.current) return;
    if (newcomer) {
      void enterLandscape();
      return join(newcomer);
    }
    if (act === 'codes') return void accountAction('codes');
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    // One that belongs to an account, typed where only the code of a guest works.
    if (act === 'restore' && held !== undefined && String(fields.code).replace(/[\s-]/g, '').length === 20)
      return say(text.wrongDoor(provider));
    // Only somebody who goes on into the world turns the phone.
    const stay = act === 'erase' || act === 'keep' || act === 'recover' || opening;
    if (!stay) void enterLandscape();
    setBusy(true);
    const controller = new AbortController();
    posting.current = controller;
    try {
      const { ok, status, data } = await askSession(
        act === 'create' || act === 'restore'
          ? { ...fields, action: act === 'restore' ? act : undefined, attempt: tryId() }
          : { ...fields, action: act },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if (!ok) {
        leaveLandscape();
        // Someone is signed in after all, or no longer. Ask again who it is before offering a button.
        if (status === 409 || (status === 401 && account.name)) read();
        say(data.error || 'Không thể vào thế giới');
        setBusy(false);
        return;
      }
      // The proof has run out in the meantime, so nothing is deleted yet and the owner signs in again.
      if (data.url) return location.assign(data.url);
      endTry();
      if (act === 'confirm' && (await firstCodes(data, !stay && !data.leaving))) return setBusy(false);
      if (act === 'recover') return stayed(text.recovered(data.account?.codes ?? 0));
      if (act === 'keep') return stayed('Đã giữ lại ' + data.name + '.');
      if (stay || data.leaving) return stayed(data.out ? text.closed : data.account?.codes === 0 ? text.failed : '');
    } catch {
      if (controller.signal.aborted) return;
      // The code may be spent already, and then the account just chosen opens the door by itself.
      if (act === 'recover') return stayed(text.unanswered);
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
    join();
  }
  if (shown)
    return (
      <Menu className="title world-entry world-entry--own" labelledBy="title-name" open>
        <div className="title__start world-entry__codes">
          <h1 id="title-name" className="display" lang="vi">
            {text.listTitle}
          </h1>
          <p>{text.listWhy(provider)}</p>
          <AccountCodes codes={shown.codes} />
          <Button
            primary
            onClick={() => {
              show(undefined);
              if (!shown.into) return read();
              void enterLandscape();
              join();
            }}
          >
            {text.saved}
          </Button>
        </div>
        <p className="world-entry__note">{text.listOnce}</p>
      </Menu>
    );
  return (
    <Menu className={'title world-entry' + (held === undefined ? '' : ' world-entry--own')} labelledBy="title-name" open>
      <header className="title__head">
        <h1 id="title-name" className="title__name display" lang="vi">
          <span>Hồn</span> <span>Kiếm</span>
        </h1>
        <p className="title__sub display-italic">Thế giới mở · Bến Đèn</p>
      </header>
      <form ref={form} className="title__start" onSubmit={enter} data-erase={pending?.erase}>
        {(named || act === 'restore' || act === 'recover') &&
          (!named ? (
            <div className="world-entry__fields">
              <input
                name="code"
                // Copied from paper, letter by letter, and spent the moment it works.
                type={act === 'recover' ? 'text' : 'password'}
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
              {account?.invite && <input aria-label="Mã mời" placeholder="Mã mời" name="invite" type="password" required />}
            </div>
          ))}
        {pending && !opening && (
          <div className="world-entry__identity">
            {pending.current && (
              <p>
                {pending.erase ? provider : 'Khách'} · {summary(pending.current)}
              </p>
            )}
            {pending.erase &&
              (account.name ? (
                <p>Trong {eraseDays} ngày, vào lại là giữ được. Sau đó không lấy lại được nữa.</p>
              ) : (
                <p>{text.closeWarning}</p>
              ))}
            {pending.codes && <p>{held?.codes ? text.renewWarning(held.codes) : text.makeWarning}</p>}
            {pending.recover && <p>{text.lostWarning(provider)}</p>}
            {pending.target && (
              <p>
                {provider} · {summary(pending.target)}
              </p>
            )}
            {pending.current && pending.target && (
              <p>{v('Giữ riêng hai kiếm sĩ.')} Cần mã khôi phục khách để chuyển.</p>
            )}
          </div>
        )}
        {act && (
          <button type="submit" className="button button--primary display" disabled={busy}>
            {busy
              ? 'Đang vào…'
              : {
                  choose: 'Chọn lớp',
                  erase: account?.name ? 'Xóa ' + account.name : text.close,
                  codes: held?.codes ? text.renew : text.make,
                  recover: text.recover,
                  keep: 'Giữ lại ' + account?.name,
                  confirm: pending?.target
                    ? v('Chọn kiếm sĩ này')
                    : account?.name
                      ? 'Xác nhận liên kết'
                      : opening
                        ? text.open
                        : 'Tạo và liên kết',
                  continue: 'Tiếp tục',
                  restore: 'Khôi phục',
                  create: 'Vào thế giới',
                }[act]}
            {!touch && act !== 'erase' && <KeyHint pad="start">Enter</KeyHint>}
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
        {held && !pending && !account.name ? (
          <Button disabled={busy} onClick={() => void accountAction('codes')}>
            {text.codes}
          </Button>
        ) : (
          (pending || (provider && !account?.linked && !account?.leaving)) && (
            <Button onClick={() => void accountAction(other)}>
              {pending?.erase
                ? account?.name
                  ? v('Giữ kiếm sĩ')
                  : text.stay
                : pending?.codes
                  ? text.later
                  : pending
                    ? 'Hủy đăng nhập'
                    : account?.name
                      ? 'Đổi tài khoản'
                      : other === 'recover'
                        ? text.lost(provider)
                        : 'Đăng nhập · ' + provider}
            </Button>
          )
        )}
        <Button
          onClick={() => {
            leaveLandscape();
            back();
          }}
        >
          Về sân hồ
        </Button>
      </form>
      <p className="world-entry__note" role="status">
        {message ||
          (account?.leaving
            ? account.name + ' sẽ bị xóa ngày ' + new Date(account.leaving).toLocaleDateString('vi-VN') + '.'
            : pending
              ? 'Xác nhận với ' + provider
              : account?.name
                ? v('Kiếm sĩ') + ' · ' + account.name
                : held
                  ? text.bare(provider)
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
        {held && !pending && !account.leaving && (account.name ? !held.codes : true) && (
          <button
            type="button"
            disabled={busy}
            className="world-restore"
            onClick={() => void accountAction(account.name ? 'codes' : 'logout')}
          >
            {account.name ? text.make : text.logout}
          </button>
        )}
        {held && !pending && !account.name && (
          <button type="button" disabled={busy} className="world-restore" onClick={() => void accountAction('erase')}>
            {text.close}
          </button>
        )}
        {account && !account.name && !pending && !held && (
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
        <button className="tool" aria-label="Âm thanh" title="Âm thanh (M)" aria-pressed={sound} onClick={toggleSound}>
          <Icon name={sound ? 'sound' : 'silence'} />
        </button>
      </div>
    </Menu>
  );
}
