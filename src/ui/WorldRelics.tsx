import { useEffect, useState } from 'react';
import { useT } from '../i18n/useT';
import { resolveHero, type Hero } from '../world/build';
import { previewRelic } from '../world/compare';
import {
  deedDone,
  deeds,
  firstSet,
  forestNeed,
  lordName,
  lordNumber,
  lordOf,
  lords,
  owned,
  picks,
  relicIds,
  relics,
  treasureOf,
  waitingSouls,
  wornRelics,
  type Deed,
  type Relic,
} from '../world/relics';
import { expeditions, type Fight } from '../world/runs';
import { distance, places } from '../world/shore';
import { voiceOf } from '../world/voice';
import { Button } from './parts/Button';
import { Confirm } from './parts/Confirm';
import { Mark } from './parts/Mark';
import { WorldCompare } from './WorldCompare';
import type { AdventureProps } from './WorldAdventure';

const treasures = relicIds.filter((id) => relics[id].lord !== undefined);
const home = (lord: number) => Object.values(expeditions).find(({ fights }) => (fights as Fight[]).includes(lordOf(lord)!))!.name;

/** The robe and the jade of the set in use, the first set to choose from, what the lords left and their souls. `tab` names
 * the lord who was beaten a moment ago, as `lord:0`. */
export function WorldRelics({ hero: h, frame, self, send, track, busy, tab }: AdventureProps) {
  const t = useT('world');
  const [offer, ask] = useState<{ command: string; version: number }>();
  const forge = frame.area === 'shore' && distance(self, places.forge) <= 12,
    calm = !frame.combat && !frame.dead && !frame.run,
    ready = forge && calm;
  const stands = offer && ready && offer.version === h.version;
  useEffect(() => {
    if (offer && !stands) ask(undefined);
  }, [offer, stands]);
  if (stands) return <Offer hero={h} command={offer.command} busy={busy} close={() => ask(undefined)} send={send} />;

  const v = voiceOf(h),
    worn = wornRelics(h),
    mine = owned(h),
    left = picks(h),
    souls = waitingSouls(h),
    taken = h.journey!.relics!.taken,
    told = /^lord:(\d)$/.exec(tab ?? '')?.[1],
    fresh = told && lordOf(+told) ? told : undefined;
  const offerFor = (command: string, name: string) => (
    <Button disabled={busy} onClick={() => ask({ command, version: h.version })}>
      {name}
    </Button>
  );
  const deed = (d: Deed) =>
    d === 'forest'
      ? t('relics.forest', { need: forestNeed, done: h.journey!.relics!.forest })
      : d === 'gate'
        ? t('relics.gate')
        : t('relics.clear', { place: expeditions[d].name });
  const piece = (id: Relic, missing?: string) => {
    const { place } = relics[id],
      on = worn[place] === id;
    return (
      <div className="world-recipe" key={id} data-selected={on || undefined}>
        <p>
          <b>{t(`relics.${id}`)}</b>
          {on && ' · ' + t('relics.worn')}
        </p>
        <p>{v(t(`relics.${id}Rule`))}</p>
        {missing && <p className="world-unmet">{missing}</p>}
        {ready && mine.includes(id) && (on ? offerFor('off:' + place, t('relics.off')) : offerFor('wear:' + id, t('relics.wear')))}
        {ready && firstSet.includes(id) && !mine.includes(id) && left > 0 && offerFor('take:' + id, t('relics.pick'))}
      </div>
    );
  };
  const soul = (lord: number) => (
    <div className="world-recipe" key={lord}>
      <p>
        <b>{t('relics.soul', { lord: lordName(lord) })}</b>
        {taken.includes(lord) && ' · ' + t('relics.absorbed')}
      </p>
      {souls.includes(lord) ? (
        calm && (
          <Button primary disabled={busy} onClick={() => send('path:relic:soul:' + lord)}>
            {t('relics.absorb')}
          </Button>
        )
      ) : (
        !taken.includes(lord) && <p className="world-unmet">{t('relics.beat', { lord: lordName(lord), place: home(lord) })}</p>
      )}
    </div>
  );
  return (
    <>
      <p className="settings__label">{t('relics.setOf', { n: h.active + 1 })}</p>
      {(['robe', 'jade'] as const).map((place) => (
        <p key={place}>
          {worn[place] ? <b>{t(`relics.${worn[place]}`)}</b> : t(`relics.${place}`) + ' · ' + t('relics.none')}
        </p>
      ))}
      {!calm ? (
        <p className="world-unmet">{t('relics.fighting')}</p>
      ) : (
        !forge && (
          <div className="world-row">
            <p className="world-unmet">{t('relics.forge')}</p>
            <Button onClick={() => track(frame.area === 'shore' ? 'forge' : 'ferry')}>{t('relics.pin')}</Button>
          </div>
        )
      )}
      {fresh && (
        <>
          <h3 className="display">{t('relics.leaves', { lord: lordName(+fresh) })}</h3>
          {piece(treasureOf(+fresh))}
          {!mine.includes(treasureOf(+fresh)) || worn[relics[treasureOf(+fresh)].place] === treasureOf(+fresh) ? null : (
            <WorldCompare {...previewRelic(h, 'wear:' + treasureOf(+fresh))} workshop />
          )}
          {soul(+fresh)}
        </>
      )}
      <h3 className="display">{t('relics.souls')}</h3>
      <p>{t('relics.soulsNote')}</p>
      <p>{t('relics.count', { n: taken.length, all: lords })}</p>
      {Array.from({ length: lords }, (_, lord) => lord).filter((lord) => String(lord) !== fresh).map(soul)}
      <h3 className="display">{t('relics.first')}</h3>
      <p>{t('relics.firstNote')}</p>
      {deeds.map((d) => (
        <p key={d}>
          <Mark of={deedDone(h, d) ? 'done' : 'hollow'} says={deedDone(h, d) ? t('relics.done') : undefined} /> {deed(d)}
        </p>
      ))}
      {left > 0 && <p>{t('relics.picks', { n: left })}</p>}
      {firstSet.map((id) => piece(id))}
      <h3 className="display">{t('relics.treasures')}</h3>
      <p>{t('relics.treasuresNote')}</p>
      {treasures
        .map((id) => [id, lordNumber[relics[id].lord!]] as const)
        .filter(([, lord]) => String(lord) !== fresh)
        .map(([id, lord]) => {
          return piece(id, mine.includes(id) ? undefined : t('relics.beat', { lord: lordName(lord), place: home(lord) }));
        })}
      <p>{t('relics.bound')}</p>
    </>
  );
}

