import { extend } from '../world/pages';
import { profile, xpText } from '../world/progression';
import { useEffect, useState, type ReactNode } from 'react';
import { canGreet, level, monstersPerCredit, type Hero } from '../world/build';
import { progressHint } from '../world/route';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';

type Entry = { revision: number; at: string; message: string; xp: number; ash: number };
type Journal = {
  expires: string | null;
  rows: Entry[];
  more?: boolean;
  provider?: string;
  devices?: { id: string; label: string; seen: string; current: boolean }[];
};
const clock = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
const tabs = [
  { value: 'history', name: 'Nhật ký', content: 'Nhật ký' },
  { value: 'account', name: 'Khôi phục', content: 'Khôi phục' },
];

export function WorldJournal({
  hero,
  first,
  paths,
}: {
  paths?: ReactNode;
  hero: Hero;
  first: { xp: number; ash: number; at: number; realm?: string } | null;
}) {
  const rank = profile(hero);
  const [tab, switchTab] = useState('history');
  const [journal, read] = useState<Journal>();
  const [error, warn] = useState('');
  const [busy, wait] = useState(false);
  const [confirm, ask] = useState('');
  const [code, show] = useState('');
  const [copied, copiedToClipboard] = useState(false);
  const [reload, refresh] = useState(0);
  useEffect(() => {
    const request = new AbortController();
    void fetch('/world/journal', { signal: AbortSignal.any([request.signal, AbortSignal.timeout(8000)]) })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data = (await r.json()) as Journal;
        if (!request.signal.aborted) read(data);
      })
      .catch(() => {
        if (!request.signal.aborted) warn('Chưa tải được nhật ký. Hãy mở lại sau.');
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
  async function action(value: string, device?: string) {
    if (busy) return;
    wait(true);
    warn('');
    try {
      const r = await fetch('/world/session', {
        method: 'POST',
        signal: AbortSignal.timeout(12000),
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: value, device }),
      });
      const data = await r.json();
      if (!r.ok) {
        warn(data.error || 'Không lưu được thay đổi.');
        return;
      }
      if (data.url) {
        location.assign(data.url);
        return;
      }
      if (value === 'logout' || data.out) {
        location.replace(location.pathname + '?world');
        return;
      }
      read((j) => j && { ...j, expires: data.expires });
      show(data.code ?? '');
      copiedToClipboard(false);
      refresh((i) => i + 1);
    } catch {
      warn('Mất kết nối. Mở lại mục này để kiểm tra trạng thái mã.');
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
  return (
    <>
      <p className="settings__label world-row">
        <span>
          {hero.name} · {rank?.title ?? 'Cấp ' + level(hero.xp)}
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
      {error && <p role="alert">{error}</p>}
      {!journal && !error && <p role="status">Đang mở nhật ký…</p>}
      {journal &&
        (tab === 'history' ? (
          <>
            <h3 className="display">Chuyến này</h3>
            {first && (
              <p>
                {Math.floor((Date.now() - first.at) / 60000)} phút · +{hero.xp - first.xp} {rank ? 'tu vi' : 'XP'} ·{' '}
                {hero.ash >= first.ash ? '+' : ''}
                {hero.ash - first.ash} tro sau khi rèn
              </p>
            )}
            {rank && first?.realm && first.realm !== rank.title && (
              <p className="settings__label">
                {first.realm} → {rank.title}
              </p>
            )}
            {rank?.waiting && (
              <p>
                Đã đủ tu vi · Mở Võ cảnh để qua ải {rank.door.name}.
                {rank.held > 0 && ' Đã giữ ' + xpText(rank.held) + ' tu vi cho cảnh sau.'}
              </p>
            )}
            {!rank?.waiting && <p>{progressHint(hero)}</p>}
            {canGreet(hero.xp) && <p>Đã mở Thi lễ trong bảng Đồng hành.</p>}
            {hero.quests.includes('warden-clean') && <p>Thành tích · Hạ Thạch Vệ không trúng đòn.</p>}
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
                    <span>{entry.message}</span>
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
                {busy ? (
                  <p>Đang lưu…</p>
                ) : confirm === d.id ? (
                  <div className="world-row">
                    <Button onClick={() => void action('revoke', d.id)}>Xác nhận đăng xuất</Button>
                    <Button onClick={() => ask('')}>Giữ phiên</Button>
                  </div>
                ) : (
                  <Button onClick={() => ask(d.id)}>{d.current ? 'Đăng xuất' : 'Đăng xuất thiết bị'}</Button>
                )}
              </div>
            ))}
          </>
        ) : (
          <>
            <h3 className="display">Giữ lại kiếm sĩ</h3>
            {journal.provider && (
              <div className="world-recipe">
                <p>
                  {hero.name} · {rank?.title} · {hero.xp} tu vi · {journal.provider}
                </p>
                {confirm === 'link' ? (
                  <>
                    <p>Giữ nguyên kiếm sĩ và kho. Khi liên kết xong, mã khôi phục khách sẽ hết hiệu lực.</p>
                    <div className="world-row">
                      <Button onClick={() => void action('link')}>Đăng nhập để liên kết</Button>
                      <Button onClick={() => ask('')}>Quay lại</Button>
                    </div>
                  </>
                ) : (
                  <Button onClick={() => ask('link')}>Liên kết tài khoản</Button>
                )}
              </div>
            )}
            <p>
              Lưu mã ở nơi riêng tư để chơi trên thiết bị khác hoặc lấy lại kiếm sĩ khi mất cookie. Ai có mã đều có thể tiếp
              quản nhân vật.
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
            {busy ? (
              <p role="status">Đang lưu…</p>
            ) : confirm === 'link' ? null : confirm ? (
              <>
                <p>
                  {confirm === 'issue'
                    ? 'Tạo mã mới sẽ làm mã cũ hết hiệu lực.'
                    : confirm === 'cancel'
                      ? 'Sau khi hủy, bạn chỉ còn phiên hiện tại để vào lại.'
                      : 'Bạn sẽ cần mã khôi phục để vào lại kiếm sĩ này.'}
                </p>
                <div className="world-row">
                  <Button primary onClick={() => void action(confirm)}>
                    {confirm === 'issue' ? 'Thay mã' : confirm === 'cancel' ? 'Xác nhận hủy' : 'Đã lưu mã, đăng xuất'}
                  </Button>
                  <Button onClick={() => ask('')}>Quay lại</Button>
                </div>
              </>
            ) : (
              <div className="world-row">
                {journal.expires ? (
                  <>
                    <Button onClick={() => ask('issue')}>Tạo mã mới</Button>
                    <Button onClick={() => ask('cancel')}>Hủy mã</Button>
                    <Button onClick={() => ask('logout')}>Đăng xuất</Button>
                  </>
                ) : (
                  <Button primary onClick={() => void action('issue')}>
                    Tạo mã khôi phục
                  </Button>
                )}
              </div>
            )}
            {!journal.expires && <p>Mã có hiệu lực 90 ngày. Hãy tạo mã trước khi xóa dữ liệu trình duyệt.</p>}
          </>
        ))}
    </>
  );
}
