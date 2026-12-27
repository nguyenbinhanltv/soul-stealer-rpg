import { useState } from 'react';
import { sitting } from '../world/agenda';
import { profile, xpText } from '../world/progression';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import type { AdventureProps } from './WorldAdventure';

const lengths = ['10', '20', '40', '60'];
// Kept while the page is open, so coming back from a lesson shows the same sitting.
let last = '20';
export function WorldPlan({ hero, frame, track, open }: AdventureProps) {
  const [minutes, choose] = useState(last);
  const rank = profile(hero)!;
  const steps = sitting(hero, Number(minutes), Date.now());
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
          last = value;
          choose(value);
        }}
      />
      {steps.map((s) => {
        const here = (s.area ?? 'shore') === frame.area;
        return (
          <section key={s.kind} className="world-recipe">
            <h3 className="display">{s.title}</h3>
            <p>
              {s.detail} · khoảng {s.minutes} phút
            </p>
            <div className="world-row">
              {s.pin && (
                <Button onClick={() => track(here ? s.pin! : 'ferry')}>{here ? 'Ghim đường' : 'Ghim thuyền'}</Button>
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
