import { trailHint } from '../world/huntingGrounds';
import { animals, onRoad } from '../world/animals';
import { artOn, equippedArt, ownPaths, reason, tier, trained, wardActions } from '../world/arts';
import { canWork, deposits, nodesAt, pinnedPoints, restOf } from '../world/workshop';
import { drills } from './trial';
import { serverNow } from '../net/world';
import type { Page } from './WorldAdventure';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import { charmName, gearCost, labels, losses, previewCraft, sets, weaponName } from '../world/compare';
import { Confirm } from './parts/Confirm';
import { WorldCompare } from './WorldCompare';
import { Mark } from './parts/Mark';
import type { PlainKey } from '../i18n';
import { useT } from '../i18n/useT';
import { picks, waitingSouls } from '../world/relics';
import {
  canGreet,
  craft,
  canSpread,
  emptyBag,
  patterns,
  patternSaid,
  pouchSize,
  current,
  guideWeek,
  families,
  level,
  presetCount,
  recipes,
  resolveHero,
  strength,
  thresholds,
  type Hero,
  type Recipe,
} from '../world/build';
import { routeTo } from '../world/navigation';
import { PLAYER } from '../game/config';
import { Atlas } from './WorldAtlas';
import { RiftLine } from './WorldRift';
import { atTower, bellRoad, boardingRadius, bruteCamp, camps, distance, marks, places } from '../world/shore';
import { campStatus, hunt, progressHint, quest, wardenStatus } from '../world/route';
import type { Frame, Pose, Reply, Signal } from '../world/protocol';

const visitor = (chapter: number) => say(`chronicle.visitor${chapter}` as 'chronicle.visitor0');
type Props = { hero: Hero; frame: Frame; self: Pose; send: (s: string) => void };
export type Team = Extract<Reply, { op: 'team' }>;

