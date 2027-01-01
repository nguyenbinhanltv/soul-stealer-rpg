/** Whom one can fight in the arena: a stranger that is searched for, a friend, or a machine or a shadow meanwhile. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Say } from '../i18n';
import { useT } from '../i18n/useT';
import { serverNow } from '../net/world';
import { current, strength, type Family, type Hero } from '../world/build';
import { callingOf, callings, type Calling } from '../world/callings';
import { charmName, weaponName } from '../world/compare';
import { classFor, enabled, picksClass } from '../world/journey';
import { HZ } from '../world/protocol';
import { thing } from '../world/say';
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
import { BladeChoice, Counted, StrengthChoice } from './WorldVersus';
import { Lend } from './WorldLend';
import { useMediaQuery } from './hooks';
import { useWords } from './words';
import { lastStream } from './arena/streams';
import { Button } from './parts/Button';
import { Choice } from './parts/Choice';

type Send = (s: string) => void;
/** Kept with the result only, to see later whether one way of playing has it harder. */
export const useDevice = () => (useMediaQuery('(pointer: coarse)') ? ':touch' : ':desk');
/** With what one goes into the next match. */
export interface Arms {
  blade: Family;
  even: boolean;
  /** As whom, in a match with equal numbers. Nobody has to choose: without it he stays what he is. */
  calling?: Calling;
  /** Whether the search is for a match that counts for the place, and whether one on the other ladder would do as well. */
  ranked?: boolean;
  both?: boolean;
  /** How well a shadow is to play. */
  level: Level;
}

type Terms = Pick<Arms, 'even' | 'calling'>;
/** As whom somebody goes into a match on these terms. */
export const classIn = (hero: Hero, { even, calling }: Terms) => (even ? classFor(hero, calling) : callingOf(hero));
/** Said after the blade of an order: whether both fight with equal numbers, and then as whom. */
export const termsOf = (hero: Hero, terms: Terms) => (terms.even ? ':even' + (picksClass(hero) ? ':' + classIn(hero, terms) : '') : '');
/** The terms are those of whoever has asked, so an answer names nothing but the class. */
export const answerTo = (hero: Hero, terms: Terms) => (picksClass(hero) ? termsOf(hero, terms) : '');

