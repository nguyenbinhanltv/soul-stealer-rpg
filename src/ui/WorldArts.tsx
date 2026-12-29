import { useLines, useWords } from './words';
import { useState } from 'react';
import {
  artOn,
  awaited,
  befriended,
  blows,
  compare,
  errands,
  ferryman,
  master,
  narrow,
  ownPaths,
  paths,
  proven,
  titles,
  schools,
  forms,
  reason,
  resting,
  tier,
  trained,
  tried,
  drills,
  reverse,
  validBond,
  equippedArt,
  walkText,
  type Art,
} from '../world/arts';
import { familyName, families } from '../world/build';
import { distance, marks, places } from '../world/shore';
import { HZ } from '../world/protocol';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm, useAsk } from './parts/Confirm';
import type { AdventureProps } from './WorldAdventure';

const verses = { slash: 'Trăng in bóng nước', pierce: 'Sấm động đầu non', crush: 'Núi vỡ đường thông' };

export function WorldArts({ hero: h, frame, self, send, track, open, busy }: AdventureProps) {
  const b = h.journey!.arts!,
    kit = b.kits[h.active],
    n = tier(h),
    using = equippedArt(h),
    own = ownPaths(h),
    t = useLines(h),
    v = useWords(h);
  // Whoever comes to the forge without an art is there for what thợ Lâm teaches.
  const [picked, pick] = useState<Art>(
    kit.art !== 'none' && own.includes(kit.art)
      ? kit.art
      : own.includes('ward') && distance(self, places.forge) <= 12 && frame.area === 'shore'
        ? 'ward'
        : own[0],
  );
  const a = own.includes(picked) ? picked : own[0];
  const [repeat, again] = useState<number>();
  const [beside, together] = useState(false);
  const [feedback, say] = useState('');
  const [asked, ask, sent] = useAsk(frame, () => [b.vow, b.met, h.active], busy);
  const progress = b.lessons[a];
  const rests = !artOn(h, a);
  const teacher = master(a);
  const advance = trained(b, a) && n >= 8 && !b.alternate.includes(a);
  const exercise = repeat !== undefined ? drills[a][repeat] : advance ? reverse[a] : drills[a][progress];
  const atForge = frame.area === 'shore' && distance(self, places.forge) <= 12 && !frame.combat;
  const atDummy = frame.area === 'shore' && distance(self, places.dummy) <= 3 && !frame.combat;
  const here = atDummy || (a === 'ward' && atForge);
  const act = (s: string) => {
    sent();
    send('path:art:' + s);
  };
  const unmet = reason(h, a, kit.bond);
  const trying = tried(h),
    ready = proven(b, a),
    rows = compare(b, a),
    back = awaited(b);
  /** A scene with a borrowed set, with the ferryman if he is asked along. */
  const play = (scene: string) => send('study:' + (beside && befriended(h) ? 'with:' : '') + scene);
  const go = (id: string, label: string) => (
    <Button onClick={() => track(frame.area === 'shore' ? id : 'ferry')}>
      {frame.area === 'shore' ? 'Ghim ' + label : 'Ghim thuyền về bến'}
    </Button>
  );
  const goThere = go(teacher.pin, teacher.at);
  const near = a === 'ward' ? distance(self, places.forge) <= 12 : distance(self, places.dummy) <= 3;
  const known = blows[a].slice(0, progress);
  // From Hóa Kình on the comparison below names this art and the empty slot.
  const lanterns = [...paths, 'none' as const].flatMap((k) =>
    b.lanterns?.[k] && (n < 5 || (k !== a && k !== 'none')) ? [[k, b.lanterns[k]] as const] : [],
  );
  const questions = exercise && (
    <>
      <p>{v(exercise[0])}</p>
      {here && (
        <div className="world-row">
          {[0, 1].map((i) => (
            <Button
              key={i}
              disabled={busy}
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
      )}
      {feedback && <p>{feedback}</p>}
    </>
  );
  const empty = (kit.art !== 'none' || trying) && atForge && (
    <Button disabled={busy} onClick={() => act('set:none:0')}>
      Để trống
    </Button>
  );
  return (
    <>
      <p className="settings__label">
        Bộ {h.active + 1} · {titles[trying ?? kit.art]}
        {(trying ?? kit.art) !== 'none' && !using
          ? ' · Tạm ngưng'
          : trying
            ? ' · Đang thử'
            : kit.alternate
              ? ' · Biến thể'
              : ''}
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
      {rests ? (
        <>
          <p className="world-unmet">{resting}. Bài đã học và lựa chọn vẫn được giữ.</p>
          {empty}
        </>
      ) : n < 4 ? (
        <>
          <p className="world-unmet">{v('Phá cảnh Mượn lực tại bia đá để bước vào Nội Kình.')}</p>
          <Button onClick={() => open('realm')}>Võ cảnh</Button>
        </>
      ) : (
        <>
          {teacher.words && (
            <p>
              {teacher.name} · {v(teacher.words[progress])}
            </p>
          )}
          {befriended(h) && here && (
            <Button aria-pressed={beside} onClick={() => together(!beside)}>
              Tập cùng người lái đò
            </Button>
          )}
          {repeat !== undefined ? (
            <>
              <p className="settings__label">Bài đã lưu</p>
              {questions}
            </>
          ) : advance ? (
            <>
              <p className="settings__label">{v('Thông Huyền')} · Biến thể</p>
              <p>{v(narrow[a])}</p>
              {here && (
                <Button primary onClick={() => send('study:reverse:' + a)}>
                  Mượn bộ và lên cầu
                </Button>
              )}
              <details className="world-camps" key={a + ' reverse'}>
                <summary>Tập từng bước, không cần nhanh tay</summary>
                <p>Bài tập từng bước cũng mở biến thể.</p>
                {questions}
              </details>
            </>
          ) : (
            exercise && (
              <>
                <p className="settings__label">
                  Bài {progress + 1} · {teacher.name}
                </p>
                <p>{v(blows[a][progress])}</p>
                {here && (
                  <Button primary onClick={() => play('art:' + a + ':' + progress)}>
                    Mượn bộ và tập
                  </Button>
                )}
                <details className="world-camps" key={a}>
                  <summary>Tập từng bước, không cần nhanh tay</summary>
                  <p>Bài tập từng bước có cùng hiệu lực học.</p>
                  {questions}
                </details>
              </>
            )
          )}
          {!here &&
            (frame.combat && frame.area === 'shore' && near ? (
              <p className="world-unmet">Đang giao tranh</p>
            ) : (
              goThere
            ))}
          {!!known.length && here && (
            <details className="world-camps" key={a + ' known'}>
              <summary>Tập lại bài đã học</summary>
              {known.map((text, i) => (
                <button key={text} type="button" onClick={() => play('art:' + a + ':' + i)}>
                  {v(text)}
                </button>
              ))}
              {b.alternate.includes(a) && n >= 8 && (
                <button type="button" onClick={() => send('study:reverse:' + a)}>
                  {v(narrow[a])}
                </button>
              )}
            </details>
          )}
          <h3 className="display">Đưa đèn qua trúc</h3>
          <p>
            Một Thạch quỷ và hai Xác đuối chắn đường trúc. Người đưa đèn dừng khi bị chắn, đi tiếp khi đường trống. Bài
            này chỉ ghi kết quả, tập bao nhiêu lần cũng được.
          </p>
          {here && (
            <div className="world-row">
              <Button onClick={() => play('lantern:' + a)}>Đi cùng {titles[a]}</Button>
              {atDummy && <Button onClick={() => play('lantern:none')}>Đi không sở trường</Button>}
            </div>
          )}
          {lanterns.map(([k, w]) => (
            <p key={k}>
              {titles[k]} · {v(walkText(w))}
            </p>
          ))}
          {a === 'breath' && (
            <>
              <p className="settings__label">Bản mệnh · {kit.bond ? v(familyName[kit.bond]) : 'Chưa chọn'}</p>
              {families.map((f) => {
                const has = h.presets[h.active].pair.includes(f);
                const ready = trained(b, a) && validBond(h, f) && has && atForge;
                const bonded = b.bonds.includes(f);
                const lack = bonded
                  ? ''
                  : !validBond(h, f)
                    ? v('Cần 240 thông thạo và bài cơ bản của họ này')
                    : !has
                      ? v('Cần đưa vào cặp kiếm')
                      : '';
                const state = bonded ? 'Đã kết duyên' : b.vow === f && !b.met ? v('Hạ quái bằng họ này') : 'Có thể học';
                return (
                  <div className="world-recipe" key={f}>
                    <div>
                      <p>
                        {v(familyName[f])} · {h.mastery[f]}
                        {!lack && ' · ' + state}
                        {h.mastery[f] >= 960 && h.quests.includes('master-' + f) && ' · ' + verses[f]}
                      </p>
                      {lack && <p className="world-unmet">{lack}</p>}
                    </div>
                    {ready &&
                      kit.bond !== f &&
                      (bonded ? (
                        <Button disabled={busy} onClick={() => act('bond:' + f)}>
                          Chọn {v(familyName[f])}
                        </Button>
                      ) : b.vow !== f ? (
                        asked === f && b.vow ? (
                          <Confirm
                            label={'Hẹn với ' + v(familyName[f])}
                            busy={busy}
                            onConfirm={() => act('vow:' + f)}
                            onCancel={() => ask('')}
                          >
                            <p>Chuyến săn đã xong cho {v(familyName[b.vow])} sẽ phải làm lại.</p>
                          </Confirm>
                        ) : (
                          <Button disabled={busy} onClick={() => (b.vow && b.met ? ask(f) : act('vow:' + f))}>
                            Hẹn với {v(familyName[f])}
                          </Button>
                        )
                      ) : b.met ? (
                        <Button disabled={busy} onClick={() => act('bind:' + f)}>
                          Kết duyên
                        </Button>
                      ) : null)}
                  </div>
                );
              })}
            </>
          )}
          {a === 'ward' && <p>Đến gần cọc hoặc tâm bãi ngoài giao tranh. Chọn Trấn Lộ trong Tương tác.</p>}
          {b.alternate.includes(a) && <p>Biến thể · {v(forms[a][1])}</p>}
          {a === 'body' && !h.owned.includes('form') && (
            <p className="world-unmet">Chưa có Đột phá II, đòn ba giữ tầm gốc.</p>
          )}
          {unmet ? (
            <p className="world-unmet">{v(unmet)}</p>
          ) : ready ? (
            trying === a && <p>Đã dùng {titles[a]} ngoài đường. Về lò rèn để lưu vào bộ.</p>
          ) : trying === a ? (
            <p className="world-unmet">{t(errands[a]!)}</p>
          ) : (
            <p>Lần đầu, mang {titles[a]} đi thử một chuyến rồi mới lưu vào bộ.</p>
          )}
          {atForge ? (
            <div className="world-row">
              {!unmet && (ready || trying !== a) && (
                <Button
                  aria-pressed={!trying && kit.art === a && !kit.alternate}
                  disabled={busy}
                  onClick={() => act('set:' + a + ':0')}
                >
                  {!ready ? 'Mang ' + titles[a] + ' đi thử' : (trying === a ? 'Lưu ' : 'Dùng ') + titles[a]}
                </Button>
              )}
              {!unmet && ready && b.alternate.includes(a) && (
                <Button
                  aria-pressed={!trying && kit.art === a && kit.alternate}
                  disabled={busy}
                  onClick={() => act('set:' + a + ':1')}
                >
                  Dùng biến thể
                </Button>
              )}
              {empty}
            </div>
          ) : (
            (a !== 'ward' || here) && go('forge', 'lò rèn')
          )}
          {trained(b, a) && n >= 6 && (
            <details className="world-camps">
              <summary>{v('Ngự Khí')} · Lưu và dựng lại một thế</summary>
              {here
                ? drills[a].map(([t], i) => (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={b.situations[a] === i}
                      disabled={busy}
                      onClick={() => act('save:' + a + ':' + i)}
                    >
                      {v(t)}
                    </button>
                  ))
                : goThere}
              {here && b.situations[a] !== undefined && (
                <div className="world-row">
                  <Button onClick={() => send('study:saved:' + a)}>Dựng lại</Button>
                  <Button
                    onClick={() => {
                      say('');
                      again(b.situations[a]);
                    }}
                  >
                    Ôn từng bước
                  </Button>
                </div>
              )}
            </details>
          )}
          {n >= 7 && (
            <>
              <h3 className="display">{v('Minh Tâm')} · Người lái đò</h3>
              <p>{v(ferryman(b))}</p>
              {b.parted && <p>Ông đang trên sông. Săn một chuyến rồi quay lại, ông có chuyện muốn nhờ.</p>}
              {atDummy && (
                <Button onClick={() => send('study:ferry')}>{back ? 'Tập theo cách ông nhờ' : 'Tập cùng ông'}</Button>
              )}
              {atDummy && (b.mercy === undefined || back) && (
                <details className="world-camps">
                  <summary>Trả lời ông, không cần nhanh tay</summary>
                  <div className="world-row">
                    {back !== 'lead' && (
                      <Button disabled={busy} onClick={() => act('aid')}>
                        Đỡ giúp
                      </Button>
                    )}
                    {back !== 'aid' && (
                      <Button disabled={busy} onClick={() => act('lead')}>
                        Mở lối
                      </Button>
                    )}
                  </div>
                </details>
              )}
            </>
          )}
          {n >= 5 && (
            <>
              <h3 className="display">So hai lần thử</h3>
              <p>Ghi lượt dọn bãi nhanh nhất, từ đòn đầu tới khi hạ con cuối. Để trống sở trường rồi dọn lại để so.</p>
              {rows.camps.map(({ camp, tries }) => (
                <div key={camp}>
                  <p className="settings__label">{marks('shore')['camp' + camp]?.label}</p>
                  {tries.map((s, i) => (
                    <p key={i}>
                      {titles[i ? 'none' : a]} ·{' '}
                      {s ? (s.ticks / HZ).toFixed(1) + ' giây · Trúng ' + s.hits + ' lần' : 'Chưa dọn trọn bãi'}
                    </p>
                  ))}
                </div>
              ))}
              <p className="settings__label">Đưa đèn qua trúc</p>
              {rows.lantern.map((w, i) => (
                <p key={i}>
                  {titles[i ? 'none' : a]} · {w ? v(walkText(w)) : 'Chưa đưa đèn lần nào'}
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
