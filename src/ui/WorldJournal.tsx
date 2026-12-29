import { voiceOf } from '../world/voice';
import { extend } from '../world/pages';
import { visitHunt } from './visit';
import { profile, xpText } from '../world/progression';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { canGreet, level, monstersPerCredit, type Hero } from '../world/build';
import { finished } from '../world/deeds';
import { eraseDays } from '../world/rules';
import type { Frame } from '../world/protocol';
import { progressHint } from '../world/route';
import { useT } from '../i18n/useT';
import { AccountCodes } from './AccountCodes';
import { moment, settling } from './accountText';
import { answered, type CodeSet, type Held } from '../net/account';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm, useAsk } from './parts/Confirm';
import { Mark } from './parts/Mark';
import type { Saying } from '../world/say';
import { kept, useWords } from './words';

const unread = 'Chưa tải được nhật ký.';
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
const clock = new Intl.DateTimeFormat('vi-VN', {
  hour: '2-digit',
  minute: '2-digit',
  day: '2-digit',
  month: '2-digit',
});
/** New codes that nobody has said to have kept yet. In a fight this page may have to close at once, and then it shows them
 * again. Until they are kept the old ones work. */
let unkept: CodeSet | undefined;
const signed = (n: number) => (n < 0 ? '' : '+') + xpText(n);
const tabs = [
  { value: 'history', name: 'Nhật ký', content: 'Nhật ký' },
  { value: 'account', name: 'Khôi phục', content: 'Khôi phục' },
];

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
  const t = useT('world');
  const words = useWords(hero),
    v = voiceOf(hero),
    rank = profile(hero),
    start = first && profile(first.hero)?.title;
  const progress = useMemo(() => shortPlan ? visitHunt(first, hero) : undefined, [shortPlan, first, hero]);
  const done = useMemo(() => (first ? finished(first.hero, hero) : []), [first, hero]);
  const [tab, switchTab] = useState('history');
  const [journal, read] = useState<Journal>();
  const [error, warn] = useState('');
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
        if (!request.signal.aborted) warn(unread);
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
      warn('Chưa tải được trang cũ hơn. Hãy thử lại.');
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
        warn(answered(t, data.error, data.said) || 'Không lưu được thay đổi.');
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
      warn(value === 'saved' ? t('account.unsaved') : 'Mất kết nối. Mở lại mục này để kiểm tra trạng thái mã.');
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
      warn('Chạm vào mã, chọn toàn bộ rồi sao chép.');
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
      <h3 className="display">{v('Xóa kiếm sĩ')}</h3>
      {held?.until ? (
        <p>{t('account.eraseLater', { until: moment(t, held.until) })}</p>
      ) : confirm === 'erase' ? (
        <Confirm
          label={journal?.devices ? 'Đăng nhập để xóa' : 'Xóa ' + hero.name}
          cancel={v('Giữ kiếm sĩ')}
          busy={busy}
          onConfirm={() => void action('erase')}
          onCancel={() => ask('')}
        >
          <p>
            Mất {xpText(hero.xp)} {rank ? 'tu vi' : 'XP'}, kho đồ, kỷ vật và nhật ký của {hero.name}. Sổ chợ và sổ bang vẫn
            giữ việc cũ nhưng không còn tên.
          </p>
          <p>Bạn rời bến ngay. Trong {eraseDays} ngày, vào lại là giữ được. Sau đó không lấy lại được nữa.</p>
        </Confirm>
      ) : (
        <Button disabled={busy} onClick={() => ask('erase')}>
          {v('Xóa kiếm sĩ')}
        </Button>
      )}
    </>
  );
  return (
    <>
      <p className="settings__label world-row">
        <span>
          {hero.name} · {v(rank?.title ?? 'Cấp ' + level(hero.xp))}
        </span>
        <span>
          {xpText(hero.xp)} {rank ? 'tu vi' : 'XP'}
        </span>
        <span>{xpText(hero.ash)} tro</span>
        <span>{xpText(hero.seals)} ấn</span>
      </p>
      <Choice
        label="Nhân vật"
        className="choice--words"
        options={tabs}
        value={tab}
        onChange={(t) => {
          switchTab(t);
          ask('');
        }}
      />
      {tab === 'history' && paths}
      {error && (
        <p className="world-alert" role="alert">
          {error}
        </p>
      )}
      {error === unread && (
        <Button
          onClick={() => {
            warn('');
            refresh((i) => i + 1);
          }}
        >
          Thử lại
        </Button>
      )}
      {!journal && !error && <p role="status">Đang mở nhật ký…</p>}
      {journal &&
        (tab === 'history' ? (
          <>
            <h3 className="display">Chuyến này</h3>
            {first && (
              <p>
                {Math.floor((Date.now() - first.at) / 60000)} phút · {signed(hero.xp - first.hero.xp)}{' '}
                {rank ? 'tu vi' : 'XP'} · {signed(hero.ash - first.hero.ash)} tro sau khi rèn
              </p>
            )}
            {rank && start && start !== rank.title && (
              <p className="settings__label">
                {v(start)} <Mark of="next" says="lên" /> {v(rank.title)}
              </p>
            )}
            {progress && <p>{progress.label}</p>}
            {done.length > 0 && (
              <p>
                Đã xong · {done.slice(-named).join(' · ')}
                {done.length > named && ' · và ' + (done.length - named) + ' việc khác'}
              </p>
            )}
            {rank?.waiting && (
              <p>
                Đã đủ tu vi · Mở Võ cảnh để qua ải {v(rank.door.name)}.
                {rank.held > 0 && ' Đã giữ ' + xpText(rank.held) + ' tu vi cho cảnh sau.'}
              </p>
            )}
            {!rank?.waiting && <p>{v(progressHint(hero))}</p>}
            {canGreet(hero.xp) && <p>Đã mở Thi lễ trong bảng Đồng hành.</p>}
            {hero.quests.includes('warden-clean') && <p>Thành tích · Hạ Thạch Vệ không trúng đòn.</p>}
            {preview && hero.quests.includes('warden-clean-v2') && (
              <p>Thành tích · Hạ Thạch Vệ hai pha không trúng đòn.</p>
            )}
            <p>
              Hạ thêm {monstersPerCredit - (hero.fragments ?? 0)} quái để nhận tro. Còn{' '}
              {(12 - hero.remainder) * monstersPerCredit - (hero.fragments ?? 0)} quái đến lượt thử ấn tiếp theo từ bãi săn.
            </p>
            <h3 className="display">Đã lưu ở bến</h3>
            {journal.rows.length === 0 ? (
              <p>Thắp bia đá hoặc hạ quái để ghi dấu chuyến đầu.</p>
            ) : (
              <ol className="world-journal">
                {entries.map((entry) => (
                  <li key={entry.revision}>
                    <time dateTime={entry.at}>{clock.format(new Date(entry.at))}</time>
                    <span>{words(kept(entry.message, entry.said))}</span>
                    <span>
                      {xpText(entry.xp)} {rank ? 'tu vi' : 'XP'} · {xpText(entry.ash)} tro
                    </span>
                  </li>
                ))}
              </ol>
            )}
            {journal.more && entries.length > 0 && (
              <Button onClick={() => void earlier(entries[entries.length - 1].revision)}>
                {busy ? 'Đang mở…' : 'Xem cũ hơn'}
              </Button>
            )}
          </>
        ) : journal.devices ? (
          <>
            <h3 className="display">
              {hero.name} · {journal.provider ?? 'Tài khoản đã liên kết'}
            </h3>
            <p>Dùng tài khoản đã liên kết để vào lại. Mã khách cũ đã hết hiệu lực.</p>
            {journal.devices.map((d) => (
              <div key={d.id} className="world-recipe">
                <p>
                  {d.label} · {clock.format(new Date(d.seen))}
                  {d.current ? ' · Đang dùng' : ''}
                </p>
                {confirm === d.id ? (
                  <Confirm
                    label="Xác nhận đăng xuất"
                    cancel="Giữ phiên"
                    busy={busy}
                    onConfirm={() => void action('revoke', d.id)}
                    onCancel={() => ask('')}
                  >
                    <p>
                      {d.current
                        ? 'Lần sau đăng nhập lại bằng tài khoản này.'
                        : d.label + ', ' + clock.format(new Date(d.seen)) + ', sẽ thoát ngay.'}
                    </p>
                  </Confirm>
                ) : (
                  <Button disabled={busy} onClick={() => ask(d.id)}>
                    {d.current ? 'Đăng xuất' : 'Đăng xuất thiết bị'}
                  </Button>
                )}
              </div>
            ))}
            {keepsake}
            {farewell}
          </>
        ) : (
          <>
            <h3 className="display">{v('Giữ lại kiếm sĩ')}</h3>
            {journal.provider && (
              <div className="world-recipe">
                <p>
                  {hero.name} · {v(rank?.title ?? '')} · {xpText(hero.xp)} tu vi · {journal.provider}
                </p>
                {confirm === 'link' ? (
                  <Confirm
                    label="Đăng nhập để liên kết"
                    busy={busy}
                    onConfirm={() => void action('link')}
                    onCancel={() => ask('')}
                  >
                    <p>{v('Giữ nguyên kiếm sĩ và kho.')} Khi liên kết xong, mã khôi phục khách sẽ hết hiệu lực.</p>
                  </Confirm>
                ) : (
                  <Button onClick={() => ask('link')}>Liên kết tài khoản</Button>
                )}
              </div>
            )}
            <p>
              Lưu mã ở nơi riêng tư để chơi trên thiết bị khác hoặc {v('lấy lại kiếm sĩ')} khi mất cookie. Ai có mã đều có thể
              tiếp quản nhân vật.
            </p>
            <p>
              Trình duyệt này tự nhớ {v('kiếm sĩ')} khách, kể cả khi bạn nghỉ tới 180 ngày. Nghỉ lâu hơn hoặc đổi trình duyệt
              thì cần mã còn hạn{journal.provider ? ' hoặc tài khoản đã liên kết' : ''}.
            </p>
            {journal.expires && (
              <p>
                Mã dùng một lần, hết hạn ngày {new Date(journal.expires).toLocaleDateString('vi-VN')}. Nhập mã tại màn hình
                vào thế giới sẽ kết thúc phiên cũ.
              </p>
            )}
            {code && (
              <>
                <p className="settings__label">Mã chỉ hiện trong lần mở này</p>
                <input
                  className="world-code"
                  spellCheck={false}
                  readOnly
                  value={code}
                  aria-label="Mã khôi phục"
                  onFocus={(e) => e.currentTarget.select()}
                />
                <Button onClick={() => void copy()}>{copied ? 'Đã sao chép' : 'Sao chép mã'}</Button>
              </>
            )}
            {confirm === 'link' || confirm === 'erase' ? null : confirm ? (
              <Confirm
                label={confirm === 'issue' ? 'Thay mã' : confirm === 'cancel' ? 'Xác nhận hủy' : 'Đã lưu mã, đăng xuất'}
                busy={busy}
                onConfirm={() => void action(confirm)}
                onCancel={() => ask('')}
              >
                <p>
                  {confirm === 'issue'
                    ? 'Tạo mã mới sẽ làm mã cũ hết hiệu lực.'
                    : confirm === 'cancel'
                      ? 'Sau khi hủy, bạn chỉ còn phiên hiện tại để vào lại.'
                      : v('Bạn sẽ cần mã khôi phục để vào lại kiếm sĩ này.')}
                </p>
              </Confirm>
            ) : (
              <div className="world-row">
                {journal.expires ? (
                  <>
                    <Button onClick={() => ask('issue')}>Tạo mã mới</Button>
                    <Button onClick={() => ask('cancel')}>Hủy mã</Button>
                    <Button onClick={() => ask('logout')}>Đăng xuất</Button>
                  </>
                ) : (
                  <Button primary disabled={busy} onClick={() => void action('issue')}>
                    {busy ? 'Đang gửi…' : 'Tạo mã khôi phục'}
                  </Button>
                )}
              </div>
            )}
            {!journal.expires && <p>Mã có hiệu lực 90 ngày. Hãy tạo mã trước khi xóa dữ liệu trình duyệt.</p>}
            {farewell}
          </>
        ))}
    </>
  );
}
