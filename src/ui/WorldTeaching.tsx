import { useWords } from './words';
import { useState } from 'react';
import { roads, tier, walked } from '../world/arts';
import { thing } from '../world/say';
import { canTeach, cues, forms, formSaid, orderOf, school, tasks, unjoined, validLesson } from '../world/teaching';
import { distance, places } from '../world/shore';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm, useAsk } from './parts/Confirm';
import { Mark } from './parts/Mark';
import { useHall } from './WorldCommunity';
import type { AdventureProps } from './WorldAdventure';

/** The three forms in an order of one's own, once the old road has been walked in its three circumstances. */
export function Joining({ hero, here, send }: Pick<AdventureProps, 'hero' | 'send'> & { here: boolean }) {
  const [order, arrange] = useState([0, 1, 2]);
  const v = useWords(hero);
  const why = unjoined(hero),
    key = order.join(''),
    own = school(hero)!.own?.[key],
    arts = hero.journey!.arts;
  const place = (at: 0 | 1, label: string, from: number[]) => (
    <Choice
      label={label}
      className="choice--words"
      options={from.map((i) => ({ value: String(i), name: v(forms[i]), content: v(forms[i]) }))}
      value={String(order[at])}
      onChange={(form) => {
        const next = at ? [order[0], +form] : [+form, order[1] === +form ? order[0] : order[1]];
        arrange([...next, 3 - next[0] - next[1]]);
      }}
    />
  );
  return (
    <>
      <h3 className="display">Ghép ba thế theo ý bạn</h3>
      {why ? (
        <>
          <p className="world-unmet">{v(why)}.</p>
          {arts &&
            roads.map(([name, text], i) => (
              <div className="world-recipe" key={name}>
                <p>
                  {walked(arts, i) && <Mark of="done" says="đã qua" />} {name} · {text}
                </p>
                {here && !walked(arts, i) && (
                  <Button onClick={() => send(i === 1 ? 'study:lantern:none' : 'study:way:' + i)}>Lên đường</Button>
                )}
              </div>
            ))}
        </>
      ) : (
        <>
          <p className="settings__label">Thế mở đầu</p>
          {place(0, 'Thế mở đầu', [0, 1, 2])}
          <p className="settings__label">Thế tiếp theo</p>
          {place(
            1,
            'Thế tiếp theo',
            [0, 1, 2].filter((i) => i !== order[0]),
          )}
          <p>Khép lại bằng {v(forms[order[2]])}. Mỗi thứ tự giữ một bản riêng.</p>
          <p>{own ? 'Bản của bạn · ' + (own.ticks / 60).toFixed(1) + ' giây' : 'Chưa có bản nào theo thứ tự này.'}</p>
          {own?.answer && (
            <p>
              {own.answer.peer.name} đáp lại · {(own.answer.ticks / 60).toFixed(1)} giây
            </p>
          )}
          {here && (
            <>
              <Button primary onClick={() => send('study:own:' + key)}>
                {v('Mượn kiếm và ghép')}
              </Button>
              <Button onClick={() => send('study:show:own:' + key)}>
                {own?.beat ? 'Xem lại bản của bạn' : 'Xem thầy Giang diễn thứ tự này'}
              </Button>
              {own?.answer?.beat && (
                <Button onClick={() => send('study:show:answer:' + key)}>Xem {own.answer.peer.name} diễn</Button>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}

export function WorldTeaching({ hero, frame: f, self, send, track, hall, busy }: AdventureProps) {
  const s = school(hero),
    a = s?.received,
    b = s?.sent;
  const [tab, set] = useState(a ? 'Nhận bài' : 'Tập một mình'),
    [pick, select] = useState('0'),
    [tip, setTip] = useState('0'),
    [version, choosing] = useState('');
  const [asked, ask, sent] = useAsk(f, () => [a, b], busy);
  const chat = useHall(send, !!s && !f.practice && !!hero.linked);
  const v = useWords(hero);
  if (!s) return <p className="world-unmet">Truyền dạy đang tạm nghỉ.</p>;
  const here = f.area === 'shore' && distance(self, places.dummy) <= 3;
  const tell = (cmd: string) => {
    sent();
    chat(cmd);
  };
  const act = (cmd: string) => tell('teach:' + cmd);
  /** What takes a lesson away, or a person out of reach, is asked twice. */
  const losing = (cmd: string, label: string, cost: string) =>
    asked === cmd ? (
      <Confirm label={label} busy={busy} onConfirm={() => tell(cmd)} onCancel={() => ask('')}>
        <p>{cost}</p>
      </Confirm>
    ) : (
      <Button disabled={busy} onClick={() => ask(cmd)}>
        {label}
      </Button>
    );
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
  const tips = (i: number, t: number, order = [0, 1, 2]) => (
    <>
      {(i === 3 ? order : [i]).map((step) => (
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
  const mine = Object.keys(s.own ?? {}),
    sending = pick === '3' && mine.includes(version) ? version : '';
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
        Bộ mượn · {v([thing('slash'), thing('crush')])} +0 · {s.inscriptions.length}/4 nét đề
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
          {k === 3 && tier(hero) >= 10 && <Joining hero={hero} here={here} send={send} />}
        </>
      )}
      {tab === 'Nhận bài' &&
        (a ? (
          <>
            <p className="settings__label">
              {a.peer.name} · {v(formSaid(a.lesson))} · Bản {a.lesson.v}
            </p>
            {a.accepted && !validLesson(hero, a.lesson) ? (
              <p className="world-unmet">Bài này thuộc bản khác nên chưa tập được. Có thể trả bài.</p>
            ) : a.accepted ? (
              <>
                {tips(a.lesson.form, a.lesson.tip, a.lesson.order)}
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
                      <Button disabled={busy} onClick={() => act('reply:' + a.peer.id)}>
                        Gửi lời đáp
                      </Button>
                    )}
                  </>
                )}
              </>
            ) : (
              <Button primary disabled={busy} onClick={() => act('accept:' + a.peer.id)}>
                Nhận bài của {a.peer.name}
              </Button>
            )}
            {losing(
              'teach:remove:' + a.peer.id,
              a.accepted ? 'Trả bài' : 'Từ chối',
              a.solved && !a.shared
                ? 'Bài và lời đáp chưa gửi sẽ mất. Kỷ lục của bạn vẫn được giữ.'
                : 'Muốn tập lại bài này cùng ' + a.peer.name + ' thì phải được mời lại.',
            )}
            {losing(
              'safe:block:' + a.peer.id,
              'Chặn liên hệ',
              'Bài này được trả lại, hai bên không mời nhau được nữa. Có thể bỏ chặn ở Nhà đèn.',
            )}
          </>
        ) : (
          <p className={hero.linked ? undefined : 'world-unmet'}>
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
                {b.peer.name} · {v(formSaid(b.lesson))} ·{' '}
                {b.solved
                  ? 'Đã giải trong ' + (b.solved / 60).toFixed(1) + ' giây'
                  : b.accepted
                    ? 'Đã nhận bài'
                    : 'Chờ nhận'}
              </p>
              {b.shared &&
                b.beat &&
                (here ? <Button onClick={() => send('study:show:reply')}>Xem {b.peer.name} diễn</Button> : onward)}
              {losing(
                'teach:remove:' + b.peer.id,
                'Thu hồi bài',
                b.peer.name + ' sẽ không tập bài này được nữa. Lời đáp chưa gửi cũng mất.',
              )}
            </>
          ) : (
            <>
              {choose}
              {k === 3 && !!mine.length && (
                <Choice
                  label="Bản gửi đi"
                  className="choice--words"
                  options={['', ...mine].map((value) => {
                    const name = value ? v(formSaid({ form: 3, order: orderOf(value) })) : v(forms[3]) + ' của thầy Giang';
                    return { value, name, content: name };
                  })}
                  value={sending}
                  onChange={choosing}
                />
              )}
              {!canTeach(hero, k, sending) ? (
                <p className="world-unmet">Cần tự giải bài và đạt {v(k === 3 ? 'Quy Chân' : 'Tông Sư')}.</p>
              ) : !hero.linked ? (
                <p className="world-unmet">Liên kết tài khoản trong Nhật ký trước khi gửi bài.</p>
              ) : (
                <>
                  {which}
                  {tips(k, +tip, orderOf(sending))}
                  <p>
                    Mời một nhân vật ở Bến Đèn.{' '}
                    {(sending ? s.own![sending]!.beat : s.beats?.[k])
                      ? 'Gửi tên bài, lời chỉ dẫn và nhịp ra đòn lúc bạn giải.'
                      : 'Gửi tên bài và lời chỉ dẫn. Tự giải lại một lần để gửi kèm nhịp của bạn.'}{' '}
                    Có thể thu hồi sau khi gửi.
                  </p>
                  {hall?.near.map((p) => (
                    <Button
                      key={p.id}
                      disabled={busy}
                      onClick={() => act('invite:' + p.id + ':' + (sending || pick) + ':' + tip)}
                    >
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
