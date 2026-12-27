import { useState } from 'react';
import { doors, profile, realms, xpText } from '../world/progression';
import { drills } from '../world/realmTrials';
import { distance, places } from '../world/shore';
import type { AdventureProps } from './WorldAdventure';
import { Meter } from './parts/Meter';
import { Button } from './parts/Button';

export function WorldRealm({ hero, self, frame, send, track, open }: AdventureProps) {
  const now = profile(hero)!;
  const book = hero.journey!.book;
  const [picked, choose] = useState<number>();
  const [ask, confirm] = useState('');
  const selected = picked ?? Math.min(book.passed, doors.length - 1);
  const door = doors[selected];
  const trial = book.trials[door.id];
  const step = trial.steps.length;
  const ready = step === door.hints.length;
  const lesson = drills[door.id][step]?.[trial.stage];
  const shore = frame.area === 'shore';
  const atStone = shore && distance(self, places.shrine) <= 8;
  const atDummy = shore && distance(self, places.dummy) <= 3;
  const gate = selected === book.passed && now.waiting;
  const canAct = !frame.combat && !frame.dead;
  return (
    <>
      <p className="settings__label">
        {hero.name} · {xpText(hero.xp)} tu vi
      </p>
      <h3 className="display">{now.title}</h3>
      <Meter label="Tu vi" value={now.ratio} text={now.meter} className="meter--thin" />
      <p>
        {now.waiting
          ? 'Đã giữ ' + xpText(now.held) + ' tu vi vượt cửa. Vẫn tích tiếp khi đi săn.'
          : now.meter + ' · Còn ' + xpText(now.remaining) + ' tới ' + now.next}
      </p>
      <p className="settings__label">
        {selected < book.passed ? 'Ôn lại' : 'Ải ' + (selected + 1) + ' / 3'} · {xpText(door.xp)} tu vi
      </p>
      <h3 className="display">
        {door.name} · {step}/{door.hints.length}
      </h3>
      {ready ? (
        <p>Đã qua bài · {trial.steps.map((m) => (m === 'lesson' ? 'Hình nhân' : 'Thực chiến')).join(' · ')}</p>
      ) : (
        <p>{door.hints[step]}</p>
      )}
      {trial.at && (
        <p>
          Đã phá cảnh bằng bộ {(trial.set ?? 0) + 1} · {new Date(trial.at).toLocaleDateString('vi-VN')}
        </p>
      )}
      {book.inherited >= door.xp && <p>Đã giữ cảnh từ nhân vật cũ. Có thể hoàn thành bài để ghi dấu thực chiến.</p>}
      {!canAct ? (
        <p>Hãy rời giao tranh trước.</p>
      ) : gate && ready && atStone ? (
        ask === door.id ? (
          <>
            <p>
              Vào {realms[3 * (selected + 1)][0]} · Giữ đủ {xpText(hero.xp)} tu vi, không tốn tro.
            </p>
            <div className="world-row">
              <Button
                primary
                onClick={() => {
                  confirm('');
                  choose(undefined);
                  send('path:door:' + door.id);
                }}
              >
                Xác nhận
              </Button>
              <Button onClick={() => confirm('')}>Để sau</Button>
            </div>
          </>
        ) : (
          <Button primary onClick={() => confirm(door.id)}>
            Phá cảnh
          </Button>
        )
      ) : !shore && (!ready || gate) ? (
        <Button onClick={() => track('ferry')}>Ghim đường về bến</Button>
      ) : !ready && atDummy && lesson ? (
        <>
          <p className="settings__label">Tập từng bước · Nhịp {trial.stage + 1}</p>
          <p>{lesson[0]}</p>
          {trial.wrong && <p className="world-alert">{lesson[3]}</p>}
          <div className="world-row" key={door.id + step + ':' + trial.stage}>
            {lesson[1].map((label, i) => (
              <Button key={label} onClick={() => send(['path', 'lesson', door.id, step, trial.stage, i].join(':'))}>
                {label}
              </Button>
            ))}
          </div>
        </>
      ) : !ready ? (
        <div className="world-row">
          <Button primary onClick={() => track('dummy')}>
            Ghim hình nhân
          </Button>
          {door.id === 'bamboo' && <Button onClick={() => track('camp5')}>Ghim Bãi trúc 6</Button>}
        </div>
      ) : gate ? (
        <Button primary onClick={() => track('shrine')}>
          Ghim bia đá
        </Button>
      ) : (
        selected === book.passed && <p>Còn {xpText(door.xp - hero.xp)} tu vi để phá cảnh tại bia đá.</p>
      )}
      {book.passed > 0 && (
        <div className="world-row">
          {doors.map(
            (d, i) =>
              i <= book.passed && (
                <Button
                  key={d.id}
                  aria-pressed={selected === i}
                  onClick={() => {
                    choose(i);
                    confirm('');
                  }}
                >
                  {d.name}
                </Button>
              ),
          )}
        </div>
      )}
      <Button onClick={() => open('merits')}>Dấu ghi công</Button>
      <h3 className="display">Đường tu</h3>
      <p>
        Tu vi tính từ toàn bộ XP đã kiếm. Mỗi ải cho phép tập trước tại hình nhân. Làm lại miễn phí, giữ từng thế đã qua.
      </p>
      {realms.map(([name, xp], rank) => (
        <div key={name} className="world-row world-recipe world-milestone">
          <span className={rank === now.rank ? 'display-italic' : ''}>
            {rank === now.rank ? '◆ ' : rank < now.rank ? '✓ ' : '◇ '}
            {name}
          </span>
          <span>{xpText(xp)}</span>
        </div>
      ))}
    </>
  );
}
