import { useEffect, useState } from 'react';
import { combatMarks, doors, fought, grounds, meterSaid, nextStage, profile, realms, xpText, type Door } from '../world/progression';
import { drills, repeat, type Beat, type Round } from '../world/realmTrials';
import { hunt } from '../world/route';
import { say, thing } from '../world/say';
import { distance, marks, places } from '../world/shore';
import type { AdventureProps } from './WorldAdventure';
import { Meter } from './parts/Meter';
import { Button } from './parts/Button';
import { Confirm } from './parts/Confirm';
import { Mark } from './parts/Mark';
import { useWords } from './words';

type Say = (text: string) => string;
/** One question at the dummy. The real lesson and its repetition look the same. */
type Asked = {
  beat: Beat;
  stage: number;
  wrong?: boolean;
  busy?: boolean;
  /** The words of whoever is asked. */
  say: Say;
  answer: (i: number) => void;
};
function Exercise({ beat, stage, wrong, busy, say, answer }: Asked) {
  return (
    <>
      <p className="settings__label">Tập từng bước · Nhịp {stage + 1}</p>
      <p>{say(beat[0])}</p>
      {wrong && <p className="world-alert">{say(beat[3])}</p>}
      <div className="world-row" key={beat[0]}>
        {beat[1].map((label, i) => (
          <Button key={label} disabled={busy} onClick={() => answer(i)}>
            {say(label)}
          </Button>
        ))}
      </div>
    </>
  );
}
/** A form that has been passed, once more. It lives on this page alone and asks nothing of the server. */
export function Review({ door, passed, say }: { door: Door; passed: number; say: Say }) {
  const [at, move] = useState<Round>();
  const beat = at && drills[door][at.form][at.stage];
  return (
    <>
      <p>Làm lại thế đã qua tại hình nhân. Sổ, ải và phần thưởng giữ nguyên.</p>
      <div className="world-row">
        {drills[door].slice(0, passed).map((_, form) => (
          <Button key={form} aria-pressed={at?.form === form} onClick={() => move({ form, stage: 0 })}>
            Ôn thế {form + 1}
          </Button>
        ))}
      </div>
      {beat ? (
        <Exercise
          beat={beat}
          stage={at.stage}
          wrong={at.wrong}
          say={say}
          answer={(i) => move(repeat(door, at, i))}
        />
      ) : (
        at && <p role="status">Đã ôn xong thế {at.form + 1}.</p>
      )}
    </>
  );
}
/** Where the last form of a door was done, for books that kept it. */
export function placeOf(place?: string) {
  const [area, id] = place?.split('/') ?? [];
  const all = area === 'shore' || area === 'lake' ? marks(area) : {};
  return Object.hasOwn(all, id) ? all[id].label : '';
}

