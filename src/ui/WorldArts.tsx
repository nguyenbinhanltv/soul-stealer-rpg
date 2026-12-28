import { voiceOf } from '../world/voice';
import { useState } from 'react';
import {
  ownPaths,
  titles,
  schools,
  forms,
  reason,
  tier,
  trained,
  drills,
  reverse,
  validBond,
  equippedArt,
  type Art,
} from '../world/arts';
import { familyName, families } from '../world/build';
import { distance, marks, places } from '../world/shore';
import { HZ } from '../world/protocol';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import type { AdventureProps } from './WorldAdventure';

export function WorldArts({ hero: h, frame, self, send, track, open }: AdventureProps) {
  const b = h.journey!.arts!,
    kit = b.kits[h.active],
    n = tier(h),
    using = equippedArt(h),
    own = ownPaths(h),
    v = voiceOf(h);
  const [a, pick] = useState<Art>(kit.art !== 'none' && own.includes(kit.art) ? kit.art : own[0]);
  const [repeat, again] = useState<number>();
  const [feedback, say] = useState('');
  const progress = b.lessons[a];
  const advance = trained(b, a) && n >= 8 && !b.alternate.includes(a);
  const exercise = repeat !== undefined ? drills[a][repeat] : advance ? reverse[a] : drills[a][progress];
  const atForge = frame.area === 'shore' && distance(self, places.forge) <= 12 && !frame.combat;
  const atDummy = frame.area === 'shore' && distance(self, places.dummy) <= 3 && !frame.combat;
  const act = (s: string) => send('path:art:' + s);
  const unmet = reason(h, a, kit.bond);
  const comparisons = Object.values(b.studies)
    .filter((t) => t.kills && (t.art === a || t.art === 'none'))
    .sort((u, v) => u.camp - v.camp);
  const go = (id: string, label: string) => (
    <Button onClick={() => track(frame.area === 'shore' ? id : 'ferry')}>
      {frame.area === 'shore' ? 'Ghim ' + label : 'Ghim thuyền về bến'}
    </Button>
  );
  return (
    <>
      <p className="settings__label">
        Bộ {h.active + 1} · {titles[kit.art]}
        {kit.art !== 'none' && !using ? ' · Tạm ngưng' : kit.alternate ? ' · Biến thể' : ''}
      </p>
      <Choice
        label="Sở trường"
        className="choice--words"
        value={a}
        options={own.map((value) => ({ value, name: titles[value], content: titles[value] }))}
        onChange={(value) => {
          pick(value);
          again(undefined);
          say('');
        }}
      />
      <h3 className="display">
        {schools[a]} · {progress}/{drills[a].length}
      </h3>
      <p>{v(forms[a][0])}</p>
      {n < 4 ? (
        <>
          <p>{v('Phá cảnh Mượn lực tại bia đá để bước vào Nội Kình.')}</p>
          <Button onClick={() => open('realm')}>Võ cảnh</Button>
        </>
      ) : (
        <>
          {exercise && (
            <>
              <p className="settings__label">
                {repeat !== undefined
                  ? 'Bài đã lưu'
                  : advance
                    ? v('Thông Huyền') + ' · Biến thể'
                    : 'Bài ' + (progress + 1) + ' · Hình nhân'}
              </p>
              <p>{v(exercise[0])}</p>
              {atDummy ? (
                <div className="world-row">
                  {[0, 1].map((i) => (
                    <Button
                      key={i}
                      onClick={() => {
                        if (repeat !== undefined) {
                          say(i === exercise[3] ? 'Đã nhớ đúng thế.' : v(exercise[4]));
                          if (i === exercise[3]) again(undefined);
                          return;
                        }
                        say(i === exercise[3] ? '' : v(exercise[4]));
                        act((advance ? 'reverse' : 'study') + ':' + a + ':' + progress + ':' + i);
                      }}
                    >
                      {v(exercise[i + 1] as string)}
                    </Button>
                  ))}
                </div>
              ) : (
                go('dummy', 'hình nhân')
              )}
              {feedback && <p>{feedback}</p>}
            </>
          )}
          {a === 'breath' && (
            <>
              <p className="settings__label">Bản mệnh · {kit.bond ? v(familyName[kit.bond]) : 'Chưa chọn'}</p>
              {families.map((f) => {
                const has = h.presets[h.active].pair.includes(f);
                const ready = trained(b, a) && validBond(h, f) && has && atForge;
                const bonded = b.bonds.includes(f);
                return (
                  <div className="world-recipe" key={f}>
                    <p>
                      {v(familyName[f])} · {h.mastery[f]} ·{' '}
                      {bonded
                        ? 'Đã kết duyên'
                        : !validBond(h, f)
                          ? 'Cần 240 và bài cơ bản'
                          : !has
                            ? v('Cần đưa vào cặp kiếm')
                            : b.vow === f && !b.met
                              ? v('Hạ quái bằng họ này')
                              : 'Có thể học'}
                      {h.mastery[f] >= 960 && h.quests.includes('master-' + f)
                        ? ' · ' + { slash: 'Trăng in bóng nước', pierce: 'Sấm động đầu non', crush: 'Núi vỡ đường thông' }[f]
                        : ''}
                    </p>
                    {ready &&
                      kit.bond !== f &&
                      (bonded ? (
                        <Button onClick={() => act('bond:' + f)}>Chọn {v(familyName[f])}</Button>
                      ) : b.vow !== f ? (
                        <Button onClick={() => act('vow:' + f)}>Hẹn với {v(familyName[f])}</Button>
                      ) : b.met ? (
                        <Button onClick={() => act('bind:' + f)}>Kết duyên</Button>
                      ) : null)}
                  </div>
                );
              })}
            </>
          )}
          {a === 'ward' && <p>Đến gần cọc hoặc tâm bãi ngoài giao tranh. Chọn Trấn Lộ trong Tương tác.</p>}
          {b.alternate.includes(a) && <p>Biến thể · {v(forms[a][1])}</p>}
          {a === 'body' && !h.owned.includes('form') && <p>Chưa có Đột phá II, đòn ba giữ tầm gốc.</p>}
          {unmet && <p>{v(unmet)}</p>}
          {atForge ? (
            <div className="world-row">
              {!unmet && (
                <Button aria-pressed={kit.art === a && !kit.alternate} onClick={() => act('set:' + a + ':0')}>
                  Dùng {titles[a]}
                </Button>
              )}
              {!unmet && b.alternate.includes(a) && (
                <Button aria-pressed={kit.art === a && kit.alternate} onClick={() => act('set:' + a + ':1')}>
                  Dùng biến thể
                </Button>
              )}
              {kit.art !== 'none' && <Button onClick={() => act('set:none:0')}>Để trống</Button>}
            </div>
          ) : (
            go('forge', 'lò rèn')
          )}
          {trained(b, a) && n >= 6 && (
            <details className="world-camps">
              <summary>{v('Ngự Khí')} · Lưu và dựng lại một thế</summary>
              {atDummy
                ? drills[a].map(([t], i) => (
                    <button key={t} aria-pressed={b.situations[a] === i} onClick={() => act('save:' + a + ':' + i)}>
                      {v(t)}
                    </button>
                  ))
                : go('dummy', 'hình nhân')}
              {atDummy && b.situations[a] !== undefined && (
                <Button
                  onClick={() => {
                    say('');
                    again(b.situations[a]);
                  }}
                >
                  Dựng lại
                </Button>
              )}
            </details>
          )}
          {n >= 7 && (
            <>
              <p>
                Người lái đò ·{' '}
                {b.mercy === undefined
                  ? 'Khi bị vây, con chọn thế nào?'
                  : b.mercy
                    ? 'Đứng bên ta, nghe chuông mà đỡ.'
                    : 'Ta giữ đò, con mở lối đi.'}
              </p>
              {atDummy && (
                <div className="world-row">
                  <Button onClick={() => act('aid')}>Đỡ giúp</Button>
                  <Button onClick={() => act('lead')}>Mở lối</Button>
                </div>
              )}
            </>
          )}
          {n >= 5 && (
            <>
              <h3 className="display">So hai lần thử</h3>
              <p>Ghi lượt dọn bãi nhanh nhất, từ đòn đầu tới khi hạ con cuối. Để trống sở trường rồi dọn lại để so.</p>
              {comparisons.map((s) => (
                <p key={s.art + s.camp}>
                  {marks('shore')['camp' + s.camp]?.label} · {titles[s.art]} · {(s.ticks / HZ).toFixed(1)} giây · Trúng{' '}
                  {s.hits} lần
                </p>
              ))}
              {go('camp5', 'Bãi trúc 6')}
            </>
          )}
        </>
      )}
    </>
  );
}