function Offer({ hero, command, busy, close, send }: { hero: Hero; command: string; busy?: boolean; close(): void; send(s: string): void }) {
  const t = useT('world'),
    [op, id] = command.split(':'),
    { before, after } = previewRelic(hero, command),
    piece = op === 'off' ? wornRelics(hero)[id as 'robe' | 'jade'] : (id as Relic),
    title = [op === 'off' && t('relics.off'), t(`relics.${piece ?? 'none'}`)].filter(Boolean).join(' · ');
  return (
    <>
      <p className="settings__label">{t('relics.preview')}</p>
      <h3 className="display">{title}</h3>
      <WorldCompare before={before} after={after} />
      <Confirm
        label={t('relics.confirm')}
        busy={busy}
        onConfirm={() => {
          close();
          send('path:relic:' + command);
        }}
        onCancel={close}
      >
        <p>{title}</p>
      </Confirm>
    </>
  );
}

export type Taken = { lord: number; from: number; to: number };
/** The soul that was taken in between two looks at the same fighter. */
export function takenBetween(before: Hero | undefined, after: Hero): Taken | undefined {
  const old = before?.journey?.relics?.taken,
    lord = old && after.journey?.relics?.taken.find((n) => !old.includes(n));
  return lord === undefined ? undefined : { lord, from: resolveHero(before!).max, to: resolveHero(after).max };
}
/** The lord who fell between two looks at the same fighter. */
export function wonBetween(before: Hero | undefined, after: Hero) {
  const old = before?.journey?.relics?.won;
  return old && after.journey?.relics?.won.find((n) => !old.includes(n));
}

/** Seconds that the scene lasts when nobody skips it. */
const lasts = 4;
/** A soul goes into the one who beat its lord. He can move all the while, and a blow or a key ends it. */
export function SoulScene({ taken, close }: { taken: Taken; close(): void }) {
  const t = useT('world');
  useEffect(() => {
    const timer = setTimeout(close, lasts * 1000);
    return () => clearTimeout(timer);
  }, [taken]);
  return (
    <section className="hub-soul" role="status" style={{ animationDuration: lasts + 's' }}>
      <svg viewBox="-100 -100 200 200" aria-hidden="true">
        {[92, 70, 48].map((r) => (
          <circle key={r} r={r} pathLength={1} />
        ))}
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d="M0-96V-60" pathLength={1} transform={`rotate(${i * 30})`} />
        ))}
        <circle className="hub-soul__heart" r={16} />
      </svg>
      <h2 className="display">{t('relics.soul', { lord: lordName(taken.lord) })}</h2>
      <p>{t('relics.health', { from: taken.from, to: taken.to })}</p>
      <Button onClick={close}>{t('relics.skip')}</Button>
    </section>
  );
}
