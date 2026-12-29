/** The boards of the arena, for its own page and for the pages of the hub. Each stands on the server a page at a time, and
 * the own line is there whatever is shown. */
import { useEffect, useRef, useState } from 'react';
import { useT } from '../../i18n/useT';
import type { ModeId } from '../../modes';
import { readRanks } from '../../net/account';
import { boardPage, boards, placed, rating, titleAt, type BoardId, type BoardLine, type RankBoard } from '../../world/ranks';
import { countIn } from '../format';
import { Button } from '../parts/Button';
import { Choice } from '../parts/Choice';
import { Crest } from '../parts/Crest';

type Page = number | 'mine';

function Line({ line, mode, apart }: { line: BoardLine; mode: ModeId; apart?: () => void }) {
  const t = useT(mode),
    { place, name, calling, played, won, drawn, you } = line,
    title = placed(line) ? titleAt(line.rating) : undefined;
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

/** What the points on it belong to, and how long they last. */
function Term({ board: { term, ends }, mode }: { board: RankBoard; mode: ModeId }) {
  const t = useT(mode);
  const text = !term
    ? t('ranked.trial', { first: rating.first })
    : ends && ends > Date.now()
      ? t('ranked.season', { n: term, date: new Date(ends) })
      : t('ranked.over', { n: term });
  return <p className="ranks__note">{text}</p>;
}

export function ArenaBoard({ mode }: { mode: ModeId }) {
  const t = useT(mode);
  const [asked, ask] = useState<{ board: BoardId; page: Page }>({ board: 'all', page: 0 }),
    [board, show] = useState<RankBoard>(),
    [state, turn] = useState<'loading' | 'here' | 'failed'>('loading'),
    lines = useRef<HTMLElement>(null),
    turned = useRef<Page>(undefined);
  useEffect(() => {
    const leaving = new AbortController();
    turn('loading');
    readRanks(asked.board, asked.page, leaving.signal).then(
      (next) => {
        if (leaving.signal.aborted) return;
        show(next);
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
    ask({ board: asked.board, page });
  };
  const names: Record<BoardId, string> = {
    all: t('ranked.all'),
    sword: t('glossary.sword'),
    fist: t('glossary.fist'),
    seal: t('glossary.seal'),
  };
  // A line of one board says nothing about another one, so it does not stay while that one is on its way.
  const shown = board?.board === asked.board ? board : undefined;
  return (
    <section className="ranks" ref={lines}>
      <Choice<BoardId>
        label={t('arena.board')}
        className="choice--words"
        options={boards.map((value) => ({ value, name: names[value], content: names[value] }))}
        value={asked.board}
        onChange={(next) => {
          turned.current = undefined;
          ask({ board: next, page: 0 });
        }}
      />
      {shown && <Term board={shown} mode={mode} />}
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
