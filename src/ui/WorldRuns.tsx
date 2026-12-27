import { useState } from 'react';
import { allowed, expeditions, ticketFor, ticketHours, type Dungeon } from '../world/runs';
import { origin, distance } from '../world/shore';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import type { AdventureProps } from './WorldAdventure';

const roles = { lead: 'Dẫn đường', blade: 'Phá trận', cover: 'Hộ vệ' };
export function WorldRuns({ hero: h, frame: f, self, track, send }: AdventureProps) {
  const b = h.journey!.runs!;
  const [kind, select] = useState<Dungeon>(
    f.lobby?.kind ?? (h.quests.includes('kiln') && !h.quests.includes('palace') ? 'palace' : 'kiln'),
  );
  const [difficulty, mode] = useState('0'),
    [role, prefer] = useState('blade'),
    [lang, speak] = useState('vi');
  const saved = ticketFor(h, kind, Date.now()),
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
        <p>Rời ải giữ điểm lưu gần nhất. Đồng đội có thể đánh tiếp.</p>
        <Button onClick={() => send('run:leave')}>Rời ải</Button>
      </>
    );
  if (q)
    return (
      <>
        <p className="settings__label">
          {expeditions[q.kind].name} · {q.hard ? 'Hiểm' : 'Truyện'} · Ải {q.step + 1}
        </p>
        <p>
          {q.search ? 'Tìm thêm người' : 'Chờ sẵn sàng'} · {q.left} giây · {q.language === 'vi' ? 'Tiếng Việt' : 'Tín hiệu'}{' '}
          · {roles[q.role as keyof typeof roles]}
        </p>
        {q.names.map((name, i) => (
          <p key={i}>
            {q.ready[i] ? '◆' : '◇'} {name}
            {i === 0 ? ' · Trưởng nhóm' : ''}
            {q.mine === i ? ' · Bạn' : ''}
          </p>
        ))}
        <p>Miễn phí. Thắng ải có công được {q.hard ? '36 tu vi · 7 tro' : '24 tu vi · 5 tro'} mỗi người.</p>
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
          Điểm lưu bản {hard ? 'Hiểm' : 'Truyện'} · còn {Math.ceil((saved.expires - Date.now()) / 3600000)} giờ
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
      <p>
        Hạ từng thủ lĩnh để lưu {ticketHours} giờ. Giải thế hoặc đánh qua nhiều nhịp nhận{' '}
        {hard ? '36 tu vi · 7 tro' : '24 tu vi · 5 tro'} mỗi ải.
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
          <Choice
            label="Vai trò"
            className="choice--words"
            value={role}
            onChange={prefer}
            options={Object.entries(roles).map(([value, name]) => ({ value, name, content: name }))}
          />
          <Choice
            label="Ngôn ngữ"
            className="choice--words"
            value={lang}
            onChange={speak}
            options={[
              { value: 'vi', content: 'Tiếng Việt', name: 'Tiếng Việt' },
              { value: 'sign', content: 'Tín hiệu', name: 'Tín hiệu' },
            ]}
          />
          <div className="world-row">
            <Button onClick={() => enter('party')}>Mời đội hiện tại</Button>
            <Button onClick={() => enter('seek')}>Tìm người cùng ải</Button>
          </div>
        </>
      )}
      {b.medals.length > 0 && <p>{b.medals.join(' · ')}</p>}
    </>
  );
}
