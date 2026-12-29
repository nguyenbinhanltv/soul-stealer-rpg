import { trailHint } from '../world/huntingGrounds';
import { animals, onRoad } from '../world/animals';
import { artOn, equippedArt, ownPaths, reason, tier, titles as artNames, trained, wardActions } from '../world/arts';
import { canWork, deposits, nodesAt, pinnedPoints, restOf } from '../world/workshop';
import { drills } from './trial';
import { serverNow } from '../net/world';
import type { Page } from './WorldAdventure';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';
import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import { figure, previewCraft, gearCost, losses } from '../world/compare';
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
  pouchSize,
  current,
  guideWeek,
  families,
  familyName,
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
import { bellRoad, boardingRadius, bruteCamp, camps, distance, marks, places } from '../world/shore';
import { campStatus, hunt, progressHint, quest, wardenStatus } from '../world/route';
import type { Frame, Pose, Reply, Signal } from '../world/protocol';

const visitor = (chapter: number) => say(`chronicle.visitor${chapter}` as 'chronicle.visitor0');
type Props = { hero: Hero; frame: Frame; self: Pose; send: (s: string) => void };
export type Team = Extract<Reply, { op: 'team' }>;

import { enabled } from '../world/journey';
import { hasStature, profile, xpText } from '../world/progression';
import { joined, say, spot, thing, type Said, type Saying } from '../world/say';
import { GAP, Within } from './parts/Within';
import { opening, placeIn, useLines, useWords, whyNot } from './words';
import { within } from '../world/hub';
import { journal, meet, storyGoal, storyPin } from '../world/story';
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
    const npc = journal.findIndex((a) => meet(a.stop, site));
    if (npc >= 0) list.push(['story', visitor(npc)]);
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
          {t('field.groundRules')}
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
          {t('field.gateRules', { camp: bruteCamp + 1, crush: v(thing('crush')), unit })}{' '}
          <Within line={t('field.shareRules', { mark: GAP })}>
            <Mark of="done" says={t('field.shareNotedLow')} />
          </Within>
        </p>
      )}
    </>
  );
}
const skillNames: Record<string, string> = {
  focus: 'Phản Kiếm',
  riposte: 'Phản đòn',
  pursuit: 'Lướt Kiếm',
  flow: 'Lưu Thủy',
  anchor: 'Neo trụ',
};
const equipment = ['sun', 'coal', 'mist', 'pearl'] as const;
type Equipment = (typeof equipment)[number];
function Comparison({ hero, item }: { hero: Hero; item: Equipment }) {
  const v = useWords(hero);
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
  const slot = item === 'sun' || item === 'mist' ? 'weapon' : 'charm';
  const id = current(hero)[slot];
  const worn = id === 'reed' ? 'Kiếm trúc' : id === 'cord' ? 'Dây buộc' : recipes[id][2];
  const rows: [string, number, number][] = [
    ...(worth ? [['Lực chiến', ...worth] as [string, number, number]] : []),
    ['HP tối đa', before.max, after.max],
    ['Lực', before.power, after.power],
    ['Tốc', before.tempo, after.tempo],
    ['Tư thế', before.poise, after.poise],
  ];
  const sets = { '': 'Chưa cộng hưởng', Dawn: 'Bình Minh', Mist: 'Sương Mai' };
  const format = (n: number) => +n.toFixed(2);
  const told = (n: number) => (worth ? figure(n) : format(n));
  return (
    <div className="hub-compare">
      <p>
        Bộ {hero.active + 1} · {slot === 'weapon' ? 'Vũ khí' : 'Bùa'}
      </p>
      <div className="hub-swap">
        <span>
          Đang đeo<b className="display">{v(worn)}</b>
        </span>
        <Mark of="next" />
        <span>
          Dự kiến<b className="display">{v(recipes[item][2])}</b>
        </span>
      </div>
      <table aria-label={'So sánh ' + v(recipes[item][2])}>
        <tbody>
          {rows.map(([label, now, then]) => {
            const delta = format(then - now);
            return (
              <tr key={label}>
                <th scope="row">{label}</th>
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
          {sets[before.resonance]} <Mark of="next" /> {sets[after.resonance]}
        </p>
      )}
      {!!lost.length && <p className="world-alert">Mất {lost.join(' · ')}</p>}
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
  const told = (n: number) => (hasStature(h) ? figure(n) : n.toFixed(1));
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
    const item = Object.hasOwn(recipes, recipe) ? recipes[recipe as Recipe] : undefined;
    if (!available || (!item && !/^(preset-|style-|wear-|print-|seal$|third$)/.test(id))) return send(id);
    const choice = { id, label: item ? v(item[2]) : text, version: h.version };
    try {
      ask({ ...choice, preview: previewCraft(h, id) });
    } catch (e) {
      ask({ ...choice, error: v(whyNot(e)) });
    }
  };
  if (available && offer && h.version === offer.version) {
    return (
      <>
        <p className="settings__label">Lò rèn · Xem trước</p>
        <h3 className="display">{offer.label}</h3>
        {offer.preview ? (
          <>
            {Object.hasOwn(recipes, offer.id) && <p>{v(recipes[offer.id as Recipe][3])}</p>}
            <WorldCompare before={offer.preview.before} after={offer.preview.after} />
          </>
        ) : <p className="world-alert">{offer.error}</p>}
        {offer.preview ? (
          <Confirm
            label="Xác nhận"
            cancel="Giữ đồ"
            busy={!!sending}
            onConfirm={() => {
              ask(undefined);
              send(offer.id);
            }}
            onCancel={() => ask(undefined)}
          >
            <p>{offer.label} · {gearCost(offer.preview.before, offer.preview.after).join(' · ') || 'Miễn phí'}</p>
          </Confirm>
        ) : <Button onClick={() => ask(undefined)}>Giữ đồ</Button>}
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
    const [need, price, title, info] = recipes[r],
      owned = h.owned.includes(r),
      far = !owned && need > h.xp;
    const worn = p.weapon === r || p.charm === r;
    const gear = equipment.find((item) => item === r);
    return (
      <div key={r} className="settings__line world-recipe" data-gear={!!gear || undefined}>
        <div>
          <b>{v(title)}</b>
          {gear && !worn && <Comparison hero={h} item={gear} />}
          <p>
            {v(info)}
            {far && !h.journey?.active && ' · Cần ' + xpText(need) + ' XP'}
          </p>
          {far && h.journey?.active && <p className="world-unmet">Cần {xpText(need)} tu vi</p>}
        </div>
        {button(
          r === 'shrine' ? 'lantern' : r,
          owned ? (worn ? 'Đang đeo' : gear ? 'Trang bị' : 'Đã mở') : xpText(price) + ' tro',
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
          {h.name} · {v(profile(h)?.title ?? 'Cấp ' + n)}
        </span>
        <span>
          {xpText(h.xp)} {profile(h) ? 'tu vi' : 'XP' + (thresholds[n] ? ' / ' + xpText(thresholds[n]) : '')}
        </span>
        <span>{xpText(h.ash)} tro</span>
        <span>{xpText(h.seals)} ấn</span>
        <span>{h.misses}/12 lượt bảo đảm</span>
      </p>
      <div className="world-row">
        <Button onClick={() => open('skills')}>Võ kỹ</Button>
        <Button onClick={() => open('traits')}>Mạch tu luyện</Button>
        <Button onClick={() => open('stats')}>Chỉ số</Button>
      </div>
      <p className="world-hint">{v(progressHint(h))}</p>
      {!ready && (
        <p className="world-alert">
          {atStone
            ? 'Bia đá cho chọn nhánh đầu tiên. Về lò rèn nếu muốn đổi nhánh.'
            : frame.combat
              ? 'Rời giao tranh để thay trang bị.'
              : 'Về lò rèn ở Bến Đèn để đổi trang bị.'}
        </p>
      )}
      <Choice
        className="choice--words"
        label={v('Kiếm phổ')}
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
          {enabled(h, 'arts') && tab === 'skills' && <Button onClick={() => open('arts')}>Sở trường</Button>}
          {enabled(h, 'gear') && <Button onClick={() => open('workshop')}>Cường hóa</Button>}
          {enabled(h, 'relics') && <Button onClick={() => open('relics')}>{t('relics.title')}</Button>}
          {enabled(h, 'gear') && enabled(h, 'jobs') && <Button onClick={() => open('professions')}>Sổ nghề</Button>}
        </div>
      )}
      {waiting > 0 && <p>{t('relics.waiting', { n: waiting })}</p>}
      {tab === 'skills' && (
        <>
          <h3 className="display">Chọn đường tu luyện</h3>
          <div role="group" className="world-row choice choice--words">
            {button('focus', v('Phản Kiếm · Focus'), h.rootKnown && p.root === 'focus', h.xp < 40)}
            {button('pursuit', v('Lướt Kiếm · Pursuit'), h.rootKnown && p.root === 'pursuit', h.xp < 40)}
          </div>
          <p>
            {h.xp < 40 ? 'Hạ 40 quái để đạt 40 ' + (h.journey?.active ? 'tu vi' : 'XP') + '. ' : ''}Focus mở rộng nhịp
            đỡ chuẩn kế tiếp. Pursuit kéo dài thời gian nối đòn thứ ba sau lướt. Đổi nhánh miễn phí.
          </p>
          <h3 className="display">
            {!h.rootKnown
              ? 'Chưa nhập môn'
              : st.skills.map((id, i) => (
                  <Fragment key={id}>
                    {i > 0 && (
                      <>
                        {' '}
                        <Mark of="next" says="rồi" />{' '}
                      </>
                    )}
                    {v(skillNames[id] ?? id)}
                  </Fragment>
                ))}
          </h3>
          {recipe('link')}
          {recipe('anchor')}
          {recipe('form')}
          <div role="group" className="world-row choice choice--words">
            {h.owned.includes('anchor') &&
              button('third', p.third ? 'Ô III · Đổi sang Neo trụ' : 'Ô III · Đổi sang nhánh phụ')}
            {h.owned.includes('form') && button('sweep', p.sweep ? 'Đổi sang đâm' : 'Đổi sang quét')}
          </div>
        </>
      )}
      {tab === 'gear' && (
        <>
          <h3 className="display">
            {st.resonance === 'Dawn' ? 'Bình Minh' : st.resonance === 'Mist' ? 'Sương Mai' : 'Chưa cộng hưởng'}
          </h3>
          <p>
            Lực {told(st.power)} · Tốc {told(st.tempo)} · HP {st.max} · Tư thế {st.poise}
          </p>
          {equipment.map(recipe)}
          <p>
            Đeo đủ hai món cùng bộ. Bình Minh +10% lực, Sương Mai +8% tốc và {frame.areaPreview ? '10%' : '10'} tư thế. Còn tư thế sau khi trúng đòn sẽ giữ
            được {v('nhát chém')} thứ ba. Đồ đã mở có thể trang bị lại miễn phí.
          </p>
        </>
      )}
      {tab === 'blades' && (
        <>
          <h3 className="display">{v('Hai họ kiếm mang theo')}</h3>
          {p.pair.map((equipped, slot) => {
            const name = v(slot ? 'Kiếm II' : 'Kiếm I');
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
                      v(familyName[family]),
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
              {kit.bond && 'Bản mệnh · ' + v(familyName[kit.bond])}
              {kit.bond && kit.art !== 'none' && ' · '}
              {kit.art !== 'none' && 'Sở trường · ' + artNames[kit.art]}
              {kit.art !== 'none' && !equippedArt(h) && ' · Tạm ngưng. ' + v(reason(h, kit.art, kit.bond) ?? [])}
            </p>
          )}
          <p>
            {v(
              'Kiếm I lên bậc khi có 12 và 36 hồn. Kiếm II lên bậc ở 24 và 48 hồn. Chọn họ kiếm đang ở ô kia để đổi chỗ.',
            )}
          </p>
          {families.map((a) => (
            <div className="settings__line world-recipe" key={a}>
              <b>{v(familyName[a])}</b>
              <span>
                {xpText(h.mastery[a])} / {h.mastery[a] < 48 ? 48 : h.mastery[a] < 240 ? 240 : 960}
              </span>
            </div>
          ))}
          <p>
            {v(
              'Đánh trúng bằng phi kiếm để luyện từng họ. Đạt 48 điểm để luyện tại hình nhân. Đỡ chuẩn rồi phóng kiếm trong 4 giây. Khi một trong hai họ đang mang đạt 240 điểm, có thể chia kiếm đánh hai mục tiêu gần nhất. Đạt 960 điểm và hoàn thành lại bài luyện để mở nét mực.',
            )}
          </p>
          <div role="group" className="world-row choice choice--words">
            {button('spread', split ? 'Gom mục tiêu' : 'Chia mục tiêu', split, !spreadReady)}
          </div>
        </>
      )}
      {tab === 'store' && (
        <>
          <h3 className="display">
            {v('Vân kiếm')} · {bag.pouch.length}/{pouchSize}
          </h3>
          <p>
            {v('Hạ Thạch Vệ hoặc phá cổng đủ công để nhận vân kiếm.')} Vân đổi màu và nét vòng dưới chân. Mẫu trùng cho
            1 cánh hoa. Mẫu vượt chỗ được giữ lại ở bến.
          </p>
          {bag.pouch.map(({ pattern: i, source }) => (
            <div key={source} className="settings__line world-recipe">
              <span style={{ color: patterns[i].color }}>{patterns[i].name}</span>
              <div role="group" className="world-row choice choice--words">
                {button('wear-' + i, h.style === 'mark-' + i ? 'Đã khắc' : 'Khắc', h.style === 'mark-' + i)}
                {button('store-' + i, 'Cất')}
              </div>
            </div>
          ))}
          <h3 className="display">Đang giữ tại bến · {bag.waiting.length}</h3>
          {bag.waiting.map(({ pattern: i, source }) => (
            <div key={source} className="settings__line world-recipe">
              <span>{patterns[i].name}</span>
              {button(
                'take-' + i,
                bag.pouch.length >= pouchSize ? 'Túi đầy' : 'Nhận',
                false,
                bag.pouch.length >= pouchSize,
              )}
            </div>
          ))}
          <p>
            Cánh hoa · {xpText(bag.petals)}
            {'\u2003'}In mẫu mới với 5 cánh hoa.
          </p>
          {bag.petals >= 5 && (
            <div role="group" className="world-row choice choice--words">
              {patterns.map(
                ({ name }, i) =>
                  ![...bag.pouch, ...bag.waiting].some((p) => p.pattern === i) && button('print-' + i, name),
              )}
            </div>
          )}
        </>
      )}
      {tab === 'ink' && (
        <>
          <p>
            Mỗi 5 quái nhận 1 tro. Thử ấn sau mỗi 12 phần thưởng ({h.remainder}/12) hoặc khi nhận đủ thưởng cổng. Lượt
            12 chắc chắn rơi nếu trượt liên tiếp.
          </p>
          {!h.quests.includes('seal') && button('seal', 'Khắc vân đào · 1 ấn', false, !h.seals)}
          <div role="group" className="world-row choice choice--words">
            {families.map(
              (a) =>
                h.quests.includes('master-' + a) &&
                button('style-master-' + a, v(familyName[a]), h.style === 'master-' + a),
            )}
          </div>
          {recipe('dye')}
          {recipe('ink')}
          {recipe('shrine')}
          <div role="group" className="world-row choice choice--words">
            {button('style-', 'Mặc định', !h.style)}
            {h.quests.includes('seal') && button('style-seal', 'Vân đào', h.style === 'seal')}
            {(['ink', 'dye'] as const).map(
              (k) => h.owned.includes(k) && button('style-' + k, v(recipes[k][2]), h.style === k),
            )}
          </div>
        </>
      )}
      <h3 className="display">{v('Bộ kiếm')}</h3>
      <div role="group" className="world-row choice choice--words">
        {[0, 1, 2].map((i) =>
          button(
            'preset-' + i,
            'Bộ ' +
              (i + 1) +
              (i >= presetCount(h) ? (i === 1 ? ' · 1.200' : ' · 6.000') + (h.journey?.active ? ' tu vi' : ' XP') : ''),
            h.active === i,
            i >= presetCount(h),
          ),
        )}
      </div>
    </>
  );
}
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
    t = useT('world');
  const ferry = marks(area).ferry;
  const away = distance(self, ferry);
  const sailing = group.length > 1 && group.some((m) => within(m, area) && (m.goal === 'ferry' || m.boat === 'ready'));
  const ready = group.filter((m) => m.online !== false && within(m, area) && m.boat === 'ready').length;
  function health(id: string) {
    const a = actors.find((a) => a.id === id);
    return a ? ' · ' + a.hp + '/' + a.max : ' · HP chưa cập nhật';
  }
  function status(m: Team['members'][number]) {
    if (m.online === false) return 'Đang nối lại…';
    if (m.arena) return t('glossary.arena');
    if (m.area !== area) return marks(m.area).dock.label;
    if (!sailing || !m.boat) return marks(area)[m.goal]?.label ?? marks(area).dock.label;
    if (m.boat === 'away') return 'Cách thuyền ' + Math.ceil(distance(m, ferry)) + ' m';
    return {
      fallen: 'Đợi hồi sinh',
      unlit: 'Chưa đủ ba đèn',
      fighting: 'Đang giao tranh',
      ready: 'Sẵn sàng lên thuyền',
    }[m.boat];
  }
  return (
    <>
      <p className="settings__label">Thành viên · {group.length}/4</p>
      {canGreet(hero.xp) && (
        <div className="world-row choice choice--words">
          <button className="choice__option" onClick={salute} disabled={!salute}>
            {salute ? 'Thi lễ' : 'Thi lễ sau giao tranh'}
          </button>
        </div>
      )}
      {sailing ? (
        <>
          <p>
            Thuyền · {ready}/{group.length} sẵn sàng. Cả nhóm cần đủ ba đèn, ngoài giao tranh và cách thuyền tối đa{' '}
            {boardingRadius} m. {group[0].id === self.id ? 'Bạn là trưởng nhóm.' : 'Trưởng nhóm sẽ đưa cả nhóm đi.'}
          </p>
        </>
      ) : (
        <p>Mời nhân vật gần bạn. Mỗi người nhận phần thưởng dựa trên đóng góp riêng.</p>
      )}
      {group.length > 1 && away > boardingRadius && (sailing || area === 'lake' || hero.quests.includes('gate')) && (
        <div className="world-row choice choice--words">
          <button className="choice__option" onClick={track}>
            Ghim thuyền · {Math.ceil(away)} m
          </button>
        </div>
      )}
      {team?.invite && (
        <>
          <h3 className="display">{team.invite.name} mời bạn</h3>
          <div role="group" className="world-row choice choice--words">
            <button className="choice__option" onClick={() => send('accept')}>
              Đồng ý
            </button>
            <button className="choice__option" onClick={() => send('decline')}>
              Từ chối
            </button>
          </div>
        </>
      )}
      {selected && !group.some((m) => m.id === selected) && <p>Người này đã rời nhóm.</p>}
      {group
        .map((m, i) => ({ m, i }))
        .sort((a, b) => Number(b.m.id === selected) - Number(a.m.id === selected))
        .map(({ m, i }) => (
          <div className="settings__line world-recipe" key={m.id} data-selected={m.id === selected || undefined}>
            <b>
              {i === 0 && (
                <>
                  <Mark of="hollow" says="Trưởng nhóm" />{' '}
                </>
              )}
              {m.name} {m.online !== false && within(m, area) && health(m.id)}
            </b>
            {m.craft && <span>{m.craft}</span>}
            <span>{status(m)}</span>
            {selected === m.id && within(m, area) && m.online !== false && (
              <span>
                {Math.ceil(distance(self, actors.find((a) => a.id === m.id) ?? m))} m ·{' '}
                {actors.some((a) => a.id === m.id) ? 'Ở gần' : 'Vị trí gần nhất'}
              </span>
            )}
            {go && m.id !== self.id && within(m, area) && m.online !== false && (
              <button className="choice__option" onClick={() => go(m.id)}>
                Đi tới
              </button>
            )}
            {i > 0 && group[0].id === self.id && (
              <button className="choice__option" disabled={m.online === false} onClick={() => send('lead-' + m.id)}>
                Trao quyền
              </button>
            )}
          </div>
        ))}
      {group.length > 1 && (
        <div role="group" className="world-row choice choice--words">
          {['Đến đây', 'Nguy hiểm', 'Về bến', 'leave'].map((v) => (
            <button className="choice__option" key={v} onClick={() => send(v)}>
              {v === 'leave' ? 'Rời nhóm' : v}
            </button>
          ))}
        </div>
      )}
      {children}
      <h3 className="display">Ở gần</h3>
      {!actors.some((a) => a.kind === 'ronin' && a.id !== self.id && !group.some((m) => m.id === a.id)) && (
        <p>Chưa có nhân vật nào khác ở gần.</p>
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
              Mời
            </button>
          </div>
        ))}
      <h3 className="display">Dẫn lối qua hồ</h3>
      <p>
        {hero.week >= guideWeek(serverNow())
          ? 'Đã nhận ấn hướng dẫn tuần này. '
          : hero.quests.includes('lake') && hero.quests.includes('warden')
            ? 'Bạn có thể hướng dẫn đồng đội. '
            : 'Gióng chuông ở Miếu cổ và hạ Thạch Vệ để mở hướng dẫn. '}
        Đứng trong vòng 8 m quanh miếu khi đồng đội gióng chuông lần đầu để nhận 1 ấn mỗi tuần. Có thể dùng ấn khắc vân
        đào tại lò rèn.
      </p>
    </>
  );
}
