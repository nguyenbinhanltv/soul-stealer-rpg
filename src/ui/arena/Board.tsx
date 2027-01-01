/** The boards of the arena, for its own page and for the pages of the hub. Each stands on the server a page at a time, and
 * the own line is there whatever is shown. */
import { useEffect, useRef, useState } from 'react';
import type { Term as Season } from '../../../server/terms';
import { useT } from '../../i18n/useT';
import type { ModeId } from '../../modes';
import { readRanks } from '../../net/account';
import { boardPage, boards, rating, type BoardId, type BoardLine, type Ladder, type RankBoard } from '../../world/ranks';
import { countIn } from '../format';
import { Button } from '../parts/Button';
import { Choice } from '../parts/Choice';
import { Crest } from '../parts/Crest';
import { seasonName, SeasonNote } from '../parts/Season';
import { Turner } from '../screens/Ladder';
import { termIn } from './standing';
import { lastStream, StreamChoice } from './streams';

type Page = number | 'mine';

function Line({ line, mode, apart }: { line: BoardLine; mode: ModeId; apart?: () => void }) {
  const t = useT(mode),
    { place, name, calling, title, played, won, drawn, you } = line;
  return (
    <tr data-you={you} onClick={apart}>
      <td className="ranks__place display">{countIn(t, place)}</td>
      <th scope="row">
        <span className="ranks__who">
          <bdi>{name}</bdi>
          {you && <small>{t('board.you')}</small>}
        </span>
        <small>{t(`glossary.${calling}`)}</small>
      </th>
      <td className="ranks__title">
        {title && (
          <>
            <Crest title={title} /> <span>{t(`ranked.${title}`)}</span>
          </>
        )}
      </td>
      <td className="ranks__results">{[won, drawn, played - won - drawn].map((n) => countIn(t, n)).join('–')}</td>
      <td className="ranks__points display">{countIn(t, line.rating)}</td>
    </tr>
  );
}

export function Lines({ board, mode, busy, to }: { board: RankBoard; mode: ModeId; busy: boolean; to: (page: Page) => void }) {
  const t = useT(mode),
    { rows, you, total } = board;
  if (!rows.length) return <p className="ranks__note">{t('ranked.empty')}</p>;
  const [first, last] = [rows[0].place, rows[rows.length - 1].place],
    page = Math.floor((first - 1) / boardPage);
  const elsewhere = you && !rows.some((line) => line.you) ? () => to('mine') : undefined;
  const range = (from: number) => t('ranked.before', { from, to: Math.min(total, from + boardPage - 1) });
  return (
    <>
      <table className="ranks__table" aria-busy={busy}>
        <thead>
          <tr>
            <th scope="col">{t('board.place')}</th>
            <th scope="col">{t('board.name')}</th>
            <th scope="col" className="ranks__title" />
            <th scope="col" className="ranks__results">
              <abbr title={t('ranked.results')}>{t('ranked.resultsShort')}</abbr>
            </th>
            <th scope="col">{t('ranked.rating')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((line) => (
            <Line key={line.place} line={line} mode={mode} />
          ))}
        </tbody>
        {elsewhere && (
          <tfoot>
            <Line line={you!} mode={mode} apart={elsewhere} />
          </tfoot>
        )}
      </table>
      {!you && <p className="ranks__note">{t('ranked.notYou')}</p>}
      <div className="ranks__pages">
        {first > 1 && <Button onClick={() => to(page - 1)}>{range(first - boardPage)}</Button>}
        {last < total && <Button onClick={() => to(page + 1)}>{range(last + 1)}</Button>}
        {/* The line at the edge does the same for whoever has a pointer. */}
        {elsewhere && <Button onClick={elsewhere}>{t('ranked.mine')}</Button>}
      </div>
    </>
  );
}

