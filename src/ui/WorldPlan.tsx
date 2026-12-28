import { voiceOf } from '../world/voice';
import { useMemo, useState } from 'react';
import { visitHunt } from './visit';
import { afield, agenda, sitting } from '../world/agenda';
import { profile, xpText } from '../world/progression';
import { lengths } from '../world/road';
import { hunt } from '../world/route';
import { camps } from '../world/shore';
import { serverNow } from '../net/world';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { carry, heldLength, heldTask } from './road';
import type { AdventureProps } from './WorldAdventure';

export function WorldPlan({ hero, first, frame, self, send, track, open }: AdventureProps) {
  const [minutes, choose] = useState(() => heldLength(self.id) ?? '20');
  const rank = profile(hero)!,
    v = voiceOf(hero);
  const [task, hold] = useState(() => heldTask(self.id));
  const take = (kind: string) => {
    carry(self.id, hero, { task: kind }, send);
    hold(kind);
  };
  const progress = useMemo(() => minutes === '10' ? visitHunt(first, hero) : undefined, [minutes, first, hero]);
  const now = serverNow(),
    plan = sitting(hero, Number(minutes), now);
  // What was begun stays on top, also on a day when the plan would leave it for another visit.
  const held = plan.find((s) => s.kind === task) ?? agenda(hero, now).find((s) => s.kind === task);
  const steps = held ? [held, ...plan.filter((s) => s.kind !== task)] : plan;
  return (
    <>
      <p className="settings__label">
        {v(rank.title)} · {xpText(hero.xp)} tu vi
      </p>
      <Choice
        label="Thời gian chơi"
        className="choice--words"
        options={lengths.map((value) => ({ value, name: value + ' phút', content: value + ' phút' }))}
        value={minutes}
        onChange={(value) => {
          carry(self.id, hero, { length: value }, send);
          choose(value);
        }}
      />
      {progress && <p>{progress.label}</p>}
      {steps.map((s) => {
        const field = !s.pin && afield.includes(s.kind),
          here = (s.area ?? 'shore') === frame.area,
          // A camp that rests is still a place to go to. Its pin says when it comes back.
          near = field && here ? hunt(frame, self) || hunt({ camps: camps.map((_, i) => i) }, self) : '',
          pin = s.pin ?? (field ? near || 'ferry' : '');
        return (
          <section key={s.kind} className="world-recipe">
            {s === held && <p className="settings__label">Đang làm</p>}
            <h3 className="display">{v(s.title)}</h3>
            <p>
              {v(s.detail)}
              {/* What is in hand may take longer than this sitting, and then its whole time does not belong here. */}
              {s.minutes <= Number(minutes) && ' · khoảng ' + s.minutes + ' phút'}
            </p>
            <div className="world-row">
              {pin && (
                <Button
                  onClick={() => {
                    take(s.kind);
                    track(here ? pin : 'ferry');
                  }}
                >
                  {!here ? 'Ghim thuyền' : field ? 'Ghim bãi gần' : 'Ghim đường'}
                </Button>
              )}
              {s.page && <Button onClick={() => open(s.page!, s.tab)}>Xem</Button>}
              {s === held && <Button onClick={() => take('')}>Để sau</Button>}
            </div>
          </section>
        );
      })}
      <p>Thời gian ước theo tốc độ săn một mình. Nghỉ giữa chừng vẫn giữ phần đã làm.</p>
    </>
  );
}
