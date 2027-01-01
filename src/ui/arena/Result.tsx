/** How a match went, over the empty stage: what decided it, its rounds, how strong both were, every blow, and what comes next. */
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { Say } from '../../i18n';
import { useT } from '../../i18n/useT';
import type { Hero } from '../../world/build';
import { picksClass } from '../../world/journey';
import { thrown, type Blows, type Counted } from '../../world/tally';
import { advantage, changed, leftIn, share, timedOut, verdictOf } from '../../world/verdict';
import { apart, type ArenaView, type Corner, type Outcome, type Round, type Side } from '../../world/versus';
import { Button } from '../parts/Button';
import { Choice } from '../parts/Choice';
import { Meter } from '../parts/Meter';
import { Menu } from '../screens/Menu';
import type { Notice } from '../hub/Frame';
import { clock, count, sideOf } from '../WorldBout';
import { beside, termsOf, useDevice } from '../WorldRivals';
import { kept, useWords } from '../words';
import { ladderOf } from '../../world/ranks';
import { RankChange, rankedOrder, verdictOn } from './Ranked';
import { standingOn } from './streams';
import { useRematch } from './rematch';

/** What kind of match it was. Whose shadow it was is only said if that one has lent the name. */
const kind = (t: Say, { shade, machine, even, ranked }: Outcome, name: string) =>
  machine
    ? t('arena.kindMachine', { level: t(`arena.${machine}`).toLowerCase() })
    : shade && name
      ? t('arena.kindShadeOf', { name })
      : t(shade ? 'arena.kindShade' : ranked ? (even ? 'ranked.kindFair' : 'ranked.kindOf') : even ? 'arena.kindEven' : 'glossary.arena');
/** What the server says about the match has all been said already, except that the first one a day with somebody earns a medal. */
function recorded({ journey }: Hero, { id }: Outcome) {
  const { last, pairs } = journey!.record!,
    entry = last.find((m) => m.id === id);
  return { entry, medal: !!entry && pairs.some((p) => p.at === entry.at) };
}
/** The one plain fact that decided it. */
function why(t: Say, last: Outcome, side: Side, me: string, name: string, counted?: Counted): string {
  const v = verdictOf(last, side, me, counted);
  if (v.why === 'left') {
    if (last.idle) return v.mine ? t('ranked.whyYouIdle') : t('ranked.whyTheyIdle', { name });
    return v.mine ? t('arena.whyYouLeft') : t('arena.whyTheyLeft', { name });
  }
  if (v.why === 'even') return t(v.each ? 'arena.whyEven' : 'arena.whyNobody');
  if ('round' in v) {
    const { mine, round: n, left } = v,
      time = clock(v.seconds);
    if (v.why === 'fell') return t(mine ? 'arena.whyYouFelled' : 'arena.whyTheyFelled', { name, n, time, left });
    return mine ? t('arena.whyYourClock', { n, left }) : t('arena.whyTheirClock', { name, n, left });
  }
  const by = last.sides[v.why === 'struck' ? side : 1 - side],
    blow = t(`arena.${by.calling}Second`),
    { n, of } = v;
  if (by.arts && v.blow === 'second') {
    if (v.why === 'avoided') return t('arena.whyAvoidedSkills', { n, of, name });
    const { damage } = v;
    return v.why === 'struck' ? t('arena.whyStruckSkills', { n, of, name, damage }) : t('arena.whySufferedSkills', { n, of, damage });
  }
  if (v.why === 'avoided') return v.blow === 'second' ? t('arena.whyAvoided', { n, of, blow, name }) : t('arena.whyAvoidedPlain', { n, of, name });
  const { damage } = v;
  if (v.why === 'struck')
    return v.blow === 'second' ? t('arena.whyStruck', { n, of, blow, name, damage }) : t('arena.whyStruckPlain', { n, of, name, damage });
  return v.blow === 'second' ? t('arena.whySuffered', { n, of, blow, damage }) : t('arena.whySufferedPlain', { n, of, damage });
}

