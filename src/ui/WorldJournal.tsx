import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { PlainKey } from '../i18n';
import { answered, type CodeSet, type Held } from '../net/account';
import { canGreet, monstersPerCredit, type Hero } from '../world/build';
import { finished } from '../world/deeds';
import { enabled } from '../world/journey';
import { extend } from '../world/pages';
import { profile, rankSaid } from '../world/progression';
import type { Frame } from '../world/protocol';
import { progressHint } from '../world/route';
import { eraseDays } from '../world/rules';
import { listed, thing, type Saying } from '../world/say';
import { AccountCodes } from './AccountCodes';
import { moment, settling } from './accountText';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm, useAsk } from './parts/Confirm';
import { Mark } from './parts/Mark';
import { visitHunt } from './visit';
import { day, kept, moments, number, useLines, useWords } from './words';

const unread = 'diary.unread';
/** So many finished things are named after a trip. */
const named = 6;
type Entry = { revision: number; at: string; message: string; said?: Saying[] | null; xp: number; ash: number };
type Journal = {
  expires: string | null;
  rows: Entry[];
  more?: boolean;
  provider?: string;
  devices?: { id: string; label: string; seen: string; current: boolean }[];
  /** Missing while accounts of their own are closed, null for a guest. */
  account?: Held | null;
};
/** New codes that nobody has said to have kept yet. In a fight this page may have to close at once, and then it shows them
 * again. Until they are kept the old ones work. */
let unkept: CodeSet | undefined;
/** The server calls a browser it does not know by this word. */
const unknownBrowser = 'Trình duyệt';
const signed = (n: number) => (n < 0 ? '' : '+') + number(n);
const tabs = {
  history: 'diary.journal',
  account: 'diary.recovery',
} as const satisfies Record<string, PlainKey>;
type Tab = keyof typeof tabs;

