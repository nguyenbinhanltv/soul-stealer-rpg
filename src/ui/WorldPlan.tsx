import { useMemo, useState } from 'react';
import { visitHunt } from './visit';
import { afield, agenda, sitting } from '../world/agenda';
import { rankSaid } from '../world/progression';
import { lengths } from '../world/road';
import { hunt } from '../world/route';
import { camps } from '../world/shore';
import { serverNow } from '../net/world';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { useT } from '../i18n/useT';
import { carry, heldLength, heldTask } from './road';
import { useWords } from './words';
import type { AdventureProps } from './WorldAdventure';

export function WorldPlan({ hero, first, frame, self, send, track, open }: AdventureProps) {
  const [minutes, choose] = useState(() => heldLength(self.id) ?? '20');
  const t = useT('world'),
    read = useWords(hero);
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
        {read(rankSaid(hero))} · {t('plan.cultivated', { xp: hero.xp })}
      </p>
      <Choice
        label={t('plan.time')}
        className="choice--words"
        options={lengths.map((value) => {
          const name = t('plan.minutes', { n: Number(value) });
          return { value, name, content: name };
        })}
        value={minutes}
        onChange={(value) => {
          carry(self.id, hero, { length: value }, send);
          choose(value);
        }}
      />
      {progress && <p>{read(progress.label)}</p>}
      {steps.map((s) => {
        const field = !s.pin && afield.includes(s.kind),
          here = (s.area ?? 'shore') === frame.area,
          // A camp that rests is still a place to go to. Its pin says when it comes back.
          near = field && here ? hunt(frame, self) || hunt({ camps: camps.map((_, i) => i) }, self) : '',
          pin = s.pin ?? (field ? near || 'ferry' : '');
        return (
          <section key={s.kind} className="world-recipe">
            {s === held && <p className="settings__label">{t('plan.doing')}</p>}
            <h3 className="display">{read(s.title)}</h3>
            <p>
              {read(s.detail)}
              {/* What is in hand may take longer than this sitting, and then its whole time does not belong here. */}
              {s.minutes <= Number(minutes) && ' · ' + t('plan.aboutMinutes', { n: s.minutes })}
            </p>
            <div className="world-row">
              {pin && (
                <Button
                  onClick={() => {
                    take(s.kind);
                    track(here ? pin : 'ferry');
                  }}
                >
                  {!here ? t('plan.pinBoat') : field ? t('plan.pinCamp') : t('plan.pinWay')}
                </Button>
              )}
              {s.page && <Button onClick={() => open(s.page!, s.tab)}>{t('plan.look')}</Button>}
              {s === held && <Button onClick={() => take('')}>{t('plan.later')}</Button>}
            </div>
          </section>
        );
      })}
      <p>{t('plan.aboutTimes')}</p>
    </>
  );
}