export function WorldRealm({ hero, self, frame, send, track, open, busy }: AdventureProps) {
  const now = profile(hero)!,
    v = useWords(hero);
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
  const proven = combatMarks(book, door.id);
  const place = placeOf(trial.place);
  // The dummy opens the door. What it taught can still be done in the open, form by form.
  const form = ready ? door.hints.findIndex((_, i) => !fought(book, door.id, i)) : step;
  const kind = grounds[door.id][form];
  const field = shore
    ? { lure: 'camp5', reply: hunt(frame, self), light: 'ferry', '': '' }[kind ?? '']
    : kind === 'light'
      ? 'shrine'
      : '';
  const canAct = !frame.combat && !frame.dead;
  // A fight or a walk away from the stone ends what the first tap agreed to.
  useEffect(() => confirm(''), [canAct, atStone]);
  return (
    <>
      <p className="settings__label">
        {hero.name} · {xpText(hero.xp)} tu vi
      </p>
      <h3 className="display">{v(now.title)}</h3>
      <Meter label="Tu vi" value={now.ratio} text={v(meterSaid(now))} className="meter--thin" />
      <p>
        {now.waiting
          ? 'Đã giữ ' + xpText(now.held) + ' tu vi vượt cửa. Vẫn tích tiếp khi đi săn.'
          : v(meterSaid(now)) + ' · Còn ' + xpText(now.remaining) + ' tới ' + v(nextStage(now))}
      </p>
      <p className="settings__label">
        {selected < book.passed ? 'Ôn lại' : 'Ải ' + (selected + 1) + ' / 3'} · {xpText(door.xp)} tu vi
      </p>
      <h3 className="display">
        {v(thing(door.id))} · {step}/{door.hints.length}
      </h3>
      {ready ? (
        <p>Đã qua bài · {trial.steps.map((m) => (m === 'lesson' ? 'Hình nhân' : 'Thực chiến')).join(' · ')}</p>
      ) : (
        <p>{v(say(door.hints[step]))}</p>
      )}
      <p className="settings__label">
        Thực chiến {proven.done}/{proven.need}
      </p>
      {ready && form >= 0 && <p>{v(say(door.hints[form]))}</p>}
      {field && canAct && <Button onClick={() => track(field)}>Ghim {marks(frame.area)[field].label}</Button>}
      {trial.at && (
        <p>
          Đã phá cảnh bằng bộ {(trial.set ?? 0) + 1} · {new Date(trial.at).toLocaleDateString('vi-VN')}
          {place && ' · Thế cuối ở ' + place}
        </p>
      )}
      {book.inherited >= door.xp && <p>Đã giữ cảnh từ nhân vật cũ. Có thể hoàn thành bài để ghi dấu thực chiến.</p>}
      {!canAct ? (
        <p className="world-unmet">Hãy rời giao tranh trước.</p>
      ) : gate && ready && atStone ? (
        ask === door.id ? (
          <Confirm
            label="Xác nhận"
            busy={busy}
            onConfirm={() => {
              choose(undefined);
              send('path:door:' + door.id);
            }}
            onCancel={() => confirm('')}
          >
            <p>
              Vào {v(realms[3 * (selected + 1)][0])} · Giữ đủ {xpText(hero.xp)} tu vi, không tốn tro.
            </p>
          </Confirm>
        ) : (
          <Button primary disabled={busy} onClick={() => confirm(door.id)}>
            Phá cảnh
          </Button>
        )
      ) : !shore && (!ready || gate) ? (
        <Button onClick={() => track('ferry')}>Ghim đường về bến</Button>
      ) : !ready && atDummy && lesson ? (
        <Exercise
          beat={lesson}
          stage={trial.stage}
          wrong={trial.wrong}
          busy={busy}
          say={v}
          answer={(i) => send(['path', 'lesson', door.id, step, trial.stage, i].join(':'))}
        />
      ) : !ready ? (
        <div className="world-row">
          <Button primary onClick={() => track('dummy')}>
            Ghim hình nhân
          </Button>
        </div>
      ) : gate ? (
        <Button primary onClick={() => track('shrine')}>
          Ghim bia đá
        </Button>
      ) : (
        selected === book.passed && (
          <p className="world-unmet">Còn {xpText(door.xp - hero.xp)} tu vi để phá cảnh tại bia đá.</p>
        )
      )}
      {step > 0 && canAct && shore && (
        <>
          <h3 className="display">Ôn lại {v(thing(door.id))}</h3>
          {atDummy ? (
            <Review key={door.id} door={door.id} passed={step} say={v} />
          ) : (
            <>
              <p className="world-unmet">Ôn được khi đứng cạnh hình nhân.</p>
              {ready && (
                <div className="world-row">
                  <Button onClick={() => track('dummy')}>Ghim hình nhân</Button>
                </div>
              )}
            </>
          )}
        </>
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
                  {v(thing(d.id))}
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
            <Mark of={rank === now.rank ? 'full' : rank < now.rank ? 'done' : 'hollow'} />{' '}
            {v(name)}
          </span>
          <span>{xpText(xp)}</span>
        </div>
      ))}
    </>
  );
}
