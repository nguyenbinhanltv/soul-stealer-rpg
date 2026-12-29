/** Whom one can fight in the arena: a stranger that is searched for, a friend, or a shadow meanwhile. */
import { useEffect, useRef, useState } from 'react';
import type { Say } from '../i18n';
import { useT } from '../i18n/useT';
import { strength, type Family, type Hero } from '../world/build';
import { enabled } from '../world/journey';
import { HZ } from '../world/protocol';
import {
  apart,
  levels,
  searching,
  span,
  type ArenaView,
  type Friend,
  type FriendsView,
  type Level,
  type Search,
} from '../world/versus';
import { clock, count } from './WorldBout';
import { BladeChoice, StrengthChoice } from './WorldVersus';
import { Lend } from './WorldLend';
import { useMediaQuery } from './hooks';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';

type Send = (s: string) => void;
/** Kept with the result only, to see later whether one way of playing has it harder. */
export const useDevice = () => (useMediaQuery('(pointer: coarse)') ? ':touch' : ':desk');
/** With what one goes into the next match. */
export interface Arms {
  blade: Family;
  even: boolean;
}

/** How far the search has come: the clock, whom it can meet by now, and what comes next. */
export function Searching({ search, others = 0, hero, tick, send }: { search: Search; others?: number; hero: Hero; tick: number; send: Send }) {
  const t = useT('world'),
    { near, far, widens, shade } = searching,
    waited = Math.max(0, (tick - search.since) / HZ),
    [a, b] = span(search.might, search.reach).map(count),
    share = (seconds: number) => (100 * Math.min(shade, seconds)) / shade + '%';
  // On a phone the button that begins it, and whatever else he has scrolled to, may lie far below the top of the page.
  const part = useRef<HTMLElement>(null);
  // Newer browsers answer with a promise, which is nothing to clean up with.
  useEffect(() => void part.current?.parentElement?.firstElementChild?.scrollIntoView({ block: 'start' }), [search.since, !!search.wide]);
  const range = search.reach === near ? t('arena.range', { a, b }) : t('arena.widened', { n: search.reach, a, b });
  return (
    <section ref={part} className="hub-search">
      {search.wide && <Wide {...{ search, tick, send }} wide={search.wide} />}
      <h3 className="display">
        {t('arena.searching')} <time>{clock(waited)}</time>
      </h3>
      <p>{search.even ? t('arena.anybody') : range}</p>
      {!search.even && !search.wide && search.might > strength(hero).total && <p className="hub-search__soft">{t('arena.strongest')}</p>}
      <div className="hub-search__way" aria-hidden="true">
        <i style={{ width: share(waited) }} />
        <ol>
          <li>{search.even ? '0:00' : t('arena.within', { n: near })}</li>
          {!search.even && (
            <li data-on={waited >= widens} style={{ left: share(widens) }}>
              {t('arena.widens', { time: clock(widens), n: far })}
            </li>
          )}
          <li data-on={waited >= shade}>{t('arena.shadeAt', { time: clock(shade) })}</li>
        </ol>
      </div>
      <p className="hub-search__soft">{others ? t('arena.others', { n: others }) : t('arena.alone')}</p>
      <Button onClick={() => send('vs:leave')}>{t('arena.stop')}</Button>
    </section>
  );
}
/** Seconds until the question lapses. */
export const remaining = ({ until }: Pick<NonNullable<Search['wide']>, 'until'>, tick: number) => Math.max(0, Math.ceil((until - tick) / HZ));
/** Nobody is near, but this one is there. It takes both to say yes. */
function Wide({ search, wide, tick, send }: { search: Search; wide: NonNullable<Search['wide']>; tick: number; send: Send }) {
  const t = useT('world'),
    { name, calling, might, yes } = wide;
  return (
    <div className="hub-offer">
      <h3 className="display">{t('arena.apart', { n: apart(search.might, might) })}</h3>
      <p>
        {name} · {t(`glossary.${calling}`)} · {t('glossary.power')} {count(might)} · {beside(t, search.might, might)}
      </p>
      <p className="hub-search__soft">{t('arena.bothBest')}</p>
      <p>
        {t('arena.lasts', { n: remaining(wide, tick) })} · {yes ? t('arena.taken', { name }) : t('arena.bothAgree')}
      </p>
      {!yes && (
        <div className="world-row">
          <Button primary onClick={() => send('vs:wide:yes')}>
            {t('arena.take')}
          </Button>
          <Button onClick={() => send('vs:wide:no')}>{t('arena.refuse')}</Button>
        </div>
      )}
    </div>
  );
}
const beside = (t: Say, mine: number, theirs: number) =>
  mine === theirs ? t('arena.alike') : t(theirs > mine ? 'arena.stronger' : 'arena.weaker', { n: apart(mine, theirs) });

