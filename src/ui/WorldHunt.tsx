import { voiceOf } from '../world/voice';
import { useState } from 'react';
import { serverNow } from '../net/world';
import { budget, canHunt, nodeFor, type Gather } from '../world/expedition';
import { xpText } from '../world/progression';
import { marks } from '../world/shore';
import { stock } from '../world/workshop';
import type { AdventureProps } from './WorldAdventure';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';

const campName = (i: number) => marks('shore')['camp' + i].label;
export function WorldHunt({ hero: h, frame, track, send, open, busy }: AdventureProps) {
  const log = h.journey!.hunt!,
    now = serverNow(),
    v = voiceOf(h),
    b = budget(log, now);
  const [route, choose] = useState(() => log.known.slice(0, 1));
  const [options, set] = useState(['20', '40', '12', '1', '0', 'none', '0']);
  const material = options[5] as Gather | 'none';
  const error =
    frame.area !== 'shore' ? 'Về Bến Đèn để tự săn' : frame.combat ? 'Rời giao tranh để bắt đầu' : canHunt(h, now);
  const eligible = material === 'none' || (route.some((i) => nodeFor(material, i)) && b.materials > 0);
  const summary = [
    options[0] + ' phút',
    'về khi còn ' + options[1] + '%',
    options[2] + ' m',
    v(options[3] === '1' ? 'cả phi kiếm' : 'chỉ chém'),
    options[4] === '1' ? 'hồi xong đi tiếp' : 'hồi xong thì dừng',
    material !== 'none' && 'nhặt ' + stock[material].toLowerCase() + (options[6] === '0' ? '' : ' đến ' + options[6]),
  ].filter(Boolean);
  const row = (label: string, i: number, pairs: string[][]) => (
    <>
      <p className="settings__label">{label}</p>
      <Choice
        label={label}
        className="choice--words"
        options={pairs.map(([value, name]) => ({ value, name, content: name }))}
        value={options[i]}
        onChange={(v) => {
          const a = options.slice();
          a[i] = v;
          if (i === 5) a[6] = '0';
          set(a);
        }}
      />
    </>
  );
  const counts = (ns: number[], suffix: string) => ns.map((n) => [String(n), n + suffix]);
  return (
    <>
      <p className="settings__label">
        Hạn mức 24 giờ · Còn {xpText(b.day)} tu vi · {b.materials} vật liệu
      </p>
      {error ? (
        <>
          <p className="world-unmet">{error}</p>
          {(frame.area !== 'shore' || !log.known.length) && <Button onClick={() => open('map')}>Mở bản đồ</Button>}
          {h.linked && !h.journey?.story.choices.length && <Button onClick={() => open('story')}>Theo đuổi chương I</Button>}
        </>
      ) : (
        <>
          <p>Ghé tối đa ba bãi theo thứ tự chọn. Hạ quái bằng tay để nhớ thêm bãi.</p>
          <div className="world-row">
            {log.known.map((i) => (
              <button
                className="choice__option"
                key={i}
                aria-pressed={route.includes(i)}
                disabled={route.length === 3 && !route.includes(i)}
                onClick={() => choose(route.includes(i) ? route.filter((n) => n !== i) : [...route, i])}
              >
                {route.includes(i) ? route.indexOf(i) + 1 + ' · ' : ''}
                {campName(i)}
              </button>
            ))}
          </div>
          <details className="world-options">
            <summary>Cách săn · {summary.join(' · ')}</summary>
            {row('Thời gian', 0, counts([10, 20, 40], ' phút'))}
            {row('Về bến khi sinh lực còn', 1, counts([25, 40, 60], '%'))}
            {row('Bán kính quanh bãi', 2, counts([8, 12, 16], ' m'))}
            {row('Chiêu thức', 3, [
              ['0', v('Chỉ chém')],
              ['1', v('Cả phi kiếm')],
            ])}
            {row('Sau khi hồi phục', 4, [
              ['0', 'Dừng'],
              ['1', 'Đi tiếp'],
            ])}
            {h.journey?.features.includes('jobs') &&
              row('Nhặt gần bãi', 5, [
                ['none', 'Bỏ qua'],
                ['reed', 'Đốt trúc'],
                ['ore', 'Quặng'],
              ])}
            {material !== 'none' && row('Dừng khi nhặt đủ', 6, [['0', 'Hết giờ'], ...counts([1, 2, 4, 8], '')])}
          </details>
          <p>
            5 quái đủ công cho 3 tu vi. Tối đa 9 mỗi phút, 360 trong 24 giờ. Mỗi 5 phút nhặt 1 vật liệu khóa. Không tự phá
            cảnh.
          </p>
          <p>
            Nhường bãi có người săn tay. Tự về bến khi hết giờ, đầy túi hoặc bãi vắng 30 giây. Chạm Dừng, di chuyển, ra
            đòn, mở sổ hoặc rời game để kết thúc. Mạng chập chờn thì đứng chờ, quá 5 giây mới dừng.
          </p>
          {!route.length ? (
            <p className="world-unmet">Chọn một bãi săn.</p>
          ) : !eligible ? (
            <p className="world-unmet">
              {!b.materials
                ? 'Đã đủ vật liệu hôm nay'
                : material === 'ore'
                  ? 'Chọn Bờ chuông 1 hoặc 2.'
                  : 'Chọn Bãi trúc 1.'}
            </p>
          ) : (
            <Button
              primary
              disabled={busy}
              onClick={() => {
                track('camp' + route[0]);
                send('trip:' + options.join(':') + ':' + route.join(','));
              }}
            >
              Bắt đầu tự săn
            </Button>
          )}
        </>
      )}
      {log.reports.length > 0 && <p className="settings__label">Chuyến gần đây</p>}
      {log.reports.map((r) => (
        <p key={r.run}>
          {r.reason ?? 'Gián đoạn'} · {Math.floor(r.seconds / 60)} phút {r.seconds % 60} giây · {xpText(r.kills)}{' '}
          quái · {xpText(r.xp)} tu vi · {xpText(r.ash)} tro
          {r.gather ? ' · ' + r.amount + ' ' + stock[r.gather].toLowerCase() + ' khóa' : ''}
        </p>
      ))}
    </>
  );
}