/** What was left when it ended, or by how much it was won when the time was up. */
function fact(t: Say, r: Round, side: Side) {
  const [mine, theirs] = leftIn(r, side),
    n = share(Math.abs(mine - theirs)),
    time = clock(r.duration);
  if (r.winner === null) return t(timedOut(r) ? 'arena.timeLevel' : 'arena.bothFell');
  if (timedOut(r)) return t(r.winner === side ? 'arena.timeAhead' : 'arena.timeBehind', { n });
  return r.winner === side ? t('arena.leftYours', { time, n: share(mine) }) : t('arena.leftTheirs', { time, n: share(theirs) });
}
function Rounds({ rounds, side }: { rounds: Round[]; side: Side }) {
  const t = useT('world');
  return (
    <ol className="result__rounds">
      {rounds.map((r, i) => (
        <li key={i} data-won={r.winner === null ? undefined : r.winner === side}>
          <span>
            <i className="lozenge" data-on /> {t('arena.round', { n: i + 1 })}
          </span>
          <b className="display">{t(r.winner === null ? 'arena.draw' : r.winner === side ? 'arena.victory' : 'arena.defeat')}</b>
          <small>{fact(t, r, side)}</small>
        </li>
      ))}
    </ol>
  );
}

/** Of whoever is stronger: what it is made of. */
function made(t: Say, strong: Corner, weak: Corner) {
  const { health, blow } = advantage(strong, weak),
    alike = strong.calling === weak.calling,
    n = Math.abs(blow);
  const more = health && t(health > 0 ? 'arena.moreHealth' : 'arena.lessHealth', { n: Math.abs(health) }),
    harder =
      blow &&
      (blow > 0 ? t(alike ? 'arena.heavier' : 'arena.heavierFor', { n }) : t(alike ? 'arena.lighter' : 'arena.lighterFor', { n }));
  if (more && harder) return t(health > 0 === blow > 0 ? 'arena.gapAnd' : 'arena.gapBut', { a: more, b: harder });
  const one = more || harder;
  return one ? t('arena.gapOnly', { a: one[0].toUpperCase() + one.slice(1) }) : null;
}
type Strengths = { last: Outcome; side: Side; name: string };
/** With another set he was another fighter, so each round has a line of its own. */
function MightEach({ last: { rounds }, side, name }: Strengths) {
  const t = useT('world');
  return (
    <table className="result__sets">
      <thead>
        <tr>
          <td>{t('glossary.power')}</td>
          <th scope="col">{t('arena.you')}</th>
          <th scope="col">{name}</th>
          <td />
        </tr>
      </thead>
      <tbody>
        {rounds.map(({ might }, i) => (
          <tr key={i}>
            <th scope="row">{t('arena.round', { n: i + 1 })}</th>
            <td>{count(might[side])}</td>
            <td>{count(might[1 - side])}</td>
            <td>{beside(t, might[side], might[1 - side])}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
function Might({ last: { sides }, side, name }: Strengths) {
  const t = useT('world'),
    [mine, theirs] = [sides[side], sides[1 - side]],
    gap = apart(mine.might, theirs.might),
    ahead = mine.might > theirs.might;
  return (
    <div className="result__might">
      <p>
        {t('arena.mightYours')} <b className="display">{count(mine.might)}</b>
      </p>
      <p>
        {t('arena.mightTheirs', { name })} <b className="display">{count(theirs.might)}</b>
      </p>
      <p className="result__gap">
        <b>{!gap ? t('arena.gapNone') : ahead ? t('arena.gapYours', { n: gap }) : t('arena.gap', { name, n: gap })}</b>{' '}
        {!!gap && <span>{ahead ? made(t, mine, theirs) : made(t, theirs, mine)}</span>}
      </p>
    </div>
  );
}

/** What somebody has struck with. Whatever did not hit was parried or dodged, so all of it adds up. */
type HitsProps = { by: Corner; blows: Blows; title: string; stopped: ReactNode; foe?: boolean; open: boolean };
function Hits({ by, blows, title, stopped, foe, open }: HitsProps) {
  const t = useT('world'),
    { plain, second } = blows;
  return (
    <section className="result__hits" data-foe={foe} data-open={open} aria-label={title}>
      <h3 className="display">{title}</h3>
      <small>{t('arena.damage', { n: plain.damage + second.damage })}</small>
      {([[t('arena.basic'), plain], [t(by.arts ? 'arena.allSkills' : `arena.${by.calling}Second`), second]] as const).map(([name, blow]) => (
        <p key={name}>
          <span>{name}</span>
          <Meter label={name} value={thrown(blow) && blow.hit / thrown(blow)} text={t('arena.hits', { n: blow.hit, of: thrown(blow) })} />
          <span aria-hidden="true">
            {blow.hit} / {thrown(blow)}
          </span>
        </p>
      ))}
      <small className="result__stopped">{stopped}</small>
    </section>
  );
}
const stopped = ({ plain, second }: Blows) => ({ a: plain.parried + second.parried, b: plain.dodged + second.dodged });
/** Beside each other, or on a phone one after the other. */
function Struck({ last, side, name, counted }: Strengths & { counted: Counted }) {
  const t = useT('world'),
    [whose, show] = useState<'mine' | 'theirs'>('mine');
  const title = { mine: t('arena.yourHits'), theirs: t('arena.theirHits', { name }) };
  return (
    <div className="result__blows" data-skills={last.sides[side].arts}>
      <Choice<keyof typeof title>
        label={t('arena.blows')}
        className="choice--words"
        options={(['mine', 'theirs'] as const).map((value) => ({ value, name: title[value], content: title[value] }))}
        value={whose}
        onChange={show}
      />
      <Hits
        by={last.sides[side]}
        blows={counted.mine}
        title={title.mine}
        stopped={t('arena.theyStopped', { name, ...stopped(counted.mine) })}
        open={whose === 'mine'}
      />
      <Hits
        by={last.sides[1 - side]}
        blows={counted.theirs}
        title={title.theirs}
        stopped={t('arena.youStopped', stopped(counted.theirs))}
        open={whose === 'theirs'}
        foe
      />
    </div>
  );
}

interface ResultProps {
  last: Outcome;
  me: string;
  hero: Hero;
  counted?: Counted;
  view?: ArenaView;
  touch: boolean;
  /** False while a page lies over it or the connection is gone. */
  open: boolean;
  busy: boolean;
  /** How well the shadow played. */
  level: string;
  /** He would take a match on either ladder. */
  both?: boolean;
  notice?: Notice;
  /** Somebody else waits for an answer. */
  called: boolean;
  /** Health and danger, where he reads it in the middle of the open world. */
  safety?: ReactNode;
  send: (s: string) => void;
  /** To the page of the arena, or back to where he stands. */
  close: () => void;
  /** Out of it, to the lobby. */
  exit: () => void;
  shift: (offset: number) => void;
}
export function Result({ last, me, hero, counted, view, touch, open, busy, level, both, notice, called, safety, send, close, exit, shift }: ResultProps) {
  const t = useT('world'),
    device = useDevice(),
    ref = useRef<HTMLElement>(null),
    main = useRef<HTMLDivElement>(null);
  const side = sideOf(last, me),
    foe = last.sides[1 - side],
    name = last.machine ? t('arena.machine') : last.shade ? t('arena.shadow') : foe.name,
    wins = { mine: last.score[side], theirs: last.score[1 - side] },
    about = { last, side, name },
    place = standingOn(view, ladderOf(last));
  const words = useWords(hero),
    { entry, medal } = recorded(hero, last),
    ash = verdictOn(hero, last)?.ash,
    // As it is told on this page, which is not the sentence that is kept beside it.
    told = [entry && words(kept(entry.summary, entry.said && [entry.said])), ash && t('receipts.arena', { ash })],
    said = told.some((text) => text && notice?.text.startsWith(text)) ? undefined : notice;
  const [rematch, blade, press] = useRematch({ last, me, hero, view, device, level, send });
  useLayoutEffect(() => {
    if (open) ref.current?.focus({ preventScroll: true });
  }, [open]);
  const { is } = rematch,
    asked = is === 'asked' && (rematch.again ? 'arena.wants' : view!.from!.even ? 'arena.asksEven' : 'arena.asks');
  useLayoutEffect(() => {
    // The button he has pressed gives way to another one, and the keys go on from here.
    if (open && document.activeElement === document.body) ref.current?.focus({ preventScroll: true });
  }, [is]);
  // He stands beside what is read, if there is room for that.
  useLayoutEffect(() => {
    const place = () => {
      const { right } = main.current!.getBoundingClientRect();
      shift(right < 0.7 * innerWidth ? -right / 2 : 0);
    };
    place();
    addEventListener('resize', place);
    return () => {
      removeEventListener('resize', place);
      shift(0);
    };
  }, [shift]);
  const title = last.forfeited
    ? t(last.winner === side ? 'arena.victory' : 'arena.defeat')
    : t(last.winner === null ? 'arena.drawn' : last.winner === side ? 'arena.won' : 'arena.lost', wins);
  const search = () => {
    const terms = { even: !!last.even, calling: last.sides[side].calling };
    send(last.ranked ? rankedOrder(hero, { blade, ...terms, both }, device) : `vs:open:${blade}${termsOf(hero, terms)}${device}`);
    close();
  };
  const enter = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' || e.repeat || e.target !== ref.current) return;
    e.preventDefault();
    ref.current!.querySelector<HTMLElement>('.button--primary')?.click();
  };
  const hint = touch ? undefined : 'Enter';
  return (
    <div onKeyDown={enter}>
      <Menu ref={ref} className="result" open={open} modal labelledBy="result-title">
        <div ref={main} className="result__main">
          <header>
            <small>
              {kind(t, last, foe.name)}
              {/* Where strengths are equal, a phone writes a long name out in full nowhere else. */}
              {last.even && !last.shade && ' · ' + foe.name}
              {medal && '. ' + t('arena.medal')}
            </small>
            <h2 className="result__title display" id="result-title">
              {title}
            </h2>
            {last.even && picksClass(hero) && (
              <p className="result__soft">{t('arena.asClasses', { mine: t(`glossary.${last.sides[side].calling}`), theirs: t(`glossary.${foe.calling}`) })}</p>
            )}
            <p>{why(t, last, side, me, name, counted)}</p>
          </header>
          {last.rounds.length > 0 && <Rounds rounds={last.rounds} side={side} />}
          <RankChange hero={hero} last={last} standing={place} />
        </div>
        <div className="result__more">
          {!last.even && (changed(last) ? <MightEach {...about} /> : <Might {...about} />)}
          {counted ? (
            <Struck {...about} counted={counted} />
          ) : (
            !last.forfeited && <p className="result__soft">{t('arena.uncounted')}</p>
          )}
        </div>
        <footer className="result__next" role="group">
          {last.home ? (
            <Button primary hint={hint} onClick={close}>
              {t('hub.close')}
            </Button>
          ) : (
            <>
              {is === 'sent' || is === 'resting' ? (
                <button type="button" className="result__waits display" onClick={press}>
                  {is === 'sent' ? t('arena.asked', { name, seconds: rematch.seconds }) : t('arena.againIn', { seconds: rematch.seconds })}
                </button>
              ) : (
                is !== 'barred' && (
                  <Button primary hint={hint} sending={busy} onClick={press}>
                    {t(is === 'asked' ? 'arena.accept' : 'arena.again')}
                  </Button>
                )
              )}
              {!view?.search && (
                <Button
                  primary={is === 'barred'}
                  hint={is === 'barred' ? hint : undefined}
                  sending={busy}
                  // The next one for the place goes by the points after this one.
                  disabled={last.ranked && !place}
                  onClick={search}
                >
                  {t('arena.another')}
                </Button>
              )}
              <Button onClick={close}>{t(called && is !== 'asked' ? 'arena.answer' : 'glossary.arena')}</Button>
              <Button onClick={exit}>{t('arena.lobby')}</Button>
            </>
          )}
          <p role={said?.refused ? 'alert' : 'status'} data-refused={said?.refused}>
            {said?.text ?? (asked ? t(asked, { name }) : is === 'barred' && !last.home ? t('arena.notNow', { name }) : '')}
          </p>
          {safety && <div className="result__safety">{safety}</div>}
        </footer>
      </Menu>
    </div>
  );
}
