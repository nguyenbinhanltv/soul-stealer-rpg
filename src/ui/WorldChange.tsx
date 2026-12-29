import { useState } from 'react';
import { serverNow } from '../net/world';
import { previewOf } from '../world/compare';
import { enabled } from '../world/journey';
import { callingOf, changeCalling, changeWait, craftsmen, freeUntil, opened, restDays, type Calling } from '../world/callings';
import { distance, places } from '../world/shore';
import type { AdventureProps } from './WorldAdventure';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm, useAsk } from './parts/Confirm';
import { WorldCompare } from './WorldCompare';

/** Taking up another calling, at the stone. */
export function WorldChange({ hero, self, frame, send, track, busy }: AdventureProps) {
  const now = callingOf(hero),
    wait = changeWait(hero, serverNow());
  const [picked, pick] = useState<Calling>();
  const to = picked ?? now,
    craft = craftsmen[to];
  const shore = frame.area === 'shore',
    atStone = shore && distance(self, places.shrine) <= 8,
    calm = !frame.combat && !frame.dead;
  // What was agreed to ends with a fight, a walk away from the stone and the change itself.
  const [asked, ask, sent] = useAsk(frame, () => [atStone, now], busy);
  return (
    <>
      <p className="settings__label">Đang là {craftsmen[now].name}</p>
      <Choice
        label="Lớp"
        className="choice--words"
        value={to}
        options={opened.map((value) => ({ value, name: craftsmen[value].name, content: craftsmen[value].name }))}
        onChange={(value) => {
          pick(value);
          ask('');
        }}
      />
      <h3 className="display">{craft.name}</h3>
      <p>{craft.line}</p>
      <p>{craft.price}</p>
      <p className="settings__label">
        {craft.way} · HP {craft.health} · Thế {craft.poise}
      </p>
      {wait > 0 ? (
        <p className="world-unmet">Đổi lớp được sau {wait} ngày.</p>
      ) : to === now ? (
        <p>
          Đổi lớp tại bia đá.{' '}
          {hero.xp < freeUntil ? `Dưới ${freeUntil} tu vi đổi tự do.` : `Mỗi ${restDays} ngày đổi được một lần.`}
        </p>
      ) : !calm ? (
        <p className="world-unmet">Hãy rời giao tranh trước.</p>
      ) : !atStone ? (
        <Button primary onClick={() => track(shore ? 'shrine' : 'ferry')}>
          {shore ? 'Ghim bia đá' : 'Ghim đường về bến'}
        </Button>
      ) : asked === to ? (
        <>
          {enabled(hero, 'relics') && <WorldCompare {...previewOf(hero, (copy) => changeCalling(copy, to, serverNow()))} />}
          <Confirm
            label={'Xác nhận · ' + craft.name}
            busy={busy}
            onConfirm={() => {
              sent();
              send('path:class:' + to);
            }}
            onCancel={() => ask('')}
          >
            <p>Giữ nguyên tu vi, tro và món đã rèn. Bộ chiêu và thông thạo lưu riêng cho từng lớp.</p>
            <p>
              {hero.xp < freeUntil
                ? `Dưới ${freeUntil} tu vi đổi lại lúc nào cũng được.`
                : hero.calling
                  ? `Lần đổi kế sau ${restDays} ngày.`
                  : `Lần đầu chọn lớp không tính vào hạn ${restDays} ngày.`}
            </p>
          </Confirm>
        </>
      ) : (
        <Button primary disabled={busy} onClick={() => ask(to)}>
          Làm {craft.name}
        </Button>
      )}
    </>
  );
}