export function WorldJournal({
  hero,
  frame,
  first,
  shortPlan,
  paths,
  preview,
}: {
  preview?: boolean;
  paths?: ReactNode;
  hero: Hero;
  frame: Pick<Frame, 'combat' | 'dead'>;
  first: { hero: Hero; at: number } | null;
  shortPlan?: boolean;
}) {
  const t = useLines(hero),
    v = useWords(hero),
    rank = profile(hero),
    start = first && profile(first.hero)?.title;
  const progress = useMemo(() => shortPlan ? visitHunt(first, hero) : undefined, [shortPlan, first, hero]);
  const done = useMemo(() => (first ? finished(first.hero, hero) : []), [first, hero]);
  const [tab, switchTab] = useState<Tab>('history');
  const [journal, read] = useState<Journal>();
  const [error, warn] = useState('');
  const worth = (xp: number | string) => t(rank ? 'plan.cultivated' : 'loadout.xp', { xp });
  const [busy, wait] = useState(false);
  const [confirm, ask] = useAsk(frame, (id) => [
    journal?.expires,
    journal?.provider,
    journal?.devices?.some((d) => d.id === id),
    journal?.account?.made,
  ]);
  const [code, show] = useState('');
  const [codes, setCodes] = useState(unkept);
  const showCodes = (fresh?: CodeSet) => setCodes((unkept = fresh));
  const device = (label: string) => label.replace(unknownBrowser, t('diary.browser'));
  const list = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    list.current?.scrollIntoView({ block: 'start' });
  }, [codes, tab]);
  const [copied, copiedToClipboard] = useState(false);
  const [reload, refresh] = useState(0);
  useEffect(() => {
    const request = new AbortController();
    void fetch('/world/journal', { signal: AbortSignal.any([request.signal, AbortSignal.timeout(8000)]) })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data = (await r.json()) as Journal;
        if (request.signal.aborted) return;
        read(data);
        warn('');
      })
      .catch(() => {
        if (!request.signal.aborted) warn(t(unread));
      });
    return () => request.abort();
  }, [hero.version, reload]);
  async function earlier(before: number) {
    if (busy) return;
    wait(true);
    warn('');
    try {
      const r = await fetch('/world/journal?before=' + before, { signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw Error();
      const data = (await r.json()) as Journal;
      read((j) => {
        if (!j) return j;
        // The first page may have moved on while this one was on its way.
        const rows = extend(j.rows, before, data.rows);
        return rows === j.rows ? j : { ...j, rows, more: !!data.more };
      });
    } catch {
      warn(t('diary.unreadOlder'));
    } finally {
      wait(false);
    }
  }
  const entries = journal?.rows ?? [];
  async function action(value: string, device?: string, set?: string) {
    if (busy) return;
    wait(true);
    warn('');
    try {
      const r = await fetch('/world/session', {
        method: 'POST',
        signal: AbortSignal.timeout(12000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: value, device, set }),
      });
      const data = await r.json();
      // Kept, or replaced from another device. Either way nobody needs to see them again.
      if (value === 'saved' && (r.ok || r.status === 409)) showCodes();
      if (!r.ok) {
        warn(answered(t, data.error, data.said) || t('diary.unsaved'));
        return;
      }
      if (data.url) {
        location.assign(data.url);
        return;
      }
      if (data.codes) return showCodes(data);
      if (value === 'saved' || value === 'void') return refresh((i) => i + 1);
      if (value === 'logout' || data.out || data.leaving) {
        location.replace(location.pathname + '?world');
        return;
      }
      read((j) => j && { ...j, expires: data.expires });
      show(data.code ?? '');
      copiedToClipboard(false);
      refresh((i) => i + 1);
    } catch {
      warn(value === 'saved' ? t('account.unsaved') : t('diary.lost'));
    } finally {
      ask('');
      wait(false);
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      copiedToClipboard(true);
    } catch {
      warn(t('diary.copyByHand'));
    }
  }
  const held = journal?.account,
    place = journal?.provider ?? '';
  const keepsake = held && (
    <>
      <h3 className="display" ref={codes && list}>
        {t('account.listTitle')}
      </h3>
      {codes ? (
        <>
          <p className="settings__label">{t('account.listOnce')}</p>
          <AccountCodes codes={codes.codes} />
          <Button primary disabled={busy} onClick={() => void action('saved', undefined, codes.set)}>
            {t('account.kept')}
          </Button>
          <p>{t('account.listWhy', { provider: place })}</p>
        </>
      ) : (
        <>
          <p>
            {held.codes
              ? t('account.left', { n: held.codes, day: new Date(held.made ?? 0) })
              : held.due
                ? t('account.due')
                : t('account.none')}{' '}
            {t('account.why', { provider: place })}
          </p>
          {held.waiting && (
            <>
              <p>{t('account.waiting', { made: moment(t, held.waiting) })}</p>
              <Button disabled={busy} onClick={() => void action('void')}>
                {t('account.void')}
              </Button>
            </>
          )}
          {held.until ? (
            <p>{settling(t, place, held)}</p>
          ) : confirm === 'codes' ? (
            <Confirm label={t('account.again')} busy={busy} onConfirm={() => void action('codes')} onCancel={() => ask('')}>
              <p>
                {held.codes ? t('account.renewWarning', { n: held.codes }) + ' ' : ''}
                {t('account.leave')}
              </p>
            </Confirm>
          ) : (
            journal?.provider && (
              <Button disabled={busy} onClick={() => ask('codes')}>
                {held.codes ? t('account.renew') : t('account.make')}
              </Button>
            )
          )}
        </>
      )}
    </>
  );
  const farewell = (
    <>
      <h3 className="display">{t('diary.erase')}</h3>
      {held?.until ? (
        <p>{t('account.eraseLater', { until: moment(t, held.until) })}</p>
      ) : confirm === 'erase' ? (
        <Confirm
          label={journal?.devices ? t('diary.signInToErase') : t('entry.erase', { name: hero.name })}
          cancel={t('entry.stay')}
          busy={busy}
          onConfirm={() => void action('erase')}
          onCancel={() => ask('')}
        >
          <p>
            {t('diary.eraseLoses', { worth: worth(hero.xp), name: hero.name })}
            {(enabled(hero, 'guild') || enabled(hero, 'market')) && ' ' + t('diary.booksKeep')}
          </p>
          <p>
            {t('diary.eraseNow')} {t('entry.eraseRule', { n: eraseDays })}
          </p>
        </Confirm>
      ) : (
        <Button disabled={busy} onClick={() => ask('erase')}>
          {t('diary.erase')}
        </Button>
      )}
    </>
  );
  return (
    <>
      <p className="settings__label world-row">
        <span>
          {hero.name} · {v(rankSaid(hero))}
        </span>
        <span>{worth(hero.xp)}</span>
        <span>{t('diary.ash', { ash: hero.ash })}</span>
        <span>{t('loadout.sigils', { n: hero.seals })}</span>
      </p>
      <Choice
        label={t('hub.character')}
        className="choice--words"
        options={Object.entries(tabs).map(([value, name]) => ({ value, name: t(name), content: t(name) }))}
        value={tab as string}
        onChange={(id) => {
          switchTab(id as Tab);
          ask('');
        }}
      />
      {tab === 'history' && paths}
      {error && (
        <p className="world-alert" role="alert">
          {error}
        </p>
      )}
      {error === t(unread) && (
        <Button
          onClick={() => {
            warn('');
            refresh((i) => i + 1);
          }}
        >
          {t('lobby.retry')}
        </Button>
      )}
      {!journal && !error && <p role="status">{t('diary.opening')}</p>}
      {journal &&
        (tab === 'history' ? (
          <>
            <h3 className="display">{t('diary.visit')}</h3>
            {first && (
              <p>
                {t('diary.earned', {
                  minutes: Math.floor((Date.now() - first.at) / 60000),
                  worth: worth(signed(hero.xp - first.hero.xp)),
                  ash: signed(hero.ash - first.hero.ash),
                })}
              </p>
            )}
            {rank && start && start !== rank.title && (
              <p className="settings__label">
                {v(rankSaid(first.hero))} <Mark of="next" says={t('diary.upTo')} /> {v(rankSaid(hero))}
              </p>
            )}
            {progress && <p>{v(progress.label)}</p>}
            {done.length > 0 && (
              <p>
                {t('diary.done')} · {v(done.slice(-named).flatMap(listed))}
                {done.length > named && ' · ' + t('diary.doneMore', { n: done.length - named })}
              </p>
            )}
            {rank?.waiting && (
              <p>
                {t('diary.atDoor', { door: v(thing(rank.door.id)) })}
                {rank.held > 0 && ' ' + t('diary.held', { xp: rank.held })}
              </p>
            )}
            {!rank?.waiting && <p>{v(progressHint(hero))}</p>}
            {canGreet(hero.xp) && <p>{t('diary.bow')}</p>}
            {hero.quests.includes('warden-clean') && <p>{t('diary.warden')}</p>}
            {preview && hero.quests.includes('warden-clean-v2') && (
              <p>{t('diary.wardenTwice')}</p>
            )}
            <p>
              {t('diary.toAsh', {
                n: monstersPerCredit - (hero.fragments ?? 0),
                more: (12 - hero.remainder) * monstersPerCredit - (hero.fragments ?? 0),
              })}
            </p>
            <h3 className="display">{t('diary.saved')}</h3>
            {journal.rows.length === 0 ? (
              <p>{t('diary.empty')}</p>
            ) : (
              <ol className="world-journal">
                {entries.map((entry) => (
                  <li key={entry.revision}>
                    <time dateTime={entry.at}>{moments(entry.at)}</time>
                    <span>{v(kept(entry.message, entry.said))}</span>
                    <span>
                      {worth(entry.xp)} · {t('diary.ash', { ash: entry.ash })}
                    </span>
                  </li>
                ))}
              </ol>
            )}
            {journal.more && entries.length > 0 && (
              <Button onClick={() => void earlier(entries[entries.length - 1].revision)}>
                {busy ? t('diary.loading') : t('diary.older')}
              </Button>
            )}
          </>
        ) : journal.devices ? (
          <>
            <h3 className="display">
              {hero.name} · {journal.provider ?? t('diary.linked')}
            </h3>
            <p>{t('diary.linkedRule')}</p>
            {journal.devices.map((d) => (
              <div key={d.id} className="world-recipe">
                <p>
                  {device(d.label)} · {moments(d.seen)}
                  {d.current && ' · ' + t('diary.thisOne')}
                </p>
                {confirm === d.id ? (
                  <Confirm
                    label={t('diary.confirmOut')}
                    cancel={t('diary.stayIn')}
                    busy={busy}
                    onConfirm={() => void action('revoke', d.id)}
                    onCancel={() => ask('')}
                  >
                    <p>
                      {d.current
                        ? t('diary.outHere')
                        : t('diary.outThere', { device: device(d.label), seen: moments(d.seen) })}
                    </p>
                  </Confirm>
                ) : (
                  <Button disabled={busy} onClick={() => ask(d.id)}>
                    {d.current ? t('account.logout') : t('diary.outDevice')}
                  </Button>
                )}
              </div>
            ))}
            {keepsake}
            {farewell}
          </>
        ) : (
          <>
            <h3 className="display">{t('diary.keep')}</h3>
            {journal.provider && (
              <div className="world-recipe">
                <p>
                  {hero.name} · {rank && v(rankSaid(hero))} · {t('plan.cultivated', { xp: hero.xp })} · {journal.provider}
                </p>
                {confirm === 'link' ? (
                  <Confirm
                    label={t('diary.signInToLink')}
                    busy={busy}
                    onConfirm={() => void action('link')}
                    onCancel={() => ask('')}
                  >
                    <p>{t('diary.linkRule')}</p>
                  </Confirm>
                ) : (
                  <Button onClick={() => ask('link')}>{t('diary.link')}</Button>
                )}
              </div>
            )}
            <p>
              {t('diary.codeRule')}
            </p>
            <p>
              {journal.provider
                ? t('diary.remembersLinked')
                : t('diary.remembers')}
            </p>
            {journal.expires && (
              <p>
                {t('diary.codeUntil', { day: day(journal.expires) })}
              </p>
            )}
            {code && (
              <>
                <p className="settings__label">{t('diary.codeOnce')}</p>
                <input
                  className="world-code"
                  spellCheck={false}
                  readOnly
                  value={code}
                  aria-label={t('entry.code')}
                  onFocus={(e) => e.currentTarget.select()}
                />
                <Button onClick={() => void copy()}>{t(copied ? 'account.copied' : 'account.copy')}</Button>
              </>
            )}
            {confirm === 'link' || confirm === 'erase' ? null : confirm ? (
              <Confirm
                label={confirm === 'issue' ? t('diary.replace') : confirm === 'cancel' ? t('diary.confirmCancel') : t('diary.savedOut')}
                busy={busy}
                onConfirm={() => void action(confirm)}
                onCancel={() => ask('')}
              >
                <p>
                  {confirm === 'issue'
                    ? t('diary.replaceRule')
                    : confirm === 'cancel'
                      ? t('diary.cancelRule')
                      : t('diary.outRule')}
                </p>
              </Confirm>
            ) : (
              <div className="world-row">
                {journal.expires ? (
                  <>
                    <Button onClick={() => ask('issue')}>{t('diary.renew')}</Button>
                    <Button onClick={() => ask('cancel')}>{t('diary.cancel')}</Button>
                    <Button onClick={() => ask('logout')}>{t('account.logout')}</Button>
                  </>
                ) : (
                  <Button primary disabled={busy} onClick={() => void action('issue')}>
                    {busy ? t('hub.sending') : t('diary.make')}
                  </Button>
                )}
              </div>
            )}
            {!journal.expires && <p>{t('diary.codeLasts')}</p>}
            {farewell}
          </>
        ))}
    </>
  );
}
