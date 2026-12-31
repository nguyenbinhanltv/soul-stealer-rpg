import { useState } from 'react';
import { serverNow } from '../net/world';
import { previewOf } from '../world/compare';
import { enabled } from '../world/journey';
import { callingOf, changeCalling, changeWait, craftsmen, freeUntil, opened, restDays, type Calling } from '../world/callings';
import { bodyOf } from '../world/bodies';
import { distance, places } from '../world/shore';
import type { AdventureProps } from './WorldAdventure';
import { useLines } from './words';
import { flags } from '../flags';
import { BodyChoice } from './parts/BodyChoice';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Confirm, useAsk } from './parts/Confirm';
import { WorldCompare } from './WorldCompare';

/** Taking up another calling, at the stone. */
export function WorldChange({ hero, self, frame, send, track, busy }: AdventureProps) {
  const t = useLines(hero),
    named = (id: Calling) => t(`glossary.${id}`);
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
      {flags.figures && (
        <>
          <p className="settings__label">{t('glossary.figure')}</p>
          <BodyChoice t={t} value={bodyOf(now, hero.body)} onChange={(body) => !busy && send('path:body:' + body)} />
          <p>{t('entry.bodyFree')}</p>
        </>
      )}
      <p className="settings__label">{t('entry.now', { calling: named(now) })}</p>
      <Choice
        label={t('glossary.calling')}
        className="choice--words"
        value={to}
        options={opened.map((value) => ({ value, name: named(value), content: named(value) }))}
        onChange={(value) => {
          pick(value);
          ask('');
        }}
      />
      <h3 className="display">{named(to)}</h3>
      <p>{t(`way.${to}Line`)}</p>
      <p>{t(`way.${to}Price`)}</p>
      <p className="settings__label">
        {t(`glossary.${craft.way}Way`)} · HP {craft.health} · {t('glossary.poise')} {craft.poise}
      </p>
      {wait > 0 ? (
        <p className="world-unmet">{t('entry.changeIn', { n: wait })}</p>
      ) : to === now ? (
        <p>
          {hero.xp < freeUntil
            ? t('entry.changeFree', { under: String(freeUntil) })
            : t('entry.changeEvery', { n: restDays })}
        </p>
      ) : !calm ? (
        <p className="world-unmet">{t('relics.fighting')}</p>
      ) : !atStone ? (
        <Button primary onClick={() => track(shore ? 'shrine' : 'ferry')}>
          {t(shore ? 'way.pinStone' : 'way.pinHome')}
        </Button>
      ) : asked === to ? (
        <>
          {enabled(hero, 'relics') && <WorldCompare {...previewOf(hero, (copy) => changeCalling(copy, to, serverNow()))} />}
          <Confirm
            label={t('entry.confirmClass', { calling: named(to) })}
            busy={busy}
            onConfirm={() => {
              sent();
              send('path:class:' + to);
            }}
            onCancel={() => ask('')}
          >
            <p>{t('entry.changeKeeps')}</p>
            <p>
              {hero.xp < freeUntil
                ? t('entry.backFree', { under: String(freeUntil) })
                : hero.calling
                  ? t('entry.backLater', { n: restDays })
                  : t('entry.firstChoice', { n: restDays })}
            </p>
          </Confirm>
        </>
      ) : (
        <Button primary disabled={busy} onClick={() => ask(to)}>
          {t('entry.become', { calling: named(to) })}
        </Button>
      )}
    </>
  );
}
