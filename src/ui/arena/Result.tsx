/** How a match went, over the empty stage: what decided it, its rounds, how strong both were, every blow, and what comes next. */
import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import type { Say } from '../../i18n';
import { useT } from '../../i18n/useT';
import type { Hero } from '../../world/build';
import { thrown, type Blows, type Counted } from '../../world/tally';
import { advantage, leftIn, share, timedOut, verdictOf } from '../../world/verdict';
import { apart, type ArenaView, type Corner, type Outcome, type Round, type Side } from '../../world/versus';
import { Button } from '../parts/Button';
import { Meter } from '../parts/Meter';
import { Menu } from '../screens/Menu';
import type { Notice } from '../hub/Frame';
import { clock, count, sideOf } from '../WorldBout';
import { useDevice } from '../WorldRivals';
import { useRematch } from './rematch';

/** What kind of match it was. Whose shadow it was is only said if that one has lent the name. */
const kind = (t: Say, { shade, even }: Outcome, name: string) =>
  shade && name ? t('arena.kindShadeOf', { name }) : t(shade ? 'arena.kindShade' : even ? 'arena.kindEven' : 'glossary.arena');
/** What the server says about the match has all been said already, except that the first one a day with somebody earns a medal. */
function recorded({ journey }: Hero, { id }: Outcome) {
  const { last, pairs } = journey!.record!,
    entry = last.find((m) => m.id === id);
  return { summary: entry?.summary, medal: !!entry && pairs.some((p) => p.at === entry.at) };
}
/** The one plain fact that decided it. */
function why(t: Say, last: Outcome, side: Side, me: string, name: string, counted?: Counted): string {
  const v = verdictOf(last, side, me, counted);
  if (v.why === 'left') return v.mine ? t('arena.whyYouLeft') : t('arena.whyTheyLeft', { name });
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
  if (r.winner === null) return t('arena.timeLevel');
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
function Might({ mine, theirs, name }: { mine: Corner; theirs: Corner; name: string }) {
  const t = useT('world'),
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
        <b>{!gap ? t('arena.gapNone') : ahead ? t('arena.gapYours', { n: gap }) : t('arena.gap', { name, n: gap })}</b>
        {!!gap && <span>{ahead ? made(t, mine, theirs) : made(t, theirs, mine)}</span>}
      </p>
    </div>
  );
}

/** What somebody has struck with. Whatever did not hit was parried or dodged, so all of it adds up. */
function Hits({ by, blows, title, stopped, foe }: { by: Corner; blows: Blows; title: string; stopped: ReactNode; foe?: boolean }) {
  const t = useT('world'),
    { plain, second } = blows;
  return (
    <section className="result__hits" data-foe={foe}>
      <h3 className="display">{title}</h3>
      <small>{t('arena.damage', { n: plain.damage + second.damage })}</small>
      {([[t('arena.basic'), plain], [t(`arena.${by.calling}Second`), second]] as const).map(([name, blow]) => (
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
  notice?: Notice;
  /** Somebody else waits for an answer. */
  called: boolean;
  send: (s: string) => void;
  /** To the page of the arena, or back to where he stands. */
  close: () => void;
  /** Out of it, to the lobby. */
  exit: () => void;
  shift: (offset: number) => void;
}
export function Result({ last, me, hero, counted, view, touch, open, busy, level, notice, called, send, close, exit, shift }: ResultProps) {
  const t = useT('world'),
    device = useDevice(),
    ref = useRef<HTMLElement>(null),
    main = useRef<HTMLDivElement>(null);
  const side = sideOf(last, me),
    foe = last.sides[1 - side],
    name = last.shade ? t('arena.shadow') : foe.name,
    wins = { mine: last.score[side], theirs: last.score[1 - side] };
  const { summary, medal } = recorded(hero, last),
    said = summary && notice?.text.startsWith(summary) ? undefined : notice;
  const [rematch, blade, press] = useRematch({ last, me, hero, view, device, level, send });
  useLayoutEffect(() => {
    if (open) ref.current?.focus({ preventScroll: true });
  }, [open]);
  const { is } = rematch;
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
    send(`vs:open:${blade}${last.even ? ':even' : ''}${device}`);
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
              {medal && '. ' + t('arena.medal')}
            </small>
            <h2 className="result__title display" id="result-title">
              {title}
            </h2>
            <p>{why(t, last, side, me, name, counted)}</p>
          </header>
          {last.rounds.length > 0 && <Rounds rounds={last.rounds} side={side} />}
        </div>
        <div className="result__more">
          {!last.even && <Might mine={last.sides[side]} theirs={foe} name={name} />}
          {counted ? (
            <div className="result__blows">
              <Hits
                by={last.sides[side]}
                blows={counted.mine}
                title={t('arena.yourHits')}
                stopped={t('arena.theyStopped', { name, ...stopped(counted.mine) })}
              />
              <Hits
                by={foe}
                blows={counted.theirs}
                title={t('arena.theirHits', { name })}
                stopped={t('arena.youStopped', stopped(counted.theirs))}
                foe
              />
            </div>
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
                is !== 'gone' && (
                  <Button primary hint={hint} sending={busy} onClick={press}>
                    {t(is === 'asked' ? 'arena.accept' : 'arena.again')}
                  </Button>
                )
              )}
              {!view?.search && (
                <Button primary={is === 'gone'} hint={is === 'gone' ? hint : undefined} sending={busy} onClick={search}>
                  {t('arena.another')}
                </Button>
              )}
              <Button onClick={close}>{t(called && is !== 'asked' ? 'arena.answer' : 'glossary.arena')}</Button>
              <Button onClick={exit}>{t('arena.lobby')}</Button>
            </>
          )}
          <p role={said?.refused ? 'alert' : 'status'} data-refused={said?.refused}>
            {said?.text ?? (is === 'asked' ? t('arena.wants', { name }) : is === 'gone' && !last.home ? t('arena.gone', { name }) : '')}
          </p>
        </footer>
      </Menu>
    </div>
  );
}
