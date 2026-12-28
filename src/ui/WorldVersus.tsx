import { voiceOf } from '../world/voice';
import { useState } from 'react';
import { families, familyName, type Family } from '../world/build';
import { ringCenter, ringRadius } from '../world/versus';
import { distance } from '../world/shore';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { serverNow } from '../net/world';
import { useMediaQuery } from './hooks';
import { Pager, useDirectory, useHall } from './WorldCommunity';
import type { AdventureProps } from './WorldAdventure';

export function WorldVersus({ hero: h, self, frame: f, send, track, hall: v }: AdventureProps) {
  const d = f.duel,
    q = f.challenge,
    book = h.journey!.record!,
    chat = useHall(send, !d),
    directory = useDirectory(chat, v?.look.find);
  const [tab, set] = useState('Tỉ thí'),
    [family, choose] = useState<Family>('slash'),
    [delay, select] = useState('5'),
    [review, show] = useState('');
  // Kept with the result only, to see later whether one way of playing has it harder.
  const device = useMediaQuery('(pointer: coarse)') ? ':touch' : ':desk';
  const now = serverNow(),
    say = voiceOf(h);
  const at = f.area === 'lake' && distance(self, ringCenter) <= ringRadius;
  const g = v?.guild,
    w = v?.war,
    staff = (h.journey!.friends?.guild?.rank ?? 0) >= 2;
  const war = (arg: string) => chat('war:' + arg);
  const late = q?.waiting?.filter((name) => name !== h.name) ?? [];
  const absent = [
    late.length ? 'Chờ ' + late.join(', ') + ' xác nhận' : '',
    q?.away ? q.away + ' người chưa tới Bến Đèn' : '',
  ].filter(Boolean);
  const blade = (
    <Choice<Family>
      label={say('Họ kiếm')}
      className="choice--words"
      options={families.map((value) => ({ value, name: say(familyName[value]), content: say(familyName[value]) }))}
      value={family}
      onChange={choose}
    />
  );
  const tabs = ['Tỉ thí', 'Chiến bang', 'Kết quả'];
  if (d)
    return (
      <>
        <p>
          {d.war ? 'Giữ đèn' : 'Tỉ thí'} · {d.left} giây · {d.score.join(' – ')}
        </p>
        <p>
          {d.war
            ? 'Một người bỏ cuộc là cả đội thua. Người bỏ cuộc không được nhận huy hiệu.'
            : 'Rút khỏi bãi khi đang đấu sẽ không được nhận huy hiệu.'}{' '}
          Không rơi vật phẩm hoặc tu vi.
        </p>
        <Button
          onClick={() => {
            send('vs:leave');
            track(f.area === 'lake' ? 'contest' : 'dock');
          }}
        >
          {d.count ? 'Hủy giao đấu' : 'Bỏ cuộc'}
        </Button>
      </>
    );
  return (
    <>
      <Choice
        label="Tranh đèn"
        className="choice--words"
        options={tabs.map((name) => ({ value: name, name, content: name }))}
        value={tab}
        onChange={set}
      />
      <p className="settings__label">
        {book.count} trận · {book.medals} huy hiệu
      </p>
      {tab === 'Tỉ thí' && (
        <>
          <p>
            Bờ tây Băng Hồ · Chỉ hai người nhận lời mới bị đánh. Đếm 5 giây trước khi vào trận. Ra ngoài vòng là bỏ cuộc.
          </p>
          <p>
            Cùng 300 sinh lực. {say('Chém khi đòn sắp tới để đỡ. Họ kiếm quyết định phi kiếm.')} Trang bị, võ cảnh và sở
            trường không cộng lực.
          </p>
          {!h.linked ? (
            <p>Liên kết tài khoản trong Nhật ký để đăng ký.</p>
          ) : !at ? (
            <Button onClick={() => track(f.area === 'lake' ? 'contest' : 'ferry')}>Chỉ đường tới bãi</Button>
          ) : book.protection > now ? (
            <p>Có thể đăng ký sau {Math.ceil((book.protection - now) / 1000)} giây</p>
          ) : (
            <>
              {blade}
              {q?.from && (
                <>
                  <p>{q.from.name} mời giao đấu</p>
                  <Button primary onClick={() => send('vs:accept:' + family + ':' + q.from!.id + device)}>
                    Nhận lời tỉ thí
                  </Button>
                </>
              )}
              {q?.out && <p>Chờ {q.out} xác nhận</p>}
              {q?.flag || q?.out || q?.from ? (
                <Button onClick={() => send('vs:leave')}>{q.flag ? 'Tắt cờ' : 'Hủy lời mời'}</Button>
              ) : (
                <>
                  <Button onClick={() => send('vs:open:' + family + device)}>Bật cờ · Tìm đối thủ</Button>
                  {q?.peers.map((p) => (
                    <Button key={p.id} onClick={() => send('vs:invite:' + family + ':' + p.id + device)}>
                      Thách đấu {p.name}
                    </Button>
                  ))}
                </>
              )}
            </>
          )}
        </>
      )}
      {tab === 'Chiến bang' && (
        <>
          <p>
            Hai người mỗi bang · Ở bang đủ 72 giờ. Mỗi 10 giây ghi 1 điểm cho mỗi đèn giữ riêng. Sau 10 phút nếu hòa, tranh
            đèn giữa thêm 1 phút.
          </p>
          {!g ? (
            <p>Hãy gia nhập bang tại Nhà đèn rồi về Bến Đèn.</p>
          ) : (
            <>
              <p className="settings__label">
                {g.name} · {g.flags} cờ
              </p>
              {w ? (
                <>
                  <p>
                    {w.names.join(' – ')} · {new Date(w.at).toLocaleString('vi-VN')}
                  </p>
                  <p>
                    Đã đăng ký {w.squads[0].length}/2 và {w.squads[1].length}/2 · Sẵn sàng {q?.ready ?? 0}/4
                  </p>
                  {w.at > now ? (
                    <>
                      {staff && w.guilds[1] === g.id && !w.confirmed && (
                        <Button onClick={() => war('accept:' + w.id)}>Nhận lịch đấu</Button>
                      )}
                      {w.confirmed &&
                        (w.squads.flat().includes(self.id) ? (
                          <Button onClick={() => war('withdraw:' + w.id)}>Rút đăng ký</Button>
                        ) : (
                          <Button onClick={() => war('sign:' + w.id)}>Đăng ký thi đấu</Button>
                        ))}
                      {staff && <Button onClick={() => war('cancel:' + w.id)}>Hủy lịch đấu</Button>}
                    </>
                  ) : now > w.at + 90000 ? (
                    <p>
                      Đã hết giờ tập hợp. Nếu trận chưa mở vì thiếu người, lịch tự hủy sau{' '}
                      {Math.max(1, Math.ceil((w.at + 14 * 60000 - now) / 60000))} phút.
                    </p>
                  ) : (
                    <>
                      {blade}
                      <p>Tập hợp trong vòng 90 giây sau giờ hẹn.</p>
                      {!!absent.length && <p>{absent.join(' · ')}</p>}
                      {q?.flag ? (
                        <Button onClick={() => send('vs:leave')}>Rút xác nhận</Button>
                      ) : (
                        <Button onClick={() => send('vs:war:' + family + device)}>Sẵn sàng giữ đèn</Button>
                      )}
                    </>
                  )}
                </>
              ) : staff ? (
                <>
                  <p>Hẹn sau</p>
                  <Choice
                    label="Giờ hẹn"
                    className="choice--words"
                    options={['5', '15', '60'].map((value) => ({ value, name: value + ' phút', content: value + ' phút' }))}
                    value={delay}
                    onChange={select}
                  />
                  {directory.field}
                  {v.directory
                    .filter((a) => a.id !== g.id && !a.closed)
                    .map((a) => (
                      <Button key={a.id} onClick={() => war('invite:' + a.id + ':' + delay)}>
                        Hẹn {a.name}
                      </Button>
                    ))}
                  <Pager at={v.guildPage} go={directory.turn} />
                </>
              ) : (
                <p>Chờ phó bang đăng lịch.</p>
              )}
            </>
          )}
          <Button onClick={() => chat('read')}>Cập nhật lịch</Button>
        </>
      )}
      {tab === 'Kết quả' && (
        <>
          {!book.last.length && <p>Chưa có trận nào.</p>}
          {book.last.map((m) => (
            <div key={m.id}>
              <p>
                {m.summary} · {m.opponent.name} 〈{m.id.slice(0, 8)}〉
              </p>
              <div className="world-row">
                <Button onClick={() => chat('safe:block:' + m.opponent.id)}>Chặn</Button>
                {review === m.id ? (
                  <Button
                    onClick={() => {
                      chat('safe:report:' + m.opponent.id + ':1:' + m.id.slice(0, 8));
                      show('');
                    }}
                  >
                    Xác nhận báo gian lận
                  </Button>
                ) : (
                  <Button onClick={() => show(m.id)}>Báo cáo trận</Button>
                )}
              </div>
            </div>
          ))}
        </>
      )}
    </>
  );
}
