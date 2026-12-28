import { voiceOf } from '../world/voice';
import { useState } from 'react';
import { serverNow } from '../net/world';
import {
  allowed,
  duties,
  expeditions,
  isNext,
  perils,
  roles,
  stageOf,
  spoils,
  ticketFor,
  ticketHours,
  type Dungeon,
  type Role,
} from '../world/runs';
import { origin, distance } from '../world/shore';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm } from './parts/Confirm';
import type { AdventureProps } from './WorldAdventure';

const Wish = ({ value, pick }: { value: Role; pick: (role: Role) => void }) => (
  <Choice<Role>
    label="Vai trò"
    className="choice--words"
    value={value}
    onChange={pick}
    options={(Object.keys(roles) as Role[]).map((value) => ({
      value,
      name: roles[value],
      content: roles[value],
    }))}
  />
);
const signals: Record<string, string> = { vi: 'Tiếng Việt', sign: 'Tín hiệu' };
const prize = (kind: Dungeon, step: number, hard: boolean) => {
  const { xp, ash } = spoils(kind, step, hard);
  return xp + ' tu vi · ' + ash + ' tro';
};
const clock = (s: number) => (s < 60 ? s + ' giây' : Math.floor(s / 60) + ' phút ' + (s % 60) + ' giây');
export function WorldRuns({ hero: h, frame: f, self, track, send, open }: AdventureProps) {
  const v = voiceOf(h);
  const b = h.journey!.runs!;
  const [kind, select] = useState<Dungeon>(
    f.lobby?.kind ?? (h.quests.includes('kiln') && !h.quests.includes('palace') ? 'palace' : 'kiln'),
  );
  const [difficulty, mode] = useState('0'),
    [role, prefer] = useState<Role>('blade'),
    [lang, speak] = useState('vi'),
    [dropping, ask] = useState<Dungeon>();
  const now = serverNow(),
    saved = ticketFor(h, kind, now),
    step = saved?.step ?? 0,
    hard = saved ? Number(saved.hard) : Number(difficulty);
  const spec = expeditions[kind],
    q = f.lobby;
  const enter = (how: string) => send(['run', kind, hard, how, role, lang].join(':'));
  if (f.run)
    return (
      <>
        <p className="settings__label">
          {f.run.boss} · {f.run.alive} người còn đứng
        </p>
        <p>{f.run.hint}</p>
        {f.run.role && (
          <p>
            {roles[f.run.role]} · {v(duties[stageOf(f.run.kind, f.run.step)][f.run.role])}
          </p>
        )}
        <p>Rời ải giữ điểm lưu gần nhất. Đồng đội có thể đánh tiếp.</p>
        <Button onClick={() => send('run:leave')}>Rời ải</Button>
        {f.run.role && h.journey!.friends && <Button onClick={() => open('community')}>Chặn hoặc báo cáo</Button>}
      </>
    );
  if (q)
    return (
      <>
        <p className="settings__label">
          {expeditions[q.kind].name} · {q.hard ? 'Hiểm' : 'Truyện'} · Ải {q.step + 1}
        </p>
        <p>
          {q.waited !== undefined
            ? 'Đang tìm người · Đã chờ ' + clock(q.waited)
            : (q.search ? 'Tìm thêm người' : 'Chờ sẵn sàng') + ' · ' + q.left + ' giây'}{' '}
          · {signals[q.language]}
        </p>
        {q.waited !== undefined && <p>Cứ đợi ở Bến Đèn, có người cùng ải sẽ vào nhóm này.</p>}
        {q.apart && (
          <p>
            Bên {signals[q.language === 'vi' ? 'sign' : 'vi']} cũng có người tìm ải này. Muốn gặp họ, rời hàng chờ rồi
            đổi ngôn ngữ.
          </p>
        )}
        {q.names.map((name, i) => (
          <p key={i}>
            {q.ready[i] ? '◆' : '◇'} {name} · {roles[q.roles[i]]}
            {i === 0 ? ' · Trưởng nhóm' : ''}
            {q.mine === i ? ' · Bạn' : ''}
          </p>
        ))}
        <Wish value={q.roles[q.mine]} pick={(k) => send('run:role:' + k)} />
        <p>{v(duties[stageOf(q.kind, q.step)][q.roles[q.mine]])}</p>
        {q.hard && <p>Hiểm · {perils[stageOf(q.kind, q.step)]}</p>}
        {!isNext(h, q, now) && <p>Bạn vào giúp. Thắng vẫn được trả công, tiến độ của bạn giữ nguyên.</p>}
        <p>Miễn phí. Thắng ải có công được {prize(q.kind, q.step, q.hard)} mỗi người.</p>
        {q.search
          ? q.mine === 0 && (
              <Button primary onClick={() => send('run:seal')}>
                Chốt nhóm
              </Button>
            )
          : !q.ready[q.mine] && (
              <Button primary onClick={() => send('run:ready')}>
                Sẵn sàng
              </Button>
            )}
        <Button onClick={() => send('run:leave')}>Rời hàng chờ</Button>
      </>
    );
  const need = allowed(h, kind);
  return (
    <>
      <Choice<Dungeon>
        label="Phụ bản"
        className="choice--words"
        options={(['kiln', 'palace'] as Dungeon[]).map((value) => ({
          value,
          name: expeditions[value].name,
          content: expeditions[value].name,
        }))}
        value={kind}
        onChange={select}
      />
      <p className="settings__label">
        {spec.bosses[step]} · Ải {step + 1}/{spec.bosses.length}
      </p>
      <p>{spec.bosses.join(' → ')}</p>
      <p>
        1–4 người · {spec.minutes} phút · Miễn phí · {b.clears[kind]} lần vượt
      </p>
      {saved ? (
        <p>
          Điểm lưu bản {hard ? 'Hiểm' : 'Truyện'} · còn {Math.ceil((saved.expires - now) / 3600000)} giờ
        </p>
      ) : (
        <Choice
          label="Độ khó"
          className="choice--words"
          options={[
            { value: '0', name: 'Truyện', content: 'Truyện' },
            { value: '1', name: 'Hiểm', content: 'Hiểm' },
          ]}
          value={difficulty}
          onChange={mode}
        />
      )}
      {!!hard && <p>Hiểm · {perils[stageOf(kind, step)]}</p>}
      <p>
        Hạ từng thủ lĩnh để lưu {ticketHours} giờ. Giải thế, đỡ đòn hoặc {v('chém lõi')} đều đặn suốt trận để nhận{' '}
        {prize(kind, step, !!hard)} ở ải này.
      </p>
      {need ? (
        <p>{need} để mở cửa.</p>
      ) : f.area !== 'shore' || distance(self, origin) >= 18 ? (
        <>
          <p>Tập hợp tại Bến Đèn.</p>
          <Button onClick={() => track(f.area === 'shore' ? 'dock' : 'ferry')}>Chỉ đường</Button>
        </>
      ) : (
        <>
          <Button primary onClick={() => enter('solo')}>
            {saved ? 'Tiếp tục một mình' : 'Vào một mình'}
          </Button>
          <p className="settings__label">Đồng hành · Vai trò mong muốn</p>
          <Wish value={role} pick={prefer} />
          <Choice
            label="Ngôn ngữ"
            className="choice--words"
            value={lang}
            onChange={speak}
            options={Object.entries(signals).map(([value, name]) => ({ value, name, content: name }))}
          />
          <div className="world-row">
            <Button onClick={() => enter('party')}>Mời đội hiện tại</Button>
            <Button onClick={() => enter('seek')}>Tìm người cùng ải</Button>
          </div>
          {saved && <p>Bạn cùng tổ chưa tới ải này vẫn vào giúp được.</p>}
          {!saved ? null : dropping === kind ? (
            <Confirm
              label="Bỏ điểm lưu"
              cancel="Giữ lại"
              onConfirm={() => {
                send('run:drop:' + kind);
                ask(undefined);
              }}
              onCancel={() => ask(undefined)}
            >
              <p>
                Mất {step} ải đã vượt, đánh lại từ {spec.bosses[0]} và chọn lại độ khó. Tu vi và tro đã nhận vẫn còn.
              </p>
            </Confirm>
          ) : (
            <Button onClick={() => ask(kind)}>Bỏ điểm lưu</Button>
          )}
        </>
      )}
      {b.medals.length > 0 && <p>{b.medals.join(' · ')}</p>}
    </>
  );
}
