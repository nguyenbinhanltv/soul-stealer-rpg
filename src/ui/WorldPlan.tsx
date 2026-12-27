import { useState } from 'react';
import { afield, sitting } from '../world/agenda';
import { profile, xpText } from '../world/progression';
import { hunt } from '../world/route';
import { serverNow } from '../net/world';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { recall, remember } from './remember';
import type { AdventureProps } from './WorldAdventure';

const lengths = ['10', '20', '40', '60'];
export function WorldPlan({ hero, frame, self, track, open }: AdventureProps) {
  const [minutes, choose] = useState(() => lengths.find((n) => n === recall('sitting')) ?? '20');
  const rank = profile(hero)!;
  const steps = sitting(hero, Number(minutes), serverNow());
  return (
    <>
      <p className="settings__label">
        {rank.title} · {xpText(hero.xp)} tu vi
      </p>
      <Choice
        label="Thời gian chơi"
        className="choice--words"
        options={lengths.map((value) => ({ value, name: value + ' phút', content: value + ' phút' }))}
        value={minutes}
        onChange={(value) => {
          remember('sitting', value);
          choose(value);
        }}
      />
      {steps.map((s) => {
        const field = !s.pin && afield.includes(s.kind),
          pin = s.pin ?? (field ? hunt(frame, self) : ''),
          here = field || (s.area ?? 'shore') === frame.area;
        return (
          <section key={s.kind} className="world-recipe">
            <h3 className="display">{s.title}</h3>
            <p>
              {s.detail} · khoảng {s.minutes} phút
            </p>
            <div className="world-row">
              {pin && (
                <Button onClick={() => track(here ? pin : 'ferry')}>
                  {field ? 'Ghim bãi gần' : here ? 'Ghim đường' : 'Ghim thuyền'}
                </Button>
              )}
              {s.page && <Button onClick={() => open(s.page!)}>Xem</Button>}
            </div>
          </section>
        );
      })}
      <p>Thời gian ước theo tốc độ săn một mình. Nghỉ giữa chừng vẫn giữ phần đã làm.</p>
    </>
  );
}
