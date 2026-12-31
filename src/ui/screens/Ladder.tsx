/** The leaderboard, over the title or the end screen. */
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { isOfTerms, isOfTrials, isOfVows, PAGE, VOWS, type Board, type BoardRow, type RunDetails, type Span } from '../../../server/protocol';
import { termAt } from '../../../server/terms';
import { flags } from '../../flags';
import { BIOME_NAMES, BLADES, BLESSINGS, CALLING_ORDER, OMENS } from '../../game/config';
import type { BiomeId, BladeArchetype, BladeTier, BlessingId, CallingId, OmenId } from '../../game/types';
import type { Say } from '../../i18n';
import { useT } from '../../i18n/useT';
import { clock, countIn, dayIn, dayThere, roman, weekThere } from '../format';
import { useFocusWhen } from '../hooks';
import { BladeGlyph } from '../parts/BladeGlyph';
import { Button } from '../parts/Button';
import { CallingSign } from '../parts/CallingSign';
import { Choice, SpanChoice } from '../parts/Choice';
import { DailyTrial } from '../parts/DailyTrial';
import { Emblem } from '../parts/Emblem';
import { OwnLine } from '../parts/OwnLine';
import { seasonName, SeasonNote, useTime } from '../parts/Season';
import { vowNames } from '../parts/vows';
import { useHud, type GameCommands } from '../store';
import { Menu, type MenuScreenProps } from './Menu';
import { FAMILY } from './Record';

const COLUMNS = 5;
/** Whatever can fetch a board. */
export type Shelf = Pick<GameCommands, 'openLadder' | 'extendLadder' | 'turnLadder'>;

/** The board may hold runs of a newer game than this page, with names that it has never heard. */
const known = <T extends object>(table: T, name: string): name is Extract<keyof T, string> => Object.hasOwn(table, name);

/** What he fell as. Lines that say nothing of it are the swordsman's, who was alone before there was a choice. */
const calledIn = ({ details }: BoardRow): CallingId | undefined => (flags.tower_classes ? CALLING_ORDER.find((id) => id === (details?.calling ?? 'sword')) : undefined);

function seasonOf(t: Say, { season, omen }: RunDetails): string {
  const name = known(BIOME_NAMES, season) ? t(`glossary.${season as BiomeId}`) : season;
  return omen && known(OMENS, omen) ? t('board.seasonUnder', { season: name, omen: t(`fight.${omen as OmenId}`) }) : name;
}

