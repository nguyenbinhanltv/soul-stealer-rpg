import { useEffect, useRef, useState, type FormEvent } from 'react';
import '../styles/world.css';
import { handOf } from '../engine/hands';
import { enterLandscape, leaveLandscape } from '../engine/landscape';
import { accountTower, flags } from '../flags';
import type { Say } from '../i18n';
import { useT } from '../i18n/useT';
import { answered, askSession, readSession, type CodeSet, type Session, type Traveler } from '../net/account';
import type { Calling } from '../world/callings';
import { stageSaid } from '../world/progression';
import { known } from '../world/protocol';
import { eraseDays } from '../world/rules';
import { AccountCodes } from './AccountCodes';
import { moment, moved, settling, undo } from './accountText';
import { useKeyboardInset } from './hooks';
import { evenFor, stageOf } from './lobby/doors';
import { Button, KeyHint } from './parts/Button';
import { type Control, ControlList } from './parts/ControlList';
import { Icon } from './parts/icons';
import { Menu } from './screens/Menu';
import { useHud } from './store';
import { day, linesFor, reader } from './words';

/** The buttons in the words of whoever presses them. `decided`: it is known as what he fights, and so where his skill is. */
export function controlsIn(t: Say, decided = true): readonly Control[] {
  const all: readonly Control[] = [
    { action: t('controls.move'), does: ['up', 'left', 'down', 'right'], touch: t('controls.moveTouch'), pad: ['stick'] },
    { action: t('craft.cutAndParry'), does: ['slash'], mouse: 'left', touch: t('craft.cut'), pad: ['west'] },
    { action: t('glossary.dash'), does: ['dash'], touch: t('glossary.dash'), pad: ['south'] },
    { action: t('craft.blades'), does: ['second'], mouse: 'right', touch: t('craft.blades'), pad: ['r1'] },
    { action: t('keys.formationWorld'), does: ['interact'], touch: t('field.tapName'), pad: ['east'] },
    { action: t('hub.map'), does: ['map'], pad: ['north'] },
    { action: t('craft.book'), does: ['book'], pad: ['l1'] },
    { action: t('hub.company'), does: ['party'], pad: ['l2'] },
    { action: t('glossary.auto'), does: ['toggleAuto'], pad: ['r3'] },
    { action: t('hub.menu'), keys: [['Esc']], pad: ['start'] },
  ];
  const list = all.filter(({ does }) => decided || does?.[0] !== 'second');
  if (!flags.keys) return list;
  // The four skills have taken the buttons of the pages, and the thumb that the map had.
  return [
    ...list.map((c) => (c.does?.[0] === 'map' ? { ...c, touch: t('controls.mapTouch') } : c)),
    { action: t('controls.lastPage'), pad: ['select'] },
  ];
}
export const exit = () => {
  leaveLandscape();
  location.assign(location.pathname);
};

/** Somebody without a fighter, on the way to choose a calling. */
export type Newcomer = {
  callings: Calling[];
  invite: boolean;
  confirm: boolean;
  /** For the arena, where an account does instead of an invitation. */
  arena?: boolean;
};
/** A friend who was picked before there was a way to ask them. */
export type Call = { id: string; even: boolean };
/** Leaves the entry, for the world or straight for the arena. In there `call` is asked for a match. */
export type JoinWorld = (who?: Newcomer, arena?: boolean, call?: Call) => void;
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