import { enabled } from '../world/journey';
import { gives } from '../world/agenda';
import { hasStature, profile, rankSaid } from '../world/progression';
import { joined, say, spot, textOf, thing, type PlainCode, type Said, type Saying } from '../world/say';
import { GAP, Within } from './parts/Within';
import { number, opening, placeIn, standingOf, useLines, useWords, whyNot } from './words';
import { gateIsOpen } from './worldTower';
import { within } from '../world/hub';
import { journal, meet, storyGoal, storyPin, toStop } from '../world/story';
/** What is done at a landmark, for whoever has pinned it. */
const purpose: Record<string, string[]> = {
  forge: ['open', 'workshop', 'professions'],
  dock: ['market', 'runs', 'hunts'],
  dummy: ['train:weapon:wide', 'train:charm:light', 'train', 'realm', 'arts', 'teaching'],
  shrine: ['shrine', 'lake', 'realm'],
  bridge: ['bridge', 'bridge-home'],
  grove: ['bamboo'],
  ferry: ['ferry', 'travel'],
  boss: ['summon'],
  contest: ['versus'],
};
/** At the pin its errand comes first and stands on the button. The rest keeps its order. */
export function forPin(list: [string, Saying][], pin: string, { hero: h, frame, self }: Omit<Props, 'send'>) {
  const place = marks(frame.area)[pin];
  if (!place || distance(self, place) > 18) return list;
  const wanted =
    (enabled(h, 'story') && storyPin(h)?.id === pin && list.find(([id]) => id === 'story')) ||
    list.find(([id]) => purpose[pin]?.includes(id)) ||
    (deposits.some((d) => d.id === pin) && list.find(([id]) => id.startsWith('path:shop:gather:')));
  return wanted ? [wanted, ...list.filter((a) => a !== wanted)] : list;
}
export function localActions({ hero: h, frame: f, self: p }: Omit<Props, 'send'>) {
  const list: [string, Saying][] = [];
  // A point that rests says for how long, behind everything that can be done now.
  let resting: [string, Saying] | undefined;
  const near = (id: string, r = 6) => distance(p, marks(f.area)[id]) < r;
  if (f.area === 'shore') {
    if (near('forge', 12)) list.push(['open', thing('shore-forge')]);
    if (enabled(h, 'market') && near('dock', 14) && h.linked) list.push(['market', say('field.market')]);
    if (enabled(h, 'runs') && near('dock', 18) && h.quests.includes('warden')) list.push(['runs', say('field.intoDungeon')]);
    if (enabled(h, 'hunts') && near('dock', 18)) list.push(['hunts', say('hunts.title')]);
    if (near('dummy', 3)) list.unshift(['train', say('field.practiseParrying')]);
    const rank = profile(h);
    if (rank && near('dummy', 3)) list.splice(1, 0, ['realm', say('field.practiseDoor')]);
    if (enabled(h, 'gear') && near('dummy', 3)) {
      const { first, last } = drills(h);
      list.unshift(...first);
      list.push(...last);
    }
    if (enabled(h, 'teaching') && near('dummy', 3)) list.push(['teaching', say('craft.borrow')]);
    if (near('shrine', 8)) {
      if (rank?.waiting) list.push(['realm', say('glossary.breakthrough')]);
      if (!h.quests.includes('shrine')) list.push(['shrine', say('plan.lightTablet')]);
      if (h.xp >= 40 && !h.rootKnown) list.push(['open', say('craft.chooseBranch')]);
      if (enabled(h, 'classes')) list.push(['calling', say('field.changeCalling')]);
    }
    if (near('bridge'))
      list.push(h.quests.includes('bridge') ? ['bridge-home', say('field.bridgeHome')] : ['bridge', say('plan.lowerBridge')]);
    if (near('grove') && h.quests.includes('bridge') && !h.quests.includes('bamboo'))
      list.push(['bamboo', say('field.takeLamp')]);
    if (near('ferry', 4) && h.quests.includes('gate') && !h.quests.includes('ferry'))
      list.push(['ferry', say('plan.cutLamp')]);
    if (near('boss') && h.quests.includes('lake') && !f.warden) list.push(['summon', say('plan.callWarden')]);
  } else if (near('shrine') && !h.quests.includes('lake')) list.push(['lake', say('plan.ringBell')]);
  if (enabled(h, 'story')) {
    const site = { ...p, area: f.area };
    const goal = storyGoal(h);
    const told = h.journey!.story.choices.length;
    /** Somebody new, whom Mrs Tầm greets. Once he follows her tale she sends him on. */
    const fresh = !told && !h.journey!.story.pinned;
    const met = journal.flatMap((a, i) => (meet(a.stop, site) ? [i] : []));
    met.sort((a, b) => toStop(journal[a].stop, site) - toStop(journal[b].stop, site));
    // Whoever the tale waits for answers before a neighbour who stands nearer.
    const npc = met.includes(told) && (fresh || goal === journal[told].stop) ? told : (met[0] ?? -1);
    // The button bears her name then, and not that of the forge behind her.
    if (fresh && !npc) list.unshift(['story', visitor(npc)]);
    else if (npc >= 0) list.push(['story', visitor(npc)]);
    else if (goal && meet(goal, site)) list.push(['story', say('field.story')]);
  }
  if (enabled(h, 'arts') && tier(h) >= 4) {
    if (f.area === 'shore' && near('dummy', 3)) list.push(['arts', say('field.practiseArt')]);
    const unlearnt = artOn(h, 'ward') && ownPaths(h).includes('ward') && !trained(h.journey!.arts!, 'ward');
    if (f.area === 'shore' && near('forge', 12) && unlearnt) list.push(['arts', say('field.learnWard', { art: thing('ward') })]);
    const post = Object.keys(marks(f.area)).find((id) => near(id));
    if (post) list.push(...wardActions(h, post));
  }
  if (enabled(h, 'gear') && canWork(h)) {
    if (f.area === 'shore' && near('forge', 12)) list.push(['workshop', say('field.workshop')]);
    if (enabled(h, 'jobs')) {
      const node = nodesAt({ ...p, area: f.area });
      if (node !== -1) {
        const time = restOf(h.journey!.bench!, node, serverNow()),
          good = thing(deposits[node].job ? 'ore' : 'reed');
        const entry: [string, Saying] = [
          'path:shop:gather:' + node,
          time
            ? say('field.goodRests', { good, time })
            : say('field.gatherGood', { good }),
        ];
        if (time) resting = entry;
        else list.push(entry);
      }
      if (f.area === 'shore' && near('forge', 12)) list.push(['professions', say('field.professions')]);
    }
  }
  if (gateIsOpen(h) && atTower(p, f.area)) list.unshift(['tower:enter', say('towerGate.enter')]);
  if (enabled(h, 'pvp') && f.area === 'lake' && near('contest', 12))
    list.unshift(['versus', f.challenge?.from ? say('field.takeInvitation') : thing('duel')]);
  const herd = animals(h);
  if (herd?.mount && onRoad(p, f.area, f.winter)) list.push(['ride', f.riding ? say('field.dismount') : say('field.mount')]);
  if (herd && (f.area === 'shore' ? near('bridge') || near('ferry') : near('shrine'))) list.push(['stable', say('field.stable')]);
  const road = bellRoad(f.area, p, h.quests);
  if (road) list.push([road.action, say('field.shortcut', { place: spot(f.area, road.to) })]);
  if (distance(p, marks(f.area).ferry) <= boardingRadius && h.quests.includes('ferry'))
    list.push(['travel', f.area === 'lake' ? thing('callBack') : say('field.toLake')]);
  if (resting) list.push(resting);
  return list;
}
export const gateText = (f: Frame): Said => {
  const result = f.areaPreview && f.gate.phase === 'rest' && f.gate.result;
  const state = result ? (result === 'won' ? 'gateBroken' : 'gateStands') :
    ({ ready: 'gateReady', calling: 'gateCalls', fight: 'inFight', rest: 'gateRests' } as const)[f.gate.phase];
  return joined(say(`field.${state}`), !!f.gate.left && say('field.secondsLeft', { seconds: f.gate.left }));
};
export function MapPanel({
  hero,
  frame,
  self,
  goal,
  actors,
  select,
  team,
  ping,
  pinned,
  folded,
  fold,
  open,
  go,
}: Omit<Props, 'send'> & {
  goal: string;
  actors: Pose[];
  select: (id: string) => void;
  team?: Team;
  ping?: Signal;
  pinned: boolean;
  folded: boolean;
  fold: () => void;
  open: (page: Page) => void;
  go: (id: string) => void;
}) {
  const t = useLines(hero),
    v = useWords(hero),
    placeOf = (id: string) => placeIn(v, frame.area, id),
    unit = t(hero.journey?.active ? 'plan.cultivation' : 'plan.experience');
  const camp = frame.area === 'shore' ? hunt(frame, self) : '';
  const walking = enabled(hero, 'routes') && goal && Object.hasOwn(marks(frame.area), goal);
  const { area, winter, iceOpen } = frame;
  const x = Math.round(self.x),
    z = Math.round(self.z);
  const path = useMemo(
    () => (walking ? routeTo({ x, z }, goal, { area, winter, iceOpen }) : []),
    [walking, x, z, goal, area, winter, iceOpen],
  );
  const job = enabled(hero, 'jobs') ? pinnedPoints(hero.journey!.bench, area, serverNow()) : [];
  const rests = (time: string) => time && ' · ' + t('field.timeLeft', { time });
  const len = path.reduce((sum, p, i) => sum + distance(p, i ? path[i - 1] : self), 0);
  const atWarden =
    frame.area === 'shore' &&
    (frame.warden || hero.quests.includes('lake')) &&
    (goal === 'boss' || distance(self, places.boss) < 24);
  return (
    <>
      <p className="world-atlas__goal">
        <span>
          {pinned ? t('field.pinned') + ' · ' + (marks(frame.area)[goal] && opening(placeOf(goal))) : v(quest(hero, frame, self, serverNow())[1])}
        </span>
        <span>
          {frame.area === 'shore'
            ? atWarden
              ? v([thing('warden'), wardenStatus(frame.warden)])
              : v(joined(thing('gate'), gateText(frame)))
            : frame.winter
              ? frame.iceOpen
                ? t('field.iceOpen')
                : t('field.iceShut')
              : t('field.stoneBridge')}
        </span>
      </p>
      {enabled(hero, 'auto') && <Button onClick={() => open('hunt')}>{t('receipts.trip')}</Button>}
      {frame.areaPreview && goal && !enabled(hero, 'routes') && (
        <p>{t('field.walkYourself')}</p>
      )}
      {walking && (
        <div className="world-row">
          {frame.combat ? (
            <p className="world-unmet">{t('field.leaveFight')}</p>
          ) : !path.length ? (
            <p className="world-unmet">{t('field.noWay')}</p>
          ) : len < 1 ? (
            <p>{t('field.beenThere')}</p>
          ) : (
            <>
              <Button onClick={() => go(goal)}>{t('field.goTo', { place: placeOf(goal) })}</Button>
              <p>
                {t('field.wayLong', { metres: Math.ceil(len), seconds: Math.ceil(len / PLAYER.speed) })}
              </p>
            </>
          )}
        </div>
      )}
      {enabled(hero, 'gear') && enabled(hero, 'jobs') && hero.journey?.bench?.pin !== undefined && (
        <div className="world-row choice choice--words">
          {hero.journey.bench.pin === 2 ? (
            <Button onClick={() => select(frame.area === 'shore' ? 'forge' : 'ferry')}>{t('field.toForge')}</Button>
          ) : (
            deposits.map(
              (d, i) =>
                d.area === frame.area &&
                d.job === hero.journey!.bench!.pin && (
                  <button key={i} className="choice__option" onClick={() => select(d.id)}>
                    {d.job ? t('things.ore') : t('field.bambooWork')} · {opening(placeOf(d.id))}
                    {rests(restOf(hero.journey!.bench!, i, serverNow()))}
                  </button>
                ),
            )
          )}
        </div>
      )}
      <RiftLine {...{ frame, self, hero }} />
      <Atlas {...{ frame, self, goal, actors, select, team, ping, job }} />
      <Button onClick={fold} aria-pressed={folded}>
        {folded ? t('field.showMap') : t('field.hideMap')}
      </Button>
      <p className="world-atlas__key">
        <Mark of="dot" /> {t('hunts.you')}{'\u2003'}
        {frame.area === 'shore' && (
          <>
            <Mark of="full" /> {t('plan.campAwake')}{'\u2003'}
            <Mark of="hollow" /> {t('plan.campRests')}{'\u2003'}
          </>
        )}
        {job.length > 0 && <>{t('field.flagJob')}{'\u2003'}</>}
        {team && team.members.length > 1 && (
          <span>
            <Mark of="hollow" /> {t('hunts.mates')}
          </span>
        )}
      </p>
      {ping?.area === frame.area && (
        <p>
          {ping.text} · {Math.ceil(distance(self, ping))} m
        </p>
      )}
      <div role="group" aria-label={t('field.wayfinding')} className="world-row choice choice--words">
        <button className="choice__option" aria-pressed={!pinned} onClick={() => select('')}>
          {t('field.byTask')}
        </button>
        {camp && (
          <button className="choice__option" onClick={() => select(camp)}>
            {t('field.nearestCamp')} · {Math.round(distance(marks('shore')[camp], self))} m
          </button>
        )}
        {pinned && (
          <button className="choice__option" onClick={() => select('')}>
            {t('field.unpin')}
          </button>
        )}
      </div>
      <div role="group" className="world-row choice choice--words">
        {Object.entries(marks(frame.area))
          .filter(([k]) =>
            frame.area === 'lake'
              ? (k !== 'contest' || enabled(hero, 'pvp')) && k !== (frame.winter ? 'crossing' : 'ice')
              : !k.startsWith('camp') || k === goal,
          )
          .map(([k, p]) => (
            <button className="choice__option" key={k} onClick={() => select(k)} aria-pressed={goal === k}>
              {opening(placeOf(k))} · {Math.round(distance(p, self))} m{k === 'gate' && atWarden && ' · ' + v(gateText(frame))}
              {k === 'boss' && (hero.quests.includes('lake') || frame.warden) && ' · ' + v(wardenStatus(frame.warden))}
            </button>
          ))}
      </div>
      {frame.area === 'shore' && (
        <details className="world-camps">
          <summary>
            {t('field.chooseCamp', { n: frame.camps.length, all: camps.length })}
          </summary>
          {camps.map((p, index) => {
            const id = 'camp' + index,
              hint = frame.areaPreview && trailHint(index);
            return (
              <button type="button" key={id} aria-pressed={goal === id} onClick={() => select(id)}>
                <span>
                  {opening(placeOf(id))} · {Math.round(distance(p, self))} m
                </span>
                <span>{v(joined(hint, campStatus(frame, index)))}</span>
              </button>
            );
          })}
        </details>
      )}
      <h3 className="display">{t('field.groundsTitle')}</h3>
      {frame.areaPreview && frame.area === 'shore' && (
        <p>
          {t('field.groundRules', { first: placeOf('camp1'), second: placeOf('camp8') })}
        </p>
      )}
      {frame.area === 'shore' && hero.quests.includes('lake') && (
        <p>
          {frame.areaPreview && hero.quests.includes('warden-clean-v2')
            ? t('field.wardenClean2')
            : hero.quests.includes('warden-clean')
              ? t('field.wardenClean')
              : t('field.wardenDare')}
        </p>
      )}
      {frame.area === 'shore' && hero.quests.includes('bamboo') && !hero.quests.includes('gate') && (
        <p>
          {t('field.twoLamps', {
            low: hero.quests.filter((q) => q.startsWith('watch-east')).length,
            high: hero.quests.filter((q) => q.startsWith('watch-north')).length,
          })}
        </p>
      )}
      {frame.area === 'lake' ? (
        <p>
          {hero.quests.includes('lake') &&
            t('field.lakeShortcut') + ' '}
          {t('field.lakeWays')}
        </p>
      ) : (
        <p>
          {t('craft.bambooFalls')}{' '}
          {t('field.gateRules', { camp: placeOf('camp' + bruteCamp), crush: v(thing('crush')), unit })}{' '}
          <Within line={t('field.shareRules', { mark: GAP })}>
            <Mark of="done" says={t('field.shareNotedLow')} />
          </Within>
        </p>
      )}
    </>
  );
}
const skillNames: Record<string, PlainCode> = {
  focus: 'things.focus',
  riposte: 'loadout.riposte',
  pursuit: 'things.pursuit',
  flow: 'loadout.flow',
  anchor: 'relics.third-false',
};
const equipment = ['sun', 'coal', 'mist', 'pearl'] as const;
type Equipment = (typeof equipment)[number];
function Comparison({ hero, item }: { hero: Hero; item: Equipment }) {
  const t = useLines(hero),
    v = useWords(hero),
    gear = v(thing(item));
  const [before, after, worth, lost] = useMemo(() => {
    // Apply the real rule on a private copy, including the engraving the workshop would restore.
    const preview = structuredClone(hero);
    if (!preview.owned.includes(item)) preview.owned.push(item);
    craft(preview, item);
    const shown = hasStature(hero);
    return [
      resolveHero(hero),
      resolveHero(preview),
      shown ? ([strength(hero).total, strength(preview).total] as const) : undefined,
      shown ? losses(hero, preview) : [],
    ] as const;
  }, [hero, item]);
  const weapon = item === 'sun' || item === 'mist';
  const rows: [PlainKey, number, number][] = [
    ...(worth ? [['glossary.power', ...worth] as [PlainKey, number, number]] : []),
    ...(['max', 'power', 'tempo', 'poise'] as const).map((key): [PlainKey, number, number] => [labels[key], before[key], after[key]]),
  ];
  const ring = (set: keyof typeof sets | '') => t(set ? sets[set] : 'loadout.noSet');
  const format = (n: number) => +n.toFixed(2);
  const told = (n: number) => (worth ? number(n, 2) : format(n));
  return (
    <div className="hub-compare">
      <p>
        {t('relics.setOf', { n: hero.active + 1 })} · {weapon ? t('loadout.weapon') : t('loadout.charm')}
      </p>
      <div className="hub-swap">
        <span>
          {t('loadout.worn')}
          <b className="display">{v(weapon ? weaponName(hero) : charmName(hero))}</b>
        </span>
        <Mark of="next" />
        <span>
          {t('loadout.planned')}
          <b className="display">{gear}</b>
        </span>
      </div>
      <table aria-label={t('loadout.compareWith', { gear })}>
        <tbody>
          {rows.map(([label, now, then]) => {
            const delta = format(then - now);
            return (
              <tr key={label}>
                <th scope="row">{t(label)}</th>
                <td>{told(now)}</td>
                <td>
                  <Mark of="next" />
                </td>
                <td>{told(then)}</td>
                <td data-gain={delta ? delta > 0 : undefined}>
                  {delta > 0 ? '+' + told(delta) : delta < 0 ? '−' + told(Math.abs(delta)) : '—'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {before.resonance !== after.resonance && (
        <p>
          {ring(before.resonance)} <Mark of="next" /> {ring(after.resonance)}
        </p>
      )}
      {!!lost.length && (
        <p className="world-alert">
          {t('relics.lost')} {lost.map(v).join(' · ')}
        </p>
      )}
    </div>
  );
}
/** The parts of the book of skills, in this order. */
const tabs = {
  skills: 'craft.skills',
  gear: 'loadout.gear',
  blades: 'craft.blades',
  ink: 'loadout.ink',
  store: 'loadout.store',
} as const satisfies Record<string, PlainKey>;
export function Forge({
  hero: h,
  self,
  frame,
  send,
  open,
  tab,
  setTab,
  sending,
}: Props & {
  open: (p: Page | 'skills' | 'stats' | 'traits') => void;
  tab: string;
  setTab: (s: string) => void;
  /** The command that is still on its way. */
  sending?: string;
}) {
  const bag = h.bag ?? emptyBag();
  const p = current(h),
    st = resolveHero(h),
    n = level(h.xp);
  const spreadReady = canSpread(h),
    v = useWords(h);
  const told = (n: number) => (hasStature(h) ? number(n, 2) : n.toFixed(1));
  const kit = enabled(h, 'arts') ? h.journey?.arts?.kits[h.active] : undefined;
  const split = spreadReady && p.spread;
  const ready = frame.area === 'shore' && distance(self, places.forge) <= 12 && !frame.combat;
  const atStone = frame.area === 'shore' && distance(self, places.shrine) <= 8 && !h.rootKnown && !frame.combat;
  const [offer, ask] = useState<{
    id: string; label: string; version: number; preview?: ReturnType<typeof previewCraft>; error?: string;
  }>();
  const t = useLines(h),
    waiting = picks(h) + waitingSouls(h).length;
  /** Whether every change is shown on the card first. */
  const carded = frame.areaPreview || enabled(h, 'relics');
  const available = carded && ready && !frame.dead;
  useEffect(() => {
    if (offer && (!available || h.version !== offer.version)) ask(undefined);
  }, [offer, available, h.version]);
  const select = (id: string, text: string) => {
    if (carded && sending) return;
    const recipe = id === 'lantern' ? 'shrine' : id;
    const item = Object.hasOwn(recipes, recipe) && thing(recipe as Recipe);
    if (!available || (!item && !/^(preset-|style-|wear-|print-|seal$|third$)/.test(id))) return send(id);
    const choice = { id, label: item ? v(item) : text, version: h.version };
    try {
      ask({ ...choice, preview: previewCraft(h, id) });
    } catch (e) {
      ask({ ...choice, error: v(whyNot(e)) });
    }
  };
  if (available && offer && h.version === offer.version) {
    return (
      <>
        <p className="settings__label">{t('relics.preview')}</p>
        <h3 className="display">{offer.label}</h3>
        {offer.preview ? (
          <>
            {Object.hasOwn(recipes, offer.id) && <p>{v(say(gives[offer.id as Recipe]))}</p>}
            <WorldCompare before={offer.preview.before} after={offer.preview.after} />
          </>
        ) : <p className="world-alert">{offer.error}</p>}
        {offer.preview ? (
          <Confirm
            label={t('relics.confirm')}
            cancel={t('loadout.keep')}
            busy={!!sending}
            onConfirm={() => {
              ask(undefined);
              send(offer.id);
            }}
            onCancel={() => ask(undefined)}
          >
            <p>
              {offer.label} · {gearCost(offer.preview.before, offer.preview.after).map(v).join(' · ') || t('loadout.free')}
            </p>
          </Confirm>
        ) : <Button onClick={() => ask(undefined)}>{t('loadout.keep')}</Button>}
      </>
    );
  }
  const button = (id: string, text: string, pressed = false, disabled = false, key = id) => (
    <button
      className="choice__option"
      key={key}
      disabled={(!ready && !(atStone && (id === 'focus' || id === 'pursuit'))) || disabled}
      // Kept in the focus, so that the keys go on from here once it is saved. World.tsx drops the second tap.
      aria-disabled={sending === id || undefined}
      aria-pressed={pressed}
      onClick={() => select(id, text)}
    >
      {text}
    </button>
  );
  const recipe = (r: Recipe) => {
    const [need, price] = recipes[r],
      owned = h.owned.includes(r),
      far = !owned && need > h.xp;
    const worn = p.weapon === r || p.charm === r;
    const gear = equipment.find((item) => item === r);
    return (
      <div key={r} className="settings__line world-recipe" data-gear={!!gear || undefined}>
        <div>
          <b>{v(thing(r))}</b>
          {gear && !worn && <Comparison hero={h} item={gear} />}
          <p>
            {v(say(gives[r]))}
            {far && !h.journey?.active && ' · ' + t('loadout.needsXp', { xp: need })}
          </p>
          {far && h.journey?.active && <p className="world-unmet">{t('loadout.needs', { xp: need })}</p>}
        </div>
        {button(
          r === 'shrine' ? 'lantern' : r,
          owned
            ? worn
              ? t('loadout.worn')
              : gear
                ? t('loadout.equip')
                : t('loadout.open')
            : t('loadout.ash', { amount: price }),
          worn,
          owned
            ? !gear || worn
            : h.xp < need ||
                h.ash < price ||
                (r === 'link' && !h.rootKnown) ||
                (r === 'anchor' && !h.owned.includes('link')) ||
                (r === 'form' && !h.owned.includes('anchor')),
        )}
      </div>
    );
  };
  return (
    <>
      <p className="settings__label world-row">
        <span>
          {h.name} · {v(profile(h) ? rankSaid(h) : say('loadout.level', { n }))}
        </span>
        <span>
          {profile(h)
            ? t('loadout.cultivation', { xp: h.xp })
            : thresholds[n]
              ? t('loadout.xpOf', { xp: h.xp, next: thresholds[n] })
              : t('loadout.xp', { xp: h.xp })}
        </span>
        <span>{t('loadout.ash', { amount: h.ash })}</span>
        <span>{t('loadout.sigils', { n: h.seals })}</span>
        <span>{t('loadout.assured', { n: h.misses })}</span>
      </p>
      <div className="world-row">
        <Button onClick={() => open('skills')}>{t('field.techniques')}</Button>
        <Button onClick={() => open('traits')}>{t('field.channels')}</Button>
        <Button onClick={() => open('stats')}>{t('field.figures')}</Button>
      </div>
      <p className="world-hint">{v(progressHint(h))}</p>
      {!ready && (
        <p className="world-alert">
          {atStone
            ? t('loadout.stoneOnly')
            : frame.combat
              ? t('loadout.leaveFight')
              : t('loadout.toForge')}
        </p>
      )}
      <Choice
        className="choice--words"
        label={t('craft.book')}
        options={Object.entries(tabs).map(([value, name]) => ({
          value,
          name: t(name),
          content: t(name),
        }))}
        value={tab}
        onChange={setTab}
      />
      {(enabled(h, 'gear') || enabled(h, 'relics') || (enabled(h, 'arts') && tab === 'skills')) && (
        <div className="world-row">
          {enabled(h, 'arts') && tab === 'skills' && <Button onClick={() => open('arts')}>{t('relics.art')}</Button>}
          {enabled(h, 'gear') && <Button onClick={() => open('workshop')}>{t('field.workshop')}</Button>}
          {enabled(h, 'relics') && <Button onClick={() => open('relics')}>{t('relics.title')}</Button>}
          {enabled(h, 'gear') && enabled(h, 'jobs') && <Button onClick={() => open('professions')}>{t('field.professions')}</Button>}
        </div>
      )}
      {waiting > 0 && <p>{t('relics.waiting', { n: waiting })}</p>}
      {tab === 'skills' && (
        <>
          <h3 className="display">{t('loadout.chooseWay')}</h3>
          <div role="group" className="world-row choice choice--words">
            {button('focus', v(thing('focus')), h.rootKnown && p.root === 'focus', h.xp < 40)}
            {button('pursuit', v(thing('pursuit')), h.rootKnown && p.root === 'pursuit', h.xp < 40)}
          </div>
          <p>
            {h.xp < 40 &&
              t('loadout.fortyFirst', { unit: t(h.journey?.active ? 'plan.cultivation' : 'plan.experience') }) + ' '}
            {t('loadout.roots', { guard: v(thing('focus')), dash: v(thing('pursuit')) })}
          </p>
          <h3 className="display">
            {!h.rootKnown
              ? t('loadout.noRoot')
              : st.skills.map((id, i) => (
                  <Fragment key={id}>
                    {i > 0 && (
                      <>
                        {' '}
                        <Mark of="next" says={t('loadout.then')} />{' '}
                      </>
                    )}
                    {skillNames[id] ? v(say(skillNames[id])) : id}
                  </Fragment>
                ))}
          </h3>
          {recipe('link')}
          {recipe('anchor')}
          {recipe('form')}
          <div role="group" className="world-row choice choice--words">
            {h.owned.includes('anchor') &&
              button('third', p.third ? t('loadout.toAnchor') : t('loadout.toBranch'))}
            {h.owned.includes('form') && button('sweep', p.sweep ? t('loadout.toThrust') : t('loadout.toSweep'))}
          </div>
        </>
      )}
      {tab === 'gear' && (
        <>
          <h3 className="display">
            {t(st.resonance ? sets[st.resonance] : 'loadout.noSet')}
          </h3>
          <p>
            {t('loadout.figures', {
              power: told(st.power),
              tempo: told(st.tempo),
              health: String(st.max),
              poise: String(st.poise),
            })}
          </p>
          {equipment.map(recipe)}
          <p>
            {t('loadout.setRule', { poise: frame.areaPreview ? '10%' : '10' })}
          </p>
        </>
      )}
      {tab === 'blades' && (
        <>
          <h3 className="display">{t('craft.carried')}</h3>
          {p.pair.map((equipped, slot) => {
            const name = t(slot ? 'craft.blade2' : 'craft.blade1');
            return (
              <div className="settings__line world-pair" key={slot}>
                <b>{name}</b>
                <div role="group" aria-label={name} className="world-row choice choice--words">
                  {families.map((family) => {
                    const other = family === p.pair[1 - slot] ? equipped : p.pair[1 - slot];
                    const pair = slot ? [other, family] : [family, other];
                    // Keep the touch target mounted when swapping a sword changes the command for the other slot.
                    return button(
                      'pair-' + pair.join('-'),
                      v(thing(family)),
                      equipped === family,
                      equipped === family,
                      family,
                    );
                  })}
                </div>
              </div>
            );
          })}
          {kit && (kit.bond || kit.art !== 'none') && (
            <p>
              {kit.bond && t('loadout.bond', { family: v(thing(kit.bond)) })}
              {kit.bond && kit.art !== 'none' && ' · '}
              {kit.art !== 'none' && t('relics.art') + ' · ' + v(thing(kit.art))}
              {kit.art !== 'none' &&
                !equippedArt(h) &&
                ' · ' + t('loadout.artRests', { reason: v(reason(h, kit.art, kit.bond) ?? []) })}
            </p>
          )}
          <p>
            {t('craft.stageHint')}
          </p>
          {families.map((a) => (
            <div className="settings__line world-recipe" key={a}>
              <b>{v(thing(a))}</b>
              <span>
                {number(h.mastery[a])} / {h.mastery[a] < 48 ? 48 : h.mastery[a] < 240 ? 240 : 960}
              </span>
            </div>
          ))}
          <p>
            {t('craft.masteryHint')}
          </p>
          <div role="group" className="world-row choice choice--words">
            {button('spread', t(split ? 'relics.spread-false' : 'relics.spread-true'), split, !spreadReady)}
          </div>
        </>
      )}
      {tab === 'store' && (
        <>
          <h3 className="display">
            {t('craft.patterns')} · {bag.pouch.length}/{pouchSize}
          </h3>
          <p>
            {t('craft.patternHint')}{' '}
            {t('loadout.patternRule')}
          </p>
          {bag.pouch.map(({ pattern: i, source }) => (
            <div key={source} className="settings__line world-recipe">
              <span style={{ color: patterns[i].color }}>{v(patternSaid(i))}</span>
              <div role="group" className="world-row choice choice--words">
                {button('wear-' + i, h.style === 'mark-' + i ? t('loadout.carved') : t('loadout.carve'), h.style === 'mark-' + i)}
                {button('store-' + i, t('loadout.putAway'))}
              </div>
            </div>
          ))}
          <h3 className="display">
            {t('loadout.atDock')} · {bag.waiting.length}
          </h3>
          {bag.waiting.map(({ pattern: i, source }) => (
            <div key={source} className="settings__line world-recipe">
              <span>{v(patternSaid(i))}</span>
              {button(
                'take-' + i,
                bag.pouch.length >= pouchSize ? t('loadout.bagFull') : t('loadout.take'),
                false,
                bag.pouch.length >= pouchSize,
              )}
            </div>
          ))}
          <p>
            {t('loadout.petalCount')} · {number(bag.petals)}
            {'\u2003'}
            {t('loadout.printRule')}
          </p>
          {bag.petals >= 5 && (
            <div role="group" className="world-row choice choice--words">
              {patterns.map(
                (_, i) =>
                  ![...bag.pouch, ...bag.waiting].some((p) => p.pattern === i) && button('print-' + i, v(patternSaid(i))),
              )}
            </div>
          )}
        </>
      )}
      {tab === 'ink' && (
        <>
          <p>
            {t('loadout.inkRule', { done: h.remainder })}
          </p>
          {!h.quests.includes('seal') && button('seal', t('loadout.carvePeach'), false, !h.seals)}
          <div role="group" className="world-row choice choice--words">
            {families.map(
              (a) =>
                h.quests.includes('master-' + a) &&
                button('style-master-' + a, v(thing(a)), h.style === 'master-' + a),
            )}
          </div>
          {recipe('dye')}
          {recipe('ink')}
          {recipe('shrine')}
          <div role="group" className="world-row choice choice--words">
            {button('style-', t('loadout.usual'), !h.style)}
            {h.quests.includes('seal') && button('style-seal', t('loadout.peach'), h.style === 'seal')}
            {(['ink', 'dye'] as const).map(
              (k) => h.owned.includes(k) && button('style-' + k, v(thing(k)), h.style === k),
            )}
          </div>
        </>
      )}
      <h3 className="display">{t('craft.set')}</h3>
      <div role="group" className="world-row choice choice--words">
        {[0, 1, 2].map((i) => {
          const far = i >= presetCount(h),
            xp = i === 1 ? 1200 : 6000,
            opens = far && ' · ' + (h.journey?.active ? t('loadout.cultivation', { xp }) : t('loadout.xp', { xp }));
          return button('preset-' + i, t('relics.setOf', { n: i + 1 }) + (opens || ''), h.active === i, far);
        })}
      </div>
    </>
  );
}
/** What a party can call to each other. */
const calls = ['callCome', 'callDanger', 'callBack'] as const;
/** How a companion stands with the boat. */
const boarding = {
  fallen: 'field.waitsToRise',
  unlit: 'field.lampsMissing',
  fighting: 'field.isFighting',
  ready: 'field.readyToBoard',
} as const satisfies Record<string, PlainKey>;
export function Party({
  selected,
  team,
  actors,
  send,
  self,
  hero,
  area,
  salute,
  track,
  go,
  children,
}: {
  selected?: string;
  team?: Team;
  actors: Pose[];
  send: (id: string) => void;
  self: Pose;
  hero: Hero;
  area: Frame['area'];
  salute?: () => void;
  track: () => void;
  /** Walks to a member on this side of the water. Missing while roads are closed. */
  go?: (id: string) => void;
  /** What else there is to do in company, after those who are already here. */
  children?: ReactNode;
}) {
  const group = team?.members ?? [],
    t = useT('world'),
    v = useWords(undefined);
  const called = (area: Frame['area'], id: string) => opening(placeIn(v, area, id));
  const ferry = marks(area).ferry;
  const away = distance(self, ferry);
  const sailing = group.length > 1 && group.some((m) => within(m, area) && (m.goal === 'ferry' || m.boat === 'ready'));
  const ready = group.filter((m) => m.online !== false && within(m, area) && m.boat === 'ready').length;
  function health(id: string) {
    const a = actors.find((a) => a.id === id);
    return ' · ' + (a ? a.hp + '/' + a.max : t('field.healthUnknown'));
  }
  function status(m: Team['members'][number]) {
    if (m.online === false) return t('field.reconnecting');
    if (m.arena) return t('glossary.arena');
    if (m.area !== area) return called(m.area, 'dock');
    if (!sailing || !m.boat) return called(area, marks(area)[m.goal] ? m.goal : 'dock');
    if (m.boat === 'away') return t('field.boatAway', { n: Math.ceil(distance(m, ferry)) });
    return t(boarding[m.boat]);
  }
  return (
    <>
      <p className="settings__label">
        {t('field.members')} · {group.length}/4
      </p>
      {canGreet(hero.xp) && (
        <div className="world-row choice choice--words">
          <button className="choice__option" onClick={salute} disabled={!salute}>
            {salute ? t('field.salute') : t('field.saluteLater')}
          </button>
        </div>
      )}
      {sailing ? (
        <>
          <p>
            {t('field.boatRule', { ready, all: group.length, metres: boardingRadius })}{' '}
            {group[0].id === self.id ? t('field.youLead') : t('field.leaderTakesAll')}
          </p>
        </>
      ) : (
        <p>{t('field.inviteRule')}</p>
      )}
      {group.length > 1 && away > boardingRadius && (sailing || area === 'lake' || hero.quests.includes('gate')) && (
        <div className="world-row choice choice--words">
          <button className="choice__option" onClick={track}>
            {t('field.pinBoat')} · {Math.ceil(away)} m
          </button>
        </div>
      )}
      {team?.invite && (
        <>
          <h3 className="display">{t('field.invites', { name: team.invite.name })}</h3>
          <div role="group" className="world-row choice choice--words">
            <button className="choice__option" onClick={() => send('accept')}>
              {t('field.accept')}
            </button>
            <button className="choice__option" onClick={() => send('decline')}>
              {t('arena.decline')}
            </button>
          </div>
        </>
      )}
      {selected && !group.some((m) => m.id === selected) && <p>{t('field.leftParty')}</p>}
      {group
        .map((m, i) => ({ m, i }))
        .sort((a, b) => Number(b.m.id === selected) - Number(a.m.id === selected))
        .map(({ m, i }) => (
          <div className="settings__line world-recipe" key={m.id} data-selected={m.id === selected || undefined}>
            <b>
              {i === 0 && (
                <>
                  <Mark of="hollow" says={t('hunts.leader')} />{' '}
                </>
              )}
              {m.name} {m.online !== false && within(m, area) && health(m.id)}
            </b>
            {m.craft && <span>{v(standingOf(m.craft))}</span>}
            <span>{status(m)}</span>
            {selected === m.id && within(m, area) && m.online !== false && (
              <span>
                {Math.ceil(distance(self, actors.find((a) => a.id === m.id) ?? m))} m ·{' '}
                {actors.some((a) => a.id === m.id) ? t('field.near') : t('field.lastSeen')}
              </span>
            )}
            {go && m.id !== self.id && within(m, area) && m.online !== false && (
              <button className="choice__option" onClick={() => go(m.id)}>
                {t('field.goThere')}
              </button>
            )}
            {i > 0 && group[0].id === self.id && (
              <button className="choice__option" disabled={m.online === false} onClick={() => send('lead-' + m.id)}>
                {t('field.giveLead')}
              </button>
            )}
          </div>
        ))}
      {group.length > 1 && (
        <div role="group" className="world-row choice choice--words">
          {/* The call goes out in the words that every release knows. */}
          {calls.map((id) => (
            <button className="choice__option" key={id} onClick={() => send(textOf(thing(id)))}>
              {v(thing(id))}
            </button>
          ))}
          <button className="choice__option" onClick={() => send('leave')}>
            {t('field.leaveParty')}
          </button>
        </div>
      )}
      {children}
      <h3 className="display">{t('field.near')}</h3>
      {!actors.some((a) => a.kind === 'ronin' && a.id !== self.id && !group.some((m) => m.id === a.id)) && (
        <p>{t('field.nobodyNear')}</p>
      )}
      {actors
        .filter((a) => a.kind === 'ronin' && a.id !== self.id && !group.some((m) => m.id === a.id))
        .map((a) => (
          <div className="settings__line world-recipe" key={a.id}>
            <b>
              {a.name} · {Math.round(distance(a, self))} m
            </b>
            <button
              className="choice__option"
              disabled={group.length >= 4 || (group.length > 1 && group[0].id !== self.id)}
              onClick={() => send('invite-' + a.id)}
            >
              {t('field.invite')}
            </button>
          </div>
        ))}
      <h3 className="display">{t('field.guideTitle')}</h3>
      <p>
        {hero.week >= guideWeek(serverNow())
          ? t('field.guideDone')
          : hero.quests.includes('lake') && hero.quests.includes('warden')
            ? t('field.guideOpen')
            : t('field.guideShut')}{' '}
        {t('field.guideRule')}
      </p>
    </>
  );
}
