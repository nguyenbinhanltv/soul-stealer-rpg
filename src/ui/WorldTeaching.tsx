import { voiceOf } from '../world/voice';
import { useState } from 'react';
import { canTeach, forms, school, tasks, cues, loan, validLesson } from '../world/teaching';
import { distance, places } from '../world/shore';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { useHall } from './WorldCommunity';
import type { AdventureProps } from './WorldAdventure';

export function WorldTeaching({ hero, frame: f, self, send, track, hall }: AdventureProps) {
  const s = school(hero),
    a = s?.received,
    b = s?.sent;
  const [tab, set] = useState(a ? 'Nhận bài' : 'Tập một mình'),
    [pick, select] = useState('0'),
    [tip, setTip] = useState('0');
  const chat = useHall(send, !!s && !f.practice && !!hero.linked);
  const v = voiceOf(hero);
  if (!s) return <p>Truyền dạy đang tạm nghỉ.</p>;
  const here = f.area === 'shore' && distance(self, places.dummy) <= 3;
  const act = (cmd: string) => chat('teach:' + cmd);
  const k = Number(pick);
  const onward = <Button onClick={() => track(f.area === 'shore' ? 'dummy' : 'ferry')}>Tới hình nhân</Button>;
  const action = (choice: string, by = 'thầy Giang') =>
    here ? (
      <>
        <Button primary onClick={() => send('study:' + choice)}>
          {v('Mượn kiếm và tập')}
        </Button>
        <Button onClick={() => send('study:show:' + (choice === 'letter' ? choice : choice + ':' + tip))}>
          Xem {by} diễn
        </Button>
      </>
    ) : (
      onward
    );
  const tips = (i: number, t: number) => (
    <>
      {(i === 3 ? [0, 1, 2] : [i]).map((step) => (
        <div key={step}>
          <p className="settings__label">{v(tasks[step])}</p>
          <p>{v(cues[step][t])}</p>
        </div>
      ))}
    </>
  );
  const choose = (
    <Choice
      label="Chọn bài"
      className="choice--words"
      options={forms.map(v).map((name, i) => ({ value: String(i), name, content: name }))}
      value={pick}
      onChange={select}
    />
  );
  const which = (
    <Choice
      label="Lời chỉ dẫn"
      className="choice--words"
      options={['Lời thứ nhất', 'Lời thứ hai'].map((name, i) => ({ value: String(i), name, content: name }))}
      value={tip}
      onChange={setTip}
    />
  );
  return (
    <>
      <Choice
        label="Truyền dạy"
        className="choice--words"
        options={['Tập một mình', 'Nhận bài', 'Truyền bài'].map((name) => ({ name, content: name, value: name }))}
        value={tab}
        onChange={set}
      />
      <p>
        Bộ mượn · {v(loan)} · {s.inscriptions.length}/4 nét đề
      </p>
      {tab === 'Tập một mình' && (
        <>
          {choose}
          {s.best[k] && <p>Kỷ lục · {(s.best[k]! / 60).toFixed(1)} giây</p>}
          {which}
          {tips(k, +tip)}
          <p>
            Thầy Giang giữ hình nhân. Tự điều khiển, tự {v('trả kiếm')} sau {k === 3 ? 150 : 60} giây hoặc khi đi xa 8 m. Đồ
            thật và tu vi được giữ nguyên.
          </p>
          {action(pick)}
        </>
      )}
      {tab === 'Nhận bài' &&
        (a ? (
          <>
            <p className="settings__label">
              {a.peer.name} · {v(forms[a.lesson.form])} · Bản {a.lesson.v}
            </p>
            {a.accepted && !validLesson(hero, a.lesson) ? (
              <p>Bài này thuộc bản khác nên chưa tập được. Có thể trả bài.</p>
            ) : a.accepted ? (
              <>
                {tips(a.lesson.form, a.lesson.tip)}
                {action('letter', a.lesson.beat && a.peer.name)}
                {!!a.solved && (
                  <>
                    <p>
                      Đã giải trong {(a.solved / 60).toFixed(1)} giây. Lời đáp chỉ gồm{' '}
                      {a.beat ? 'thời gian, tên bài và nhịp ra đòn' : 'thời gian và tên bài'}. Gửi khi bạn muốn.
                    </p>
                    {a.shared ? (
                      <p>Đã gửi lời đáp</p>
                    ) : (
                      <Button onClick={() => act('reply:' + a.peer.id)}>Gửi lời đáp</Button>
                    )}
                  </>
                )}
              </>
            ) : (
              <Button primary onClick={() => act('accept:' + a.peer.id)}>
                Nhận bài của {a.peer.name}
              </Button>
            )}
            <Button onClick={() => act('remove:' + a.peer.id)}>{a.accepted ? 'Trả bài' : 'Từ chối'}</Button>
            <Button onClick={() => chat('safe:block:' + a.peer.id)}>Chặn liên hệ</Button>
          </>
        ) : (
          <p>
            {hero.linked
              ? 'Chưa có lời mời. Bạn có thể tập trước cùng thầy Giang.'
              : 'Liên kết tài khoản để nhận bài từ người khác.'}
          </p>
        ))}
      {tab === 'Truyền bài' && (
        <>
          <p>
            {v('Tông Sư truyền từng thế. Quy Chân truyền Tam thức.')} Đã nhận {s.replies.length} lời đáp khác nhau.
          </p>
          {b ? (
            <>
              <p>
                {b.peer.name} · {v(forms[b.lesson.form])} ·{' '}
                {b.solved
                  ? 'Đã giải trong ' + (b.solved / 60).toFixed(1) + ' giây'
                  : b.accepted
                    ? 'Đã nhận bài'
                    : 'Chờ nhận'}
              </p>
              {b.shared &&
                b.beat &&
                (here ? <Button onClick={() => send('study:show:reply')}>Xem {b.peer.name} diễn</Button> : onward)}
              <Button onClick={() => act('remove:' + b.peer.id)}>Thu hồi bài</Button>
            </>
          ) : (
            <>
              {choose}
              {!canTeach(hero, k) ? (
                <p>Cần tự giải bài và đạt {v(k === 3 ? 'Quy Chân' : 'Tông Sư')}.</p>
              ) : !hero.linked ? (
                <p>Liên kết tài khoản trong Nhật ký trước khi gửi bài.</p>
              ) : (
                <>
                  {which}
                  {tips(k, +tip)}
                  <p>
                    {v('Mời một kiếm sĩ ở Bến Đèn.')}{' '}
                    {s.beats?.[k]
                      ? 'Gửi tên bài, lời chỉ dẫn và nhịp ra đòn lúc bạn giải.'
                      : 'Gửi tên bài và lời chỉ dẫn. Tự giải lại một lần để gửi kèm nhịp của bạn.'}{' '}
                    Có thể thu hồi sau khi gửi.
                  </p>
                  {hall?.near.map((p) => (
                    <Button key={p.id} onClick={() => act('invite:' + p.id + ':' + pick + ':' + tip)}>
                      Truyền cho {p.name}
                    </Button>
                  ))}
                  <Button onClick={() => chat('read')}>Tìm quanh đây</Button>
                </>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