function summary(t: Say, player: Traveler) {
  const at = stageOf(player);
  return [
    player.name,
    at && reader(t, undefined)(stageSaid(at)),
    t('plan.cultivated', { xp: player.xp }),
    t(player.area === 'lake' ? 'things.lake' : 'things.shore'),
  ]
    .filter(Boolean)
    .join(' · ');
}
type Act = 'choose' | 'erase' | 'codes' | 'recover' | 'keep' | 'confirm' | 'invite' | 'continue' | 'restore' | 'create';
export default function WorldEntry({
  touch,
  join,
  toggleSound,
  back = exit,
  restoring = false,
  signed,
}: {
  /** Somebody with an account is here. */
  signed?: () => void;
  /** Opens on the field for a recovery code. */
  restoring?: boolean;
  back?: () => void;
  toggleSound: () => void;
  touch: boolean;
  join: JoinWorld;
}) {
  const t = useT('world');
  useKeyboardInset();
  const [account, setAccount] = useState<Session>();
  const [message, say] = useState(
      new URLSearchParams(location.search).has('login') ? t('entry.halfway') : '',
    ),
    [busy, setBusy] = useState(false);
  const [restore, setRestore] = useState(restoring);
  const [attempt, retry] = useState(0);
  const [parting, part] = useState(false);
  /** New recovery codes on the screen, and whether the way leads into the world from here. */
  const [shown, show] = useState<CodeSet & { into: boolean }>();
  /** Whether to make new codes while the old ones are good. */
  const [renewing, renew] = useState(false);
  const posting = useRef<AbortController | null>(null);
  const sound = useHud((s) => s.settings.sound !== 'off');
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const controller = new AbortController();
    readSession(controller.signal)
      .then((data) => {
        if (!known(data.v) || data.closed) throw Error();
        if (controller.signal.aborted) return;
        setAccount(data);
        if (data.account) signed?.();
        if (data.note) say(answered(t, data.note, data.said));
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
  /** Codes that nobody has said to have kept. A phone has room for one text about an account: while it can still be moved,
   * that one counts them in, and with a fighter they are in the journal. */
  const unkept = held?.until || account?.name ? undefined : held?.waiting;
  /** What became of the account, for whoever has it now or has lost it. */
  const fate =
    !account || pending || renewing
      ? ''
      : held?.until
        ? settling(t, provider, held)
        : unkept
          ? ''
          : held?.due
            ? t('account.due')
            : account.moved && !restore
              ? moved(t, provider, account.moved)
              : '';
  /** When an account without a fighter will be deleted. */
  const closing = account?.name ? undefined : held?.leaving;
  const newcomer: Newcomer | undefined =
    account?.callings?.length && !account.name && !closing && !restore && !renewing && (!pending || (signing && !opening))
      ? { callings: account.callings, invite: account.invite, confirm: signing }
      : undefined;
  /** What Enter and the first button do. */
  const act: Act | undefined = !account
    ? undefined
    : newcomer
      ? 'choose'
      : pending?.erase
        ? 'erase'
        : pending?.codes || renewing
          ? 'codes'
          : pending?.recover
            ? 'recover'
            : account.leaving || (closing && !pending)
              ? 'keep'
              : pending
                ? 'confirm'
                : account.name
                  ? account.arenaOnly
                    ? 'invite'
                    : 'continue'
                  : restore
                    ? 'restore'
                    : 'create';
  const named = act === 'create' || (act === 'confirm' && signing && !opening);
  /** The second button, for everybody but an account without a fighter. */
  const other = pending ? 'discard' : account?.name ? 'link' : restore && held !== undefined ? 'recover' : 'signin';
  function read() {
    setAccount(undefined);
    part(false);
    renew(false);
    retry((t) => t + 1);
  }
  async function accountAction(action: 'signin' | 'discard' | 'link' | 'logout' | 'codes' | 'void' | 'recover' | 'erase') {
    if (busy) return;
    setBusy(true);
    say('');
    try {
      const { ok, data } = await askSession({ action });
      if (!ok) say(answered(t, data.error, data.said) || t('entry.refused'));
      else if (data.url) location.assign(data.url);
      else if (data.codes && data.set) show({ codes: data.codes, set: data.set, into: false });
      else {
        if (action === 'void') say(t('account.voided'));
        read();
      }
    } catch {
      say(action === 'codes' ? t('account.failed') : action === 'void' ? t('account.unsaved') : t('entry.later'));
    } finally {
      setBusy(false);
    }
  }
  /** Only now does the new set count, and the old one no longer. */
  async function saved({ set, into }: CodeSet & { into: boolean }) {
    if (busy) return;
    setBusy(true);
    say('');
    if (into) void enterLandscape();
    try {
      const { ok, status, data } = await askSession({ action: 'saved', set });
      if (!ok && status !== 409 && status !== 401) throw Error();
      show(undefined);
      if (ok && into) return join();
      stayed(answered(t, data.error, data.said) ?? '');
    } catch {
      leaveLandscape();
      say(t('account.unsaved'));
    } finally {
      setBusy(false);
    }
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
    const arena = (e.nativeEvent as SubmitEvent).submitter?.dataset.to === 'arena';
    if (newcomer) {
      void enterLandscape();
      return arena ? join({ ...newcomer, invite: false, arena }, arena) : join(newcomer);
    }
    if (arena && !account.linked) return say(t('arena.unlinked'));
    if (act === 'codes') return void accountAction('codes');
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    // One that belongs to an account, typed where only the code of a guest works.
    if (act === 'restore' && held !== undefined && String(fields.code).replace(/[\s-]/g, '').length === 20)
      return say(t('account.wrongDoor', { provider }));
    // Only somebody who goes on into the world turns the phone.
    const stay = act === 'erase' || act === 'keep' || act === 'recover' || opening || !!pending?.undo;
    if (!stay) void enterLandscape();
    setBusy(true);
    const controller = new AbortController();
    posting.current = controller;
    try {
      const { ok, status, data } = await askSession(
        act === 'create' || act === 'restore'
          ? { ...fields, action: act === 'restore' ? act : undefined, attempt: tryId() }
          : arena
            ? { action: 'continue' }
            : { ...fields, action: act },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if (!ok) {
        leaveLandscape();
        // Someone is signed in after all, or no longer. Ask again who it is before offering a button.
        if (status === 409 || (status === 401 && account.name)) read();
        say(answered(t, data.error, data.said) || t('entry.shut'));
        setBusy(false);
        return;
      }
      // The proof has run out in the meantime, so nothing is deleted yet and the owner signs in again.
      if (data.url) return location.assign(data.url);
      endTry();
      if (pending?.undo) return stayed(t('account.recovered'));
      if (act === 'recover') {
        const n = data.account?.codes;
        return stayed(n === undefined ? t('account.recovered') : t('account.recoveredLeft', { n }));
      }
      if (act === 'keep') return stayed(data.name ? t('entry.kept', { name: data.name }) : t('account.stays'));
      // Somebody who has just signed in and has no codes gets them now, when nobody asks for the provider again.
      if (act === 'confirm' && data.account?.codes === 0 && !data.account.until) {
        const { codes, set } = (await askSession({ action: 'codes' }).catch(() => undefined))?.data ?? {};
        // Whoever goes on without them has to know that there are none.
        if (!codes || !set) return stayed(t('account.failed'));
        show({ codes, set, into: !stay && !data.leaving });
        return setBusy(false);
      }
      if (stay || data.leaving) return stayed(data.out ? t('account.closed') : '');
    } catch {
      if (controller.signal.aborted) return;
      // The code may be spent already, and then the account just chosen opens the door by itself.
      if (act === 'recover') return stayed(t('account.unanswered'));
      leaveLandscape();
      say(
        restore && !account.name
          ? t('entry.codeWaits')
          : t('entry.offline'),
      );
      setBusy(false);
      return;
    } finally {
      posting.current = null;
    }
    join(undefined, arena);
  }
  if (shown)
    return (
      <Menu className="title world-entry world-entry--own" labelledBy="title-name" open>
        <div className="title__start world-entry__codes">
          <h1 id="title-name" className="display">
            {t('account.listTitle')}
          </h1>
          <p>{t('account.listWhy', { provider })}</p>
          <AccountCodes codes={shown.codes} />
          <Button primary disabled={busy} onClick={() => void saved(shown)}>
            {t('account.saved')}
          </Button>
        </div>
        <p className="world-entry__note" role="status">
          {message || t('account.listOnce')}
        </p>
      </Menu>
    );
  return (
    <Menu className={'title world-entry' + (held === undefined ? '' : ' world-entry--own')} labelledBy="title-name" open>
      <header className="title__head">
        <h1 id="title-name" className="title__name display" lang="vi">
          <span>Hồn</span> <span>Kiếm</span>
        </h1>
        <p className="title__sub display-italic">{t('world.entry')}</p>
      </header>
      <form ref={form} className="title__start" onSubmit={enter} data-erase={pending?.erase}>
        {act === 'invite' && account?.invite && (
          <div className="world-entry__fields">
            <input aria-label={t('entry.invite')} placeholder={t('entry.invite')} name="invite" type="password" required />
          </div>
        )}
        {(named || act === 'restore' || act === 'recover') &&
          (!named ? (
            <div className="world-entry__fields">
              <input
                name="code"
                // Copied from paper, letter by letter, and spent the moment it works.
                type={act === 'recover' ? 'text' : 'password'}
                aria-label={t('entry.code')}
                placeholder={t('entry.code')}
                required
                maxLength={64}
                autoComplete="off"
                spellCheck={false}
              />
            </div>
          ) : (
            <div className="world-entry__fields">
              <input
                aria-label={t('entry.name')}
                required
                name="name"
                minLength={2}
                maxLength={18}
                placeholder={t('entry.name')}
                autoComplete="off"
              />
              {account?.invite && <input aria-label={t('entry.invite')} placeholder={t('entry.invite')} name="invite" type="password" required />}
            </div>
          ))}
        {fate && (
          <div className="world-entry__identity">
            <p>{fate}</p>
          </div>
        )}
        {unkept && !pending && !renewing && (
          <div className="world-entry__identity">
            <p>{t('account.waiting', { made: moment(t, unkept) })}</p>
            <Button disabled={busy} onClick={() => void accountAction('void')}>
              {t('account.void')}
            </Button>
          </div>
        )}
        {renewing && (
          <div className="world-entry__identity">
            <p>{t('account.renewWarning', { n: held?.codes ?? 0 })}</p>
          </div>
        )}
        {pending && (!opening || pending.undo) && (
          <div className="world-entry__identity">
            {pending.undo && <p>{undo(t, provider, pending.undo)}</p>}
            {pending.current && (
              <p>
                {pending.erase ? provider : t('lobby.guest')} · {summary(t, pending.current)}
              </p>
            )}
            {pending.erase &&
              (account.name ? (
                <p>{t('entry.eraseRule', { n: eraseDays })}</p>
              ) : (
                <p>{t('account.closeWarning')}</p>
              ))}
            {pending.erase && held && accountTower && <p>{account.name ? t('account.closeToo') : t('account.closeWait', { n: eraseDays })}</p>}
            {pending.codes && <p>{held?.codes ? t('account.renewWarning', { n: held.codes }) : t('account.makeWarning')}</p>}
            {pending.recover && <p>{t('account.lostWarning', { provider })}</p>}
            {pending.target && (
              <p>
                {provider} · {summary(t, pending.target)}
              </p>
            )}
            {pending.current && pending.target && (
              <p>{t('entry.apart')}</p>
            )}
          </div>
        )}
        {act && (
          <button type="submit" className="button button--primary display" disabled={busy}>
            {busy
              ? t('entry.entering')
              : {
                  choose: t('entry.choose'),
                  erase: account?.name ? t('entry.erase', { name: account.name }) : t('account.close'),
                  codes: held?.codes ? t('account.renew') : t('account.make'),
                  recover: t('account.recover'),
                  keep: closing ? t('account.stay') : t('entry.keep', { name: account?.name ?? '' }),
                  confirm: pending?.undo
                    ? t('account.recover')
                    : pending?.target
                      ? t('entry.take')
                      : account?.name
                        ? t('entry.link')
                        : opening
                          ? t('account.open')
                          : t('entry.make'),
                  invite: t('lobby.enterWorld'),
                  continue: t('hub.resume'),
                  restore: t('entry.restore'),
                  create: t('lobby.enterWorld'),
                }[act]}
            {!touch && act !== 'erase' && <KeyHint pad="start">Enter</KeyHint>}
          </button>
        )}
        {account?.arena && (account.name || (newcomer && evenFor(account))) && !account.pending && !account.leaving && (
          // It asks for no invitation, so an empty field for one is no matter.
          <button type="submit" formNoValidate className="button display" data-to="arena" disabled={busy}>
            {t('glossary.arena')}
          </button>
        )}
        {account?.leaving && (
          <Button
            disabled={busy}
            onClick={() => {
              if (account.linked || parting) return void accountAction('logout');
              part(true);
              say(t('entry.changeRule', { name: account.name ?? '' }));
            }}
          >
            {parting ? t('entry.changeAnyway') : t('entry.other')}
          </Button>
        )}
        {held && !pending && !account.name ? (
          !held.until && !closing && (
            <Button
              disabled={busy}
              onClick={() => {
                say('');
                if (renewing || held.codes) renew(!renewing);
                else void accountAction('codes');
              }}
            >
              {renewing ? t('account.later') : held.codes ? t('account.renew') : t('account.make')}
            </Button>
          )
        ) : (
          (pending || (provider && !account?.linked && !account?.leaving)) && (
            <Button onClick={() => void accountAction(other)}>
              {pending?.erase
                ? account?.name
                  ? t('entry.stay')
                  : t('account.stay')
                : pending?.codes
                  ? t('account.later')
                  : pending
                    ? t('entry.cancel')
                    : account?.name
                      ? t('entry.switch')
                      : other === 'recover'
                        ? t('account.lost', { provider })
                        : t('entry.signIn', { provider })}
            </Button>
          )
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
            ? t('entry.leaving', { name: account.name ?? '', day: day(account.leaving) })
            : pending
              ? t('entry.confirm', { provider })
              : closing
                ? t('account.closing', { day: new Date(closing) })
                : account?.name
                  ? t(account.arenaOnly ? 'lobby.onlyArena' : 'entry.who', { name: account.name })
                  : held
                    ? t('account.bare', { provider })
                    : account
                      ? restore
                        ? t('entry.endsOld')
                        : t('entry.already')
                      : t('entry.connecting'))}
        {!account && message && (
          <button
            type="button"
            className="world-restore"
            onClick={() => {
              say('');
              retry((n) => n + 1);
            }}
          >
            {t('entry.reconnect')}
          </button>
        )}
        {held && !pending && !renewing && !account.leaving && (account.name ? !held.codes && !held.until : true) && (
          <button
            type="button"
            disabled={busy}
            className="world-restore"
            onClick={() => void accountAction(account.name ? 'codes' : 'logout')}
          >
            {account.name ? t('account.make') : t('account.logout')}
          </button>
        )}
        {/* Everybody else finds both in the journal, which is in the open world. */}
        {held && !pending && !renewing && account.name && account.arenaOnly && !account.leaving && (
          <>
            <button type="button" disabled={busy} className="world-restore" onClick={() => void accountAction('logout')}>
              {t('account.logout')}
            </button>
            {!held.until && (
              <button type="button" disabled={busy} className="world-restore" onClick={() => void accountAction('erase')}>
                {t('entry.erase', { name: account.name })}
              </button>
            )}
          </>
        )}
        {held && !pending && !renewing && !account.name && !held.until && !closing && (
          <>
            <button type="button" disabled={busy} className="world-restore" onClick={() => void accountAction('recover')}>
              {t('account.recoverOld')}
            </button>
            <button type="button" disabled={busy} className="world-restore" onClick={() => void accountAction('erase')}>
              {t('account.close')}
            </button>
          </>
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
            {t(restore ? 'lobby.make' : 'lobby.code')}
          </button>
        )}
      </p>
      <ControlList
        mode="world"
        touch={touch}
        controls={controlsIn(
          linesFor(t, flags.keys ? account?.calling : undefined),
          !flags.keys || (!!account && (!account.callings?.length || !!account.name)),
        )}
        compact
        hand={handOf(account?.calling)}
      />
      <div className="title__tools">
        <button className="tool" aria-label={t('common.sound')} title={t('common.soundKey')} aria-pressed={sound} onClick={toggleSound}>
          <Icon name={sound ? 'sound' : 'silence'} />
        </button>
      </div>
    </Menu>
  );
}
