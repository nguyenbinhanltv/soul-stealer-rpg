import { callingOf } from '../world/callings';
import { voiceOf } from '../world/voice';
import { useState } from 'react';
import { familyName } from '../world/build';
import { enabled } from '../world/journey';
import {
  lampFrom,
  lampLimit,
  lampPrice,
  bells,
  memories,
  endings,
  heritage,
  routeQuiz,
  trophies,
  display,
  scene,
  modes,
} from '../world/heritage';
import { xpText } from '../world/progression';
import { ending } from '../world/story';
import { distance, places } from '../world/shore';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm, useAsk } from './parts/Confirm';
import { Mark } from './parts/Mark';
import { pressing } from './pending';
import type { AdventureProps } from './WorldAdventure';

const mark = (yes: boolean, text: string) => (
  <p>
    {yes ? <Mark of="done" /> : '·'} {yes && 'Đã xong · '}
    {text}
  </p>
);
export function WorldHeritage({ hero: h, self, frame: f, send, track, open, busy, sending }: AdventureProps) {
  const b = heritage(h),
    home = enabled(h, 'home'),
    j = h.journey!;
  const [tab, set] = useState('Bốn hồi chuông'),
    [pick, select] = useState(String(b?.stone ? 3 : ([0, 1, 2, 3].find((i) => !b?.keeps.includes(i)) ?? 0)));
  const lamps = b?.lamps ?? 0,
    price = lampPrice(lamps);
  const [asked, ask, sent] = useAsk(f, () => lamps, busy);
  if (!b) return null;
  const n = +pick,
    claim = b.keeps.includes(n),
    atDock = f.area === 'shore' && distance(self, places.dock) <= 10,
    atDummy = f.area === 'shore' && distance(self, places.dummy) <= 3;
  const a = b.bamboo,
    w = b.waters;
  const trackHome = () => track(f.area === 'shore' ? 'dock' : 'ferry');
  const go = <Button onClick={trackHome}>Về Bến Đèn</Button>;
  const own = pressing(send, sending, 'path:memory:');
  const route = w.ice ? 'bridge' : 'ice',
    quiz = routeQuiz[route][w.study];
  const shelf = display(h),
    light = scene(h),
    earned = trophies(h);
  const volume = Object.keys(b.volumes).sort().reverse();
  return (
    <>
      <Choice
        label="Hồi tưởng"
        className="choice--words"
        options={['Bốn hồi chuông', home ? 'Bến nhà' : 'Kỷ vật', 'Kỷ lục'].map((name) => ({
          name,
          content: name,
          value: name,
        }))}
        value={tab}
        onChange={set}
      />
      {tab === 'Bốn hồi chuông' && (
        <>
          <p>Giữ mãi {b.keeps.filter((k) => k < 4).length}/4 kỷ vật · Làm theo thứ tự tùy thích, không có hạn chót.</p>
          <Choice
            label="Từng hồi"
            className="choice--words"
            options={bells.map((name, i) => ({ name, value: String(i), content: name }))}
            value={pick}
            onChange={select}
          />
          <h3 className="display">
            {memories[n][0]}
            {claim ? ' · Đã nhận' : ''}
          </h3>
          {claim && <p>{voiceOf(h)(memories[n][1])}</p>}
          {!n && (
            <>
              {mark(a.cut, voiceOf(h)('Chặt tre trúng quái.'))}
              {mark(a.lure, 'Dụ cú nện hạ tre trúng quái, né đường đổ.')}
              {mark(a.guard, 'Đỡ chuẩn một cảnh báo ngoài bến.')}
              {mark(a.again !== undefined, 'Hạ quái ở cùng một bãi trúc với hai bộ khác nhau. Bộ 2 mở từ 1.200 tu vi.')}
              {a.again === undefined &&
                Object.entries(a.first).map(([camp, set]) => (
                  <p key={camp}>
                    Bãi trúc {+camp + 1} · Đã dùng bộ {set + 1}
                  </p>
                ))}
              {!claim && <Button onClick={() => track(f.area === 'shore' ? 'camp5' : 'ferry')}>Tìm bãi trúc 6</Button>}
            </>
          )}
          {n === 1 && (
            <>
              {mark(w.ice, 'Qua khe băng, tới Miếu cổ.')}
              {mark(w.bridge, 'Qua cầu đá, tới Miếu cổ.')}
              {w.bridge !== w.ice && quiz ? (
                <>
                  <p>Có thể tập đường còn lại ở hình nhân, không cần chờ mùa.</p>
                  {atDummy ? (
                    <>
                      <p className="settings__label">{quiz[0]}</p>
                      <div className="world-row">
                        {[0, 1].map((i) => (
                          <Button key={i} {...own('route:' + route + ':' + w.study + ':' + i)}>
                            {quiz[i + 1]}
                          </Button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <Button onClick={() => track(f.area === 'shore' ? 'dummy' : 'ferry')}>Thử đường còn lại</Button>
                  )}
                </>
              ) : null}
              {!claim && <Button onClick={() => track(f.area === 'shore' ? 'ferry' : 'shrine')}>Tới Miếu cổ</Button>}
            </>
          )}
          {n === 2 && (
            <>
              {mark(!!b.kiln, 'Dụ Thợ giữ than nện trúng trụ.')}
              {mark(b.fire, 'Tự mở van ở Bóng lò. Vượt hai ải với cùng bộ, trong một lượt Lò chìm.')}
              <p>Tua đỏ sẽ xuất hiện trên yên thú cưỡi.</p>
            </>
          )}
          {n === 3 && (
            <>
              {mark(!!b.stone || claim, 'Đỡ hoặc lướt qua đòn Chủ chuông và thắng trận.')}
              {mark(claim, 'Thắp một đèn ở bến sau khi thắng.')}
              {b.stone &&
                (atDock ? (
                  <Button primary {...own('light')}>
                    Thắp đèn hồi đá
                  </Button>
                ) : (
                  go
                ))}
            </>
          )}
          {n >= 2 && enabled(h, 'runs') && <Button onClick={() => open('runs')}>Chọn phụ bản</Button>}
          {claim && <Button onClick={() => set(home ? 'Bến nhà' : 'Kỷ vật')}>Xem kỷ vật</Button>}
        </>
      )}
      {(tab === 'Bến nhà' || tab === 'Kỷ vật') && (
        <>
          <h3 className="display">{light ? endings[light - 1] : 'Một chỗ để về'}</h3>
          <p className={light ? undefined : 'world-unmet'}>
            {light ? ending(j.story) : 'Hoàn tất sáu chương để thấy cảnh kết của bạn tại bến.'}
          </p>
          {!light && <Button onClick={() => open('story')}>Tiếp tục truyện</Button>}
          {!earned.length && <p>Thử Bốn hồi chuông để nhận kỷ vật đầu tiên.</p>}
          {home && earned.length > 0 && (
            <>
              <p>Đặt một món bên trái sân đèn. Bạn có thể góp một bản ở Nhà đèn, rời bang vẫn giữ bản gốc.</p>
              {!atDock && go}
            </>
          )}
          {earned.map((i) => (
            <section className="world-recipe" key={i}>
              <p className="settings__label">
                {memories[i][0]}
                {shelf === i ? ' · Đang trưng' : ''}
              </p>
              <p>{voiceOf(h)(memories[i][1])}</p>
              {i === 0 && (
                <p>
                  {callingOf(h) === 'sword'
                    ? 'Ba đốt trúc khảm ngọc trên vỏ kiếm của bạn.'
                    : 'Ba đốt trúc khảm ngọc chỉ hiện trên vỏ kiếm.'}
                </p>
              )}
              {atDock &&
                home &&
                (i === shelf ? (
                  <Button {...own('hide')}>Cất kỷ vật</Button>
                ) : (
                  <Button {...own('show:' + i)}>Đặt {memories[i][0]}</Button>
                ))}
            </section>
          ))}
          {home && (
            <>
              <h3 className="display">
                Đèn trên nước · {lamps}/{lampLimit}
              </h3>
              <p>Thả đèn quanh bến bằng tro. Chỉ bạn thấy, không tăng sức mạnh.</p>
              {h.xp < lampFrom ? (
                <p className="world-unmet">Mở ở {xpText(lampFrom)} tu vi.</p>
              ) : !atDock ? (
                !earned.length && go
              ) : (
                <div className="world-row">
                  {lamps < lampLimit &&
                    (h.ash < price ? (
                      <p className="world-unmet">
                        Đèn kế cần {xpText(price)} tro · Đang có {xpText(h.ash)}
                      </p>
                    ) : asked ? (
                      <Confirm
                        label="Xác nhận · Thả đèn"
                        busy={busy}
                        onConfirm={() => {
                          sent();
                          send('path:memory:lamp:' + lamps);
                        }}
                        onCancel={() => ask('')}
                      >
                        <p>
                          Dùng {xpText(price)} tro, còn {xpText(h.ash - price)}. Cất đi và thả lại miễn phí.
                        </p>
                      </Confirm>
                    ) : (
                      <Button disabled={busy} onClick={() => ask('lamp')}>
                        Thả đèn · {xpText(price)} tro
                      </Button>
                    ))}
                  {!!lamps && <Button {...own('lamps')}>{b.dim ? 'Thả lại' : 'Cất đèn'}</Button>}
                </div>
              )}
            </>
          )}
          {home && enabled(h, 'echoes') && enabled(h, 'teaching') && !b.echo && (
            <>
              <h3 className="display">Lời truyền</h3>
              {mark(b.keeps.length >= 4, 'Gom bốn hồi chuông.')}
              {mark(!!light && shelf !== undefined, 'Kết truyện rồi đặt một kỷ vật tại bến.')}
              {mark(!!j.school?.best[3], voiceOf(h)('Giải Tam thức với bộ kiếm mượn.'))}
              {!j.school?.best[3] ? (
                <Button onClick={() => open('teaching')}>Tập Tam thức</Button>
              ) : (
                atDock &&
                b.keeps.length >= 4 &&
                !!light &&
                shelf !== undefined && (
                  <Button primary {...own('pass')}>
                    Ghi lời truyền
                  </Button>
                )
              )}
            </>
          )}
        </>
      )}
      {tab === 'Kỷ lục' && (
        <>
          <p>
            Mỗi tháng lưu lượt Chủ chuông nhanh nhất theo chế độ. Nếu bằng thời gian, ưu tiên lượt trúng ít đòn hơn. Thắp đèn
            sau mỗi lần muốn ghi sổ.
          </p>
          {!volume.length && (
            <Button
              onClick={() => {
                select('3');
                set('Bốn hồi chuông');
              }}
            >
              Xem Hồi đá
            </Button>
          )}
          {volume.map((period) => (
            <section className="world-recipe" key={period}>
              <h3 className="display">{period}</h3>
              {Object.values(b.volumes[period]).map((v) => (
                <div key={v.mode}>
                  <p className="settings__label">
                    {modes[v.mode]} · {(v.ticks / 60).toFixed(1)} giây · Trúng {v.hits} đòn
                  </p>
                  <p>
                    Bộ {v.set + 1} · {voiceOf(h)(v.pair.map((k) => familyName[k]).join(' và '))} ·{' '}
                    {endings[v.lamp - 1] ?? 'Chưa kết truyện'}
                  </p>
                </div>
              ))}
            </section>
          ))}
        </>
      )}
    </>
  );
}
