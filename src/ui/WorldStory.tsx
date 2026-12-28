import { voiceOf } from '../world/voice';
import { useState } from 'react';
import {
  carved,
  carveAt,
  carvings,
  chapterOf,
  ending,
  journal,
  meet,
  nextCarving,
  reading,
  repeat,
  repeatGoal,
  storyGoal,
  workReady,
  type PointOfInterest,
} from '../world/story';
import { marks } from '../world/shore';
import { vowed } from '../world/runs';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm, useAsk } from './parts/Confirm';
import { pressing } from './pending';
import type { AdventureProps } from './WorldAdventure';

const tabs = ['Chuyện bến', 'Việc lặp', 'Hồi tưởng'].map((t) => ({ name: t, value: t, content: t }));
export function WorldStory({ hero: h, frame, self, send, track, open, busy, sending }: AdventureProps) {
  const v = voiceOf(h);
  const s = h.journey!.story;
  const [tab, set] = useState(s.pinned.startsWith('work') ? 'Việc lặp' : 'Chuyện bến');
  const [memory, review] = useState(-1);
  const [alternative, other] = useState(false);
  const point = { ...self, area: frame.area };
  const at = (target: PointOfInterest) => meet(target, point) && !frame.dead && !frame.combat;
  const own = pressing(send, sending, 'path:story:');
  const n = chapterOf(s),
    part = journal[n],
    goal = storyGoal(h);
  const [asked, ask, sent] = useAsk(frame, () => [n, s.oath, !!part && at(part.stop)], busy);
  function pin(key: string, target: PointOfInterest) {
    const id = target.area === frame.area ? target.id : 'ferry';
    return (
      <div className="world-row">
        <Button aria-pressed={s.pinned === key} {...own('pin:' + (s.pinned === key ? 'off' : key))}>
          {s.pinned === key ? 'Bỏ theo dõi' : 'Theo đuổi'}
        </Button>
        {!at(target) && <Button onClick={() => track(id)}>Ghim {marks(frame.area)[id].label}</Button>}
      </div>
    );
  }
  function decision(labels: string[], keys: string[]) {
    const k = keys.indexOf(asked);
    if (k >= 0)
      return (
        <Confirm
          label="Xác nhận"
          busy={busy}
          onConfirm={() => {
            sent();
            send('path:story:' + asked);
          }}
          onCancel={() => ask('')}
        >
          <p>{labels[k]} · Sau khi chọn có thể xem lại nhánh kia trong Hồi tưởng.</p>
        </Confirm>
      );
    return (
      <div className="world-row">
        {labels.map((t, i) => (
          <Button key={t} disabled={busy} onClick={() => ask(keys[i])}>
            {t}
          </Button>
        ))}
      </div>
    );
  }
  return (
    <>
      <Choice
        label="Theo đuổi"
        className="choice--words"
        value={tab}
        options={tabs}
        onChange={(t) => {
          set(t);
          ask('');
        }}
      />
      {tab === 'Chuyện bến' && (
        <>
          {part && goal ? (
            <>
              <p className="settings__label">
                {part.visitor} · {n}/6 chương
              </p>
              <h3 className="display">{part.title}</h3>
              {n === 3 && h.quests.includes('lake') && !s.oath && at(part.stop) ? (
                <>
                  <p>{ending(s)} Khi cả bến lẫn miếu cần người, con sẽ trở về đâu?</p>
                  {decision(['Đón thuyền', 'Giữ chuông', 'Để lúc khác'], ['oath:boat', 'oath:bell', 'oath:later'])}
                </>
              ) : goal === part.stop && at(goal) ? (
                <>
                  <p>{part.line}</p>
                  {n === 5 && vowed(h) && <p>{vowed(h)}</p>}
                  {decision(
                    part.choices,
                    part.choices.map((_, i) => 'choose:' + n + ':' + i),
                  )}
                </>
              ) : (
                <>
                  <p>
                    {v(goal.text)} · {marks(goal.area)[goal.id].label}
                  </p>
                  {n === 0 && (
                    <p>
                      Ta cần một bấc khô. Ở bãi cuối gần cầu, {v('chặt tre')} đổ vào quái hoặc dụ Thạch quỷ nện sát cây.
                      Hạ quái tại bãi để nhặt ba đốt.
                    </p>
                  )}
                  {reading(s) && (
                    <p>
                      Dạy người thì mình phải làm được. Đỡ lúc vòng báo vừa khép, hoặc lướt khỏi vùng nện sát nhịp. Đỡ ở
                      hình nhân cũng tính.
                    </p>
                  )}
                  {pin('story', goal)}
                </>
              )}
            </>
          ) : (
            <>
              <h3 className="display">Đèn trở về</h3>
              <p>{ending(s)}</p>
            </>
          )}
          {n > 0 && (
            <>
              <h3 className="display">Những việc còn dở</h3>
              {s.choices.map(
                (_, i) =>
                  !s.side.includes(i) && (
                    <div key={i} className="world-recipe">
                      <p>{journal[i].side.text}</p>
                      {at(journal[i].side) ? (
                        <Button {...own('side:' + i)}>Hoàn tất</Button>
                      ) : (
                        pin('side' + i, journal[i].side)
                      )}
                    </div>
                  ),
              )}
              {s.side.length === s.choices.length && <p>Đã trọn các việc gặp trên đường.</p>}
            </>
          )}
        </>
      )}
      {tab === 'Việc lặp' && (
        <>
          <p>Thành quả của từng việc đều được lưu. Chỉ một việc xuất hiện trên đường đi.</p>
          {repeat.map(([title, visitor, award], i) => {
            const target = repeatGoal(h, i);
            const ready = workReady(h, i),
              next = nextCarving(s, i);
            return (
              <section key={title} className="world-recipe">
                <h3 className="display">
                  {v(title)} · {s.records[i]}
                </h3>
                <p>
                  {v((ready ? 'Đủ công · Gặp ' + visitor : target.text) + ' · ' + award)}
                </p>
                <p className="settings__label">
                  Khắc {carved(s, i)}/{carveAt.length} ·{' '}
                  {next ? 'Còn ' + next.left + ' lần tới ' + next.name : 'Đã đủ nét'}
                </p>
                {ready && at(target) ? (
                  <Button primary {...own('work:' + i + ':' + s.records[i])}>
                    Nhận dấu khắc
                  </Button>
                ) : (
                  pin('work' + i, target)
                )}
              </section>
            );
          })}
        </>
      )}
      {tab === 'Hồi tưởng' && (
        <>
          <p>
            {s.marks} dấu việc · {n ? ending(s) : 'Hãy gặp bà Tầm và thắp đèn cho bến.'}
          </p>
          {h.journey?.heritage && <Button onClick={() => open('memories')}>Bốn hồi chuông</Button>}
          {repeat.map(
            ([title, , award], i) =>
              carved(s, i) > 0 && (
                <details key={title} className="world-camps">
                  <summary>
                    {v(award)} · {carved(s, i)}/{carveAt.length}
                  </summary>
                  {carvings[i].slice(0, carved(s, i)).map(([name, line]) => (
                    <p key={name}>
                      {name} · {line}
                    </p>
                  ))}
                </details>
              ),
          )}
          {s.choices.map((chosen, i) => {
            const a = journal[i],
              index = alternative ? 1 - chosen : chosen;
            return (
              <section key={a.title} className="world-recipe">
                <Button
                  aria-pressed={memory === i}
                  onClick={() => {
                    review(memory === i ? -1 : i);
                    other(false);
                  }}
                >
                  {a.title}
                </Button>
                {memory === i && (
                  <>
                    <p>{a.line}</p>
                    <p>
                      {a.choices[index]} · {a.echoes[index]}
                    </p>
                    {s.side.includes(i) && <p>{a.extra}</p>}
                    <Button onClick={() => other(!alternative)}>{alternative ? 'Chuyện đã qua' : 'Nếu chọn khác'}</Button>
                  </>
                )}
              </section>
            );
          })}
        </>
      )}
    </>
  );
}