/** With what he fell: his blades, then his blessings. */
function Kit({ blades, blessings }: RunDetails) {
  const t = useT('tower');
  const gifts = Object.entries(blessings).filter(([id]) => known(BLESSINGS, id)) as [BlessingId, number][];
  return (
    <>
      {blades.length > 0 && (
        <ul className="ladder__blades" aria-label={t('fight.blades')}>
          {blades.map(([family, tier], i) => {
            if (!known(BLADES, family)) return null;
            return (
              <li key={i}>
                <BladeGlyph archetype={family as BladeArchetype} tier={tier as BladeTier} />
                <span className="sr-only">{t('board.bladeTier', { blade: t(FAMILY[family as BladeArchetype]) })} </span>
                <span className="display">{roman(tier)}</span>
              </li>
            );
          })}
        </ul>
      )}
      {gifts.length > 0 && (
        <ul className="gifts gifts--named" aria-label={t('board.blessings')}>
          {gifts.map(([id, level]) => (
            <li key={id} className="gift">
              <Emblem sign={id} />
              <span className="gift__name display" lang="vi">
                {BLESSINGS[id].name}
              </span>
              <span className="gift__level display">{roman(level)}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Details({ row }: { row: BoardRow }) {
  const t = useT('tower');
  const { at, kills, time, details } = row, calling = calledIn(row);
  const facts: [string, string][] = [
    [t('board.fellOn'), dayIn(t, at)],
    [t('board.time'), clock(time)],
    [t('board.enemies'), countIn(t, kills)],
    ...(calling ? [[t('glossary.calling'), t(`glossary.${calling}`)] as [string, string]] : []),
  ];
  if (details?.vows?.length) facts.push([t('glossary.vowed'), vowNames(details.vows)]);
  if (details) facts.push([t('board.bosses'), countIn(t, details.bosses)], [t('glossary.season'), seasonOf(t, details)]);
  return (
    <div className="ladder__details">
      <dl className="ladder__facts">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt className="menu__label">{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {details ? <Kit {...details} /> : <p className="menu__label">{t('board.unchecked')}</p>}
    </div>
  );
}

/** A line, which opens to show what the run was like. `apart` is the player's own, below a list that he is not in. */
function Row({ row, apart }: { row: BoardRow; apart?: () => void }) {
  const t = useT('tower');
  const [open, setOpen] = useState(false);
  const details = useId();
  const calling = calledIn(row);
  return (
    <>
      <tr className={row.you ? 'ladder__row ladder__row--you' : 'ladder__row'} data-open={open} onClick={apart ?? (() => setOpen(!open))}>
        <td className="ladder__place display">{countIn(t, row.place)}</td>
        <th scope="row" className="ladder__name">
          {/* The click goes on to the line, which is the larger target. */}
          <button type="button" className="ladder__open" aria-expanded={apart ? undefined : open} aria-controls={open ? details : undefined}>
            {calling && <CallingSign of={calling} says />}
            <bdi>{row.name}</bdi>
            {row.you && <span className="ladder__you">{t('board.you')}</span>}
            {apart && <span className="sr-only">{t('board.showMine')}</span>}
          </button>
        </th>
        <td className="ladder__wave display">{row.wave}</td>
        <td>{countIn(t, row.points)}</td>
        <td className="ladder__time">{clock(row.time)}</td>
      </tr>
      {open && (
        <tr id={details} className="ladder__more">
          <td colSpan={COLUMNS}>
            <Details row={row} />
          </td>
        </tr>
      )}
    </>
  );
}

/** What scrolls around the board: the list of the overlay, or the page of the hub. */
const scrollerOf = (board: HTMLElement | null) => board?.closest<HTMLElement>('.ladder__list, .settings__list');

function Ranking({ board, opened, busy, game }: { board: Board; opened: number; busy: boolean; game: Shelf }) {
  const t = useT('tower');
  const { rows, you, total, span } = board;
  const top = useRef<HTMLDivElement>(null);
  const begun = useRef(opened);
  const [first, last] = [rows[0].place, rows[rows.length - 1].place];
  /** How far the list went on below what was in sight, before it grew upwards. */
  const rest = useRef<{ first: number; below: number } | null>(null);

  // Straight to the player's own line, wherever it is in the list.
  useEffect(() => {
    const list = scrollerOf(top.current);
    const own = top.current?.querySelector<HTMLElement>('tbody .ladder__row--you');
    // A page has more than the board on it, so there it only comes when he has asked for it. Otherwise it begins with the first.
    if (list?.matches('.settings__list')) {
      if (opened !== begun.current && first > 1) own?.scrollIntoView({ block: 'center' });
    } else if (list) list.scrollTop = own ? own.offsetTop - (list.clientHeight - own.offsetHeight) / 2 : 0;
  }, [opened]);

  // What was in sight stays there when others come in above it.
  useLayoutEffect(() => {
    const list = scrollerOf(top.current);
    if (list && rest.current && first < rest.current.first) list.scrollTop = list.scrollHeight - rest.current.below;
    rest.current = null;
  }, [first]);
  const before = () => {
    const list = scrollerOf(top.current);
    if (list) rest.current = { first, below: list.scrollHeight - list.scrollTop };
    game.extendLadder('before');
  };

  const range = (from: number, to: number) => t('board.range', { from, to });
  return (
    <div ref={top} aria-busy={busy}>
      {first > 1 && <Button onClick={before}>{range(Math.max(1, first - PAGE), first - 1)}</Button>}
      <table className="ladder__table">
        <thead>
          <tr>
            <th scope="col">
              <span className="sr-only">{t('board.place')}</span>
            </th>
            <th scope="col">{t('board.name')}</th>
            <th scope="col">{t('glossary.floor')}</th>
            <th scope="col">{t('board.points')}</th>
            <th scope="col" className="ladder__time">
              {t('board.time')}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <Row key={row.place} row={row} />
          ))}
        </tbody>
        {you && !rows.some((row) => row.you) && (
          <tfoot>
            <Row row={you} apart={() => game.openLadder(span, 'me')} />
          </tfoot>
        )}
      </table>
      {last < total && <Button onClick={() => game.extendLadder('after')}>{range(last + 1, Math.min(total, last + PAGE))}</Button>}
    </div>
  );
}

const nobodyOn = (span: Span, board: Board | null) => {
  if (span === 'all') return 'board.nobody';
  if (isOfTerms(span)) {
    if (!board?.term) return 'seasons.noneYet';
    const { terms, now } = board.calendar ?? { terms: [], now: 0 };
    return termAt(terms, now)?.number === board.term ? 'seasons.nobody' : 'seasons.nobodyThen';
  }
  if (isOfTrials(span)) return span === 'day' ? 'board.nobodyDay' : 'board.nobodyThatDay';
  return span === 'week' ? 'board.nobodyWeek' : 'board.nobodyThen';
};

/** How many of the rules of Tầng Kiếp they had sworn whose board it is. */
function Rules({ game }: { game: Shelf }) {
  const t = useT('tower');
  const span = useHud((s) => s.ladder.span);
  const options = VOWS.map((_, i) => {
    const name = t('vows.rules', { n: i + 1 });
    return { value: `sworn-${i + 1}` as Span, name, content: name };
  });
  return <Choice label={t('glossary.vowed')} className="choice--words choice--callings ladder__callings" options={options} value={span} onChange={(to) => game.openLadder(to)} />;
}

/** Whose board it is: that of everybody, or of one calling. A server that keeps no others has nothing to choose from. */
function Callings({ game }: { game: Shelf }) {
  const t = useT('tower');
  const taken = useHud((s) => s.taken);
  const calling = useHud((s) => s.ladder.calling);
  const mixed = useHud((s) => isOfVows(s.ladder.span) && s.swornMixed);
  if (!flags.tower_classes || !taken || taken.length < 2 || mixed) return null;
  const everybody = t('board.everybody');
  const options = taken.map((value) => {
    const name = t(`glossary.${value}`);
    const content = (
      <>
        <CallingSign of={value} />
        {name}
      </>
    );
    return { value: value as CallingId | 'all', name, content };
  });
  return (
    <Choice
      label={t('glossary.calling')}
      className="choice--words choice--callings ladder__callings"
      options={[{ value: 'all', name: everybody, content: everybody }, ...options]}
      value={calling ?? 'all'}
      onChange={(id) => game.turnLadder(id === 'all' ? null : id)}
    />
  );
}

/** Which board of its span it is: by the number of rules in Tầng Kiếp, and by calling. */
function Choices({ game }: { game: Shelf }) {
  const vowed = useHud((s) => isOfVows(s.ladder.span));
  return (
    <>
      {vowed && <Rules game={game} />}
      <Callings game={game} />
    </>
  );
}

/** For a page that begins at its top. */
export const Contents = ({ game }: { game: Shelf }) => (
  <>
    <Choices game={game} />
    <Listed game={game} />
  </>
);

function Listed({ game }: { game: Shelf }) {
  const t = useT('tower');
  const { span, calling, state, board, opened } = useHud((s) => s.ladder);
  const nobody = () => {
    if (!isOfVows(span)) return t(nobodyOn(span, board));
    const rules = t('vows.rules', { n: +span.slice(-1) });
    return calling ? t('board.nobodyVowedAs', { name: t(`glossary.${calling}`), rules }) : t('board.nobodyVowed', { rules });
  };
  const failed = state === 'failed' && (
    <div className="ladder__note">
      <p>{t('board.away')}</p>
      <Button onClick={() => game.openLadder(span)}>{t('board.again')}</Button>
    </div>
  );
  if (board && board.rows.length > 0) {
    return (
      <>
        <Ranking key={`${board.span} ${board.calling ?? ''}`} board={board} opened={opened} busy={state === 'loading'} game={game} />
        {failed}
      </>
    );
  }
  return failed || <p className="ladder__note">{state === 'loading' ? t('carried.loading') : nobody()}</p>;
}

type Way = { label: string; go?: () => void };
/** One of several in a row, and the way to the next on either side, where there is one. */
export function Turner({ label, back, on, children }: { label: string; back: Way; on: Way; children: ReactNode }) {
  const step = ({ label, go }: Way, sign: string) => (
    <button type="button" className="tool ladder__step" aria-label={label} title={label} disabled={!go} onClick={go}>
      <span aria-hidden="true">{sign}</span>
    </button>
  );
  return (
    <div className="ladder__turns" role="group" aria-label={label}>
      {step(back, '‹')}
      <span aria-live="polite">{children}</span>
      {step(on, '›')}
    </div>
  );
}

/** From one season to the next, and how long the one that is shown still lasts. `note` is for the one that runs. */
function Seasons({ game, board: { term, calendar, earlier, later }, note }: { game: Shelf; board: Board; note?: ReactNode }) {
  const t = useT('tower'),
    now = useTime(calendar);
  if (!calendar) return null;
  const shown = calendar.terms.find(({ number }) => number === term);
  const way = (to: string | null, label: string): Way => ({ label, go: to ? () => game.openLadder(to as Span) : undefined });
  return (
    <>
      <div className="season-head">
        {shown && (
          <Turner label={t('seasons.span')} back={way(earlier, t('seasons.earlier'))} on={way(later, t('seasons.later'))}>
            {seasonName(t, 'tower', shown)}
          </Turner>
        )}
        <SeasonNote mode="tower" calendar={calendar} term={term} />
      </div>
      {shown && shown === termAt(calendar.terms, now) && note}
    </>
  );
}

/** From one week, or one trial, to the next that has anybody on it. `note` stands with the season that runs. */
export function Turns({ game, note }: { game: Shelf; note?: ReactNode }) {
  const t = useT('tower');
  const { span, board } = useHud((s) => s.ladder);
  if (span === 'all' || !board) return null;
  if (isOfTerms(span)) return <Seasons game={game} board={board} note={note} />;
  const shown = board.day ? dayThere(t, board.day) : board.week && weekThere(t, board.week);
  if (!shown) return null;
  const way = (to: string | null, label: string): Way => ({ label, go: to ? () => game.openLadder(to as Span) : undefined });
  return (
    <Turner
      label={t(board.day ? 'board.day' : 'board.week')}
      back={way(board.earlier, t(board.day ? 'board.earlierTrial' : 'board.earlierWeek'))}
      on={way(board.later, t(board.day ? 'board.laterTrial' : 'board.laterWeek'))}
    >
      {shown}
    </Turner>
  );
}

export function Ladder({ game, open, touch }: MenuScreenProps<GameCommands>) {
  const t = useT('tower');
  const close = useRef<HTMLButtonElement>(null);
  const total = useHud((s) => s.ladder.board?.total ?? 0);
  const span = useHud((s) => s.ladder.span);
  const [own, setOwn] = useState(false);
  useFocusWhen(open, close);
  const turn = (to: boolean) => {
    setOwn(to);
    game.putAway();
  };
  useEffect(() => {
    if (!open) return;
    const leave = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (own) turn(false);
      else game.closeLadder();
    };
    window.addEventListener('keydown', leave);
    return () => window.removeEventListener('keydown', leave);
  });

  return (
    <Menu className="ladder" labelledBy="ladder-title" open={open} modal>
      <div className="ladder__sheet">
        <header className="ladder__head">
          <h2 id="ladder-title" className="menu__title display">
            {t(own ? 'board.own' : 'glossary.leaderboard')}
          </h2>
          {!own && (
            <>
              <SpanChoice onChange={(span) => game.openLadder(span)} />
              {/* Not in the list, which opens on his own line, however far down that is. */}
              <Choices game={game} />
              <Turns game={game} />
              <p className="ladder__total menu__label">{total > 0 && t('board.players', { n: total })}</p>
              {span === 'day' && <DailyTrial game={game} />}
            </>
          )}
        </header>
        <div className="ladder__list" tabIndex={0} role="region" aria-labelledby="ladder-title">
          {own ? <OwnLine game={game} /> : <Listed game={game} />}
        </div>
        <div className="ladder__foot">
          <Button ref={close} primary hint={touch ? undefined : 'Esc'} onClick={() => (own ? turn(false) : game.closeLadder())}>
            {t('common.back')}
          </Button>
          {!own && <Button onClick={() => turn(true)}>{t('board.own')}</Button>}
        </div>
      </div>
    </Menu>
  );
}