/** How far the search has come: the clock, whom it can meet by now, and what comes next. */
export function Searching({ search, others = 0, waiting, hero, tick, send }: { search: Search; others?: number; waiting?: ArenaView['waiting']; hero: Hero; tick: number; send: Send }) {
  const t = useT('world'),
    { near, far, widens } = searching,
    waited = Math.max(0, (tick - search.since) / HZ),
    // What comes if nobody does. In a match for the place no machine ever stands.
    last = search.ranked ? searching.shade : searching.machine,
    [a, b] = span(search.might, search.reach).map(count),
    share = (seconds: number) => (100 * Math.min(last, seconds)) / last + '%';
  // On a phone the button that begins it, and whatever else he has scrolled to, may lie far below the top of the page.
  const part = useRef<HTMLElement>(null);
  // Newer browsers answer with a promise, which is nothing to clean up with.
  useEffect(() => void part.current?.parentElement?.firstElementChild?.scrollIntoView({ block: 'start' }), [search.since, !!search.wide]);
  const range = search.reach === near ? t('arena.range', { a, b }) : t('arena.widened', { n: search.reach, a, b });
  // Where there are two ladders, those on the other one are not for him.
  const { ranked = 0, fair = 0 } = waiting ?? {},
    there = search.ranked ? (search.even ? fair : ranked) : others;
  const as = search.calling && { calling: t(`glossary.${search.calling}`) };
  return (
    <section ref={part} className="hub-search">
      {search.wide && <Wide {...{ search, tick, send }} wide={search.wide} />}
      <h3 className="display">
        {t(search.ranked ? 'ranked.searching' : 'arena.searching')} <time>{clock(waited)}</time>
      </h3>
      <p>
        {search.even ? t('arena.anybody') : range}
        {as && '. ' + (search.both ? t('ranked.asIfEven', as) : t('arena.searchesAs', as))}
      </p>
      {!search.even && !search.wide && search.might > strength(hero).total && <p className="hub-soft">{t('arena.strongest')}</p>}
      {/* With equal numbers and for a place nothing else comes, however long it takes. */}
      {!(search.ranked && search.even) && (
        <div className="hub-search__way" aria-hidden="true">
          <i style={{ width: share(waited) }} />
          <ol>
            <li>{search.even ? '0:00' : t('arena.within', { n: near })}</li>
            {!search.even && (
              <li data-on={waited >= widens} style={{ left: share(widens) }}>
                {t('arena.widens', { time: clock(widens), n: far })}
              </li>
            )}
            <li data-on={waited >= last}>{t(search.ranked ? 'arena.shadeAt' : 'arena.machineAt', { time: clock(last) })}</li>
          </ol>
        </div>
      )}
      {/* In one line, or the button below it would leave the screen of a phone. */}
      <p className="hub-soft">
        {search.both ? t('ranked.each', { own: ranked, even: fair }) : there ? t('arena.others', { n: there }) : t('arena.alone')}
        {!search.ranked && !search.wide && '. ' + (waited < last + 1 ? t('arena.machineSoon', { n: Math.max(1, Math.ceil(last - waited)) }) : t('arena.machineWaits'))}
      </p>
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
      <p className="hub-soft">{t('arena.bothBest')}</p>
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
export const beside = (t: Say, mine: number, theirs: number) =>
  mine === theirs ? t('arena.alike') : t(theirs > mine ? 'arena.stronger' : 'arena.weaker', { n: apart(mine, theirs) });

type Bringing = { hero: Hero; arms: Arms; bring: (arms: Arms) => void };
/** A choice with what it is about beside it. */
export const Asked = ({ about, children }: { about: string; children: ReactNode }) => (
  <div className="hub-arms">
    <span aria-hidden="true">{about}</span>
    {children}
  </div>
);
/** `even` is given where the terms are not those of his next match: a shadow is fought with the own strength, and whoever is
 * asked takes what the other one has chosen. */
type Chosen = Bringing & { even?: boolean };
export function Blade({ hero, arms, bring, even = arms.even }: Chosen) {
  const t = useT('world'),
    calling = classIn(hero, { ...arms, even }),
    label = t(`arena.${calling}Family`);
  return (
    <Asked about={label}>
      <BladeChoice hero={hero} as={calling} label={label} value={arms.blade} onChange={(blade) => bring({ ...arms, blade })} />
    </Asked>
  );
}
/** As whom he fights the next match with equal numbers. Nothing at all where that is not a choice. */
export function ClassChoice({ hero, arms, bring, even = arms.even }: Chosen) {
  const t = useT('world');
  if (!even || !picksClass(hero)) return null;
  return (
    <Asked about={t('glossary.calling')}>
      <Choice<Calling>
        label={t('glossary.calling')}
        className="choice--words"
        options={callings.map((value) => ({ value, name: t(`glossary.${value}`), content: t(`glossary.${value}`) }))}
        value={classIn(hero, { ...arms, even })}
        onChange={(calling) => bring({ ...arms, calling })}
      />
    </Asked>
  );
}
/** A fight that counts for nothing, at any time and above all while nobody is there. */
export function Shade({ hero, offered, arms, bring, send }: Bringing & { offered?: Search['shade']; send: Send }) {
  const t = useT('world'),
    device = useDevice(),
    { blade, level } = arms;
  return (
    <section className="hub-shade">
      <h3 className="display">{t('arena.shade')}</h3>
      {offered && (
        <>
          <p>{t('arena.meanwhile')}</p>
          <p>
            {offered.name && t('arena.shadowOf', { name: offered.name }) + ', '}
            {t(`glossary.${offered.calling}`)}, {t('glossary.power')} {count(offered.might)}
          </p>
        </>
      )}
      <p className="hub-soft">{t('arena.shadeText')}</p>
      <Button primary onClick={() => send('vs:shade:' + blade + ':' + level + device)}>
        {t('arena.shade')}
      </Button>
      <Blade {...{ hero, arms, bring }} even={false} />
      <Asked about={t('arena.level')}>
        <Choice<Level>
          label={t('arena.level')}
          className="choice--words"
          options={levels.map((value) => ({ value, name: t(`arena.${value}`), content: t(`arena.${value}`) }))}
          value={level}
          onChange={(value) => bring({ ...arms, level: value })}
        />
      </Asked>
    </section>
  );
}
/** Whom others meet when they fight the shadow of this fighter: the set he wears, and his name if he lends it. */
export function OwnShade({ hero, lend }: { hero: Hero; lend: () => void }) {
  const t = useT('world'),
    say = useWords(hero);
  return (
    <section className="hub-shade" data-own>
      <h3 className="display">{t('arena.ownShade')}</h3>
      <p>
        {t(`glossary.${callingOf(hero)}`)}, {[thing(current(hero).pair[0]), weaponName(hero), charmName(hero)].map(say).join(', ')}
      </p>
      <p>
        {t('glossary.power')} {count(strength(hero).total)}. {hero.journey?.friends?.shade ? t('arena.lent', { name: hero.name }) : t('arena.nameless')}
      </p>
      <Lend hero={hero} toggle={lend} />
    </section>
  );
}
/** Whoever can be asked by name: friends wherever they are, and whoever else is in the arena. */
export function Rivals({ hero, view, friends, arms, send }: { hero: Hero; view?: ArenaView; friends?: FriendsView; arms: Arms; send: Send }) {
  const t = useT('world'),
    device = useDevice(),
    mine = strength(hero).total,
    // Nobody can be asked while somebody else still has to answer, or right after a match.
    waits = !!(view?.out || friends?.out) || (hero.journey?.record?.protection ?? 0) > serverNow(),
    known = friends?.friends ?? [],
    others = view?.peers.filter((p) => !known.some((f) => f.id === p.id)) ?? [];
  const row = (p: Friend, order: string) => (
    <li key={p.id} className="hub-rival">
      <span>
        <b>{p.name}</b>
        <small>
          {[t(`glossary.${p.calling}`), beside(t, mine, p.might), p.party && t('arena.party'), p.arena && t('arena.there'), p.busy && t('arena.busy')]
            .filter(Boolean)
            .join(', ')}
        </small>
      </span>
      <span className="display">
        <span className="sr-only">{t('glossary.power')}</span> {count(p.might)}
      </span>
      <Button disabled={waits || p.busy} onClick={() => send(order + arms.blade + ':' + p.id + termsOf(hero, arms) + device)}>
        {t('arena.ask')} <span className="sr-only">{p.name}</span>
      </Button>
    </li>
  );
  return (
    <>
      <section>
        <h3 className="display">{t('arena.friends')}</h3>
        {known.length ? <ul className="hub-rivals">{known.map((p) => row(p, 'arena:ask:'))}</ul> : <p className="hub-soft">{t(enabled(hero, 'guild') ? 'arena.noFriends' : 'arena.noCompany')}</p>}
      </section>
      {others.length > 0 && (
        <section>
          <h3 className="display">{t('arena.present')}</h3>
          <ul className="hub-rivals">{others.map((p) => row(p, 'vs:invite:'))}</ul>
        </section>
      )}
    </>
  );
}

export const useArms = () => useState<Arms>(() => ({ blade: 'slash', even: lastStream() === 'even', level: 'used' }));
/** The same for the next match, as he has chosen. */
export function Counts({ hero, arms }: Omit<Bringing, 'bring'>) {
  return (
    <p className="hub-soft">
      <Counted hero={hero} even={arms.even} />
    </p>
  );
}
/** `settled`: whether both fight with equal numbers has been chosen above already. */
export function ArmsChoice({ hero, arms, bring, settled }: Bringing & { settled?: boolean }) {
  const t = useT('world');
  if (settled)
    return (
      <>
        <ClassChoice {...{ hero, arms, bring }} />
        <Blade {...{ hero, arms, bring }} />
      </>
    );
  return (
    <>
      <Blade {...{ hero, arms, bring }} />
      <Asked about={t('arena.strength')}>
        <StrengthChoice value={arms.even} onChange={(even) => bring({ ...arms, even })} />
      </Asked>
      <ClassChoice {...{ hero, arms, bring }} />
    </>
  );
}