type Offered = { hero: Hero; offered?: Search['shade']; blade: Family };
/** A fight that counts for nothing, at any time and above all while nobody is there. */
export function Shade({ hero, offered, blade, send, lend }: Offered & { send: Send; lend: () => void }) {
  const t = useT('world'),
    device = useDevice(),
    [level, choose] = useState<Level>('used');
  return (
    <section className="hub-shade">
      <h3 className="display">{t('arena.shade')}</h3>
      {offered && (
        <>
          <p>{t('arena.meanwhile')}</p>
          <p>
            {offered.name && t('arena.shadowOf', { name: offered.name }) + ' · '}
            {t(`glossary.${offered.calling}`)} · {t('glossary.power')} {count(offered.might)}
          </p>
        </>
      )}
      <p className="hub-search__soft">{t('arena.shadeText')}</p>
      <Choice<Level>
        label={t('arena.level')}
        className="choice--words"
        options={levels.map((value) => ({ value, name: t(`arena.${value}`), content: t(`arena.${value}`) }))}
        value={level}
        onChange={choose}
      />
      <Button primary={!!offered} onClick={() => send('vs:shade:' + blade + ':' + level + device)}>
        {t('arena.shade')}
      </Button>
      <Lend hero={hero} toggle={lend} />
    </section>
  );
}
/** Whoever can be asked by name: friends wherever they are, and whoever else is in the arena. */
export function Rivals({ hero, view, friends, arms, send }: { hero: Hero; view?: ArenaView; friends?: FriendsView; arms: Arms; send: Send }) {
  const t = useT('world'),
    device = useDevice(),
    mine = strength(hero).total,
    known = friends?.friends ?? [],
    others = view?.peers.filter((p) => !known.some((f) => f.id === p.id)) ?? [];
  const row = (p: Friend, order: string) => (
    <div key={p.id} className="hub-rival">
      <span>
        {p.name} · {t(`glossary.${p.calling}`)}
      </span>
      <span>
        {t('glossary.power')} {count(p.might)}
      </span>
      <small>
        {[beside(t, mine, p.might), p.party && t('arena.party'), p.arena && t('glossary.arena'), p.busy && t('arena.busy')]
          .filter(Boolean)
          .join(' · ')}
      </small>
      <Button disabled={p.busy} onClick={() => send(order + arms.blade + ':' + p.id + (arms.even ? ':even' : '') + device)}>
        {t('arena.ask', { name: p.name })}
      </Button>
    </div>
  );
  return (
    <section>
      <h3 className="display">{t('arena.friends')}</h3>
      {known.length ? known.map((p) => row(p, 'arena:ask:')) : <p className="hub-search__soft">{t('arena.noFriends')}</p>}
      {others.length > 0 && (
        <>
          <h3 className="display">{t('arena.present')}</h3>
          {others.map((p) => row(p, 'vs:invite:'))}
        </>
      )}
    </section>
  );
}

export const useArms = () => useState<Arms>({ blade: 'slash', even: false });
export function ArmsChoice({ hero, arms, bring }: { hero: Hero; arms: Arms; bring: (arms: Arms) => void }) {
  const t = useT('world');
  return (
    <>
      <BladeChoice hero={hero} value={arms.blade} onChange={(blade) => bring({ ...arms, blade })} />
      <StrengthChoice value={arms.even} onChange={(even) => bring({ ...arms, even })} />
      <p>
        {t(arms.even ? 'arena.evenText' : 'arena.ownText')} {enabled(hero, 'relics') && t('arena.relicsText')}
      </p>
    </>
  );
}
