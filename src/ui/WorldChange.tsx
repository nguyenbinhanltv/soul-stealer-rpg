import { useEffect, useState } from 'react';
import { serverNow } from '../net/world';
import { callingOf, changeWait, craftsmen, freeUntil, opened, restDays, type Calling } from '../world/callings';
import { distance, places } from '../world/shore';
import type { AdventureProps } from './WorldAdventure';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm } from './parts/Confirm';

/** Taking up another calling, at the stone. */
export function WorldChange({ hero, self, frame, send, track, busy }: AdventureProps) {
  const now = callingOf(hero),
    wait = changeWait(hero, serverNow());
  const [picked, pick] = useState<Calling>();
  const [asked, ask] = useState(false);
  const to = picked ?? now,
    craft = craftsmen[to];
  const shore = frame.area === 'shore',
    atStone = shore && distance(self, places.shrine) <= 8,
    calm = !frame.combat && !frame.dead;
  // What was agreed to ends with a fight, a walk away from the stone and the change itself.
  useEffect(() => ask(false), [calm, atStone, now]);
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
          ask(false);
        }}
      />
      <h3 className="display">{craft.name}</h3>
      <p>{craft.line}</p>
      <p>{craft.price}</p>
      <p className="settings__label">
        {craft.way} · HP {craft.health} · Thế {craft.poise}
      </p>
      {wait > 0 ? (
        <p>Đổi lớp được sau {wait} ngày.</p>
      ) : to === now ? (
        <p>
          Đổi lớp tại bia đá.{' '}
          {hero.xp < freeUntil ? `Dưới ${freeUntil} tu vi đổi tự do.` : `Mỗi ${restDays} ngày đổi được một lần.`}
        </p>
      ) : !calm ? (
        <p>Hãy rời giao tranh trước.</p>
      ) : !atStone ? (
        <Button primary onClick={() => track(shore ? 'shrine' : 'ferry')}>
          {shore ? 'Ghim bia đá' : 'Ghim đường về bến'}
        </Button>
      ) : asked ? (
        <Confirm label="Xác nhận" busy={busy} onConfirm={() => send('path:class:' + to)} onCancel={() => ask(false)}>
          <p>Giữ nguyên tu vi, tro và món đã rèn. Bộ chiêu và thông thạo lưu riêng cho từng lớp.</p>
          <p>
            {hero.xp < freeUntil
              ? `Dưới ${freeUntil} tu vi đổi lại lúc nào cũng được.`
              : hero.calling
                ? `Lần đổi kế sau ${restDays} ngày.`
                : `Lần đầu chọn lớp không tính vào hạn ${restDays} ngày.`}
          </p>
        </Confirm>
      ) : (
        <Button primary disabled={busy} onClick={() => ask(true)}>
          Làm {craft.name}
        </Button>
      )}
    </>
  );
}