/** What the points on it belong to, and how long they last. Where the seasons are shown, also the way to those before. */
function Term({ board: { term, ends, calendar }, mode, turn }: { board: RankBoard; mode: ModeId; turn: (term: number) => void }) {
  const t = useT(mode);
  if (!calendar) return <p className="ranks__note">{termIn(t, mode, { term, ends }, Date.now()) ?? t('ranked.over', { season: seasonName(t, mode, { number: term }) })}</p>;
  const begun = calendar.terms.filter(({ begins }) => begins <= calendar.now),
    at = begun.findIndex(({ number }) => number === term);
  const way = (label: string, to?: Season) => ({ label, go: to && (() => turn(to.number)) });
  return (
    <div className="season-head">
      {at < 0 ? (
        <p className="ranks__note">{t('ranked.trial', { first: rating.first })}</p>
      ) : (
        <Turner label={t('seasons.span')} back={way(t('seasons.earlier'), begun[at - 1])} on={way(t('seasons.later'), begun[at + 1])}>
          {seasonName(t, mode, begun[at])}
        </Turner>
      )}
      <SeasonNote mode={mode} calendar={calendar} term={term} />
    </div>
  );
}

/** `of`: the ladders that there are. `first`: the one of whoever looks, if they have not chosen any yet. */
export function ArenaBoard({ mode, of, first }: { mode: ModeId; of: readonly Ladder[]; first?: Ladder }) {
  const t = useT(mode);
  const [asked, ask] = useState<{ of: Ladder; board: BoardId; page: Page; term?: number }>(() => ({ of: [lastStream(), first].find((each) => each && of.includes(each)) ?? of[0], board: 'all', page: 0 })),
    [board, show] = useState<RankBoard & { of: Ladder }>(),
    [state, turn] = useState<'loading' | 'here' | 'failed'>('loading'),
    lines = useRef<HTMLElement>(null),
    turned = useRef<Page>(undefined);
  useEffect(() => {
    const leaving = new AbortController();
    turn('loading');
    readRanks(asked.board, asked.page, leaving.signal, asked.term, asked.of).then(
      (next) => {
        if (leaving.signal.aborted) return;
        show({ ...next, of: asked.of });
        turn('here');
      },
      () => leaving.signal.aborted || turn('failed'),
    );
    return () => leaving.abort();
  }, [asked]);
  // The buttons stand under the lines, and another page would come up at its end.
  useEffect(() => {
    if (turned.current === undefined || !board) return;
    const own = turned.current === 'mine' && lines.current?.querySelector('tbody [data-you]');
    (own || lines.current?.querySelector('table'))?.scrollIntoView({ block: own ? 'center' : 'start' });
    turned.current = undefined;
  }, [board]);
  const to = (page: Page) => {
    turned.current = page;
    ask({ ...asked, page });
  };
  /** Another board, or the same one of another season or on the other ladder. */
  const turnTo = (next: { of?: Ladder; board?: BoardId; term?: number }) => {
    turned.current = undefined;
    ask({ ...asked, ...next, page: 0 });
  };
  const names: Record<BoardId, string> = {
    all: t('ranked.all'),
    sword: t('glossary.sword'),
    fist: t('glossary.fist'),
    seal: t('glossary.seal'),
  };
  // A line of one board says nothing about another one, so it does not stay while that one is on its way.
  const shown = board?.board === asked.board && board.of === asked.of ? board : undefined;
  return (
    <section className="ranks" ref={lines}>
      {of.length > 1 && <StreamChoice mode={mode} value={asked.of} onChange={(next) => turnTo({ of: next })} />}
      <Choice<BoardId>
        label={t('arena.board')}
        className="choice--words"
        options={boards.map((value) => ({ value, name: names[value], content: names[value] }))}
        value={asked.board}
        onChange={(next) => turnTo({ board: next })}
      />
      {shown && <Term board={shown} mode={mode} turn={(term) => turnTo({ term })} />}
      {shown && <Lines board={shown} mode={mode} busy={state === 'loading'} to={to} />}
      {state === 'failed' ? (
        <div className="ranks__note" role="alert">
          <p>{t('board.away')}</p>
          <Button onClick={() => ask({ ...asked })}>{t('board.again')}</Button>
        </div>
      ) : (
        !shown && <p className="ranks__note">{t('carried.loading')}</p>
      )}
    </section>
  );
}
