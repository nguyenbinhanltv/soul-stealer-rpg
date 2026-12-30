/** Who has come furthest in the open world, and how fast each dungeon was done. The lobby fetches this together with the
 * words of the open world, so everything here asks which mode it is read in. */
import { useEffect, useState, type ReactNode } from 'react';
import type { Say } from '../../i18n';
import { useT } from '../../i18n/useT';
import type { ModeId } from '../../modes';
import { readBoard } from '../../net/boards';
import { nameOf, partyOf, type BoardView, type Look, type RealmLine, type TimeLine } from '../../world/boards';
import type { Calling } from '../../world/callings';
import { progression } from '../../world/realms';
import { HZ } from '../../world/protocol';
import { doorSaid, type Dungeon } from '../../world/runs';
import { countIn, stopwatch } from '../format';
import { realmOf } from '../lobby/realm';
import { Button } from '../parts/Button';
import { Choice } from '../parts/Choice';
import { Turner } from '../screens/Ladder';
import { reader } from '../words';

/** As often as the server writes them down. */
const MINUTE = 60_000;

/** A board, and the last one until a newer one has come. `lost`: nobody answered. */
function useBoard(name: string) {
  const [known, learn] = useState<{ name: string; view?: BoardView; lost?: boolean }>({ name });
  const [round, again] = useState(0);
  useEffect(() => {
    const left = new AbortController();
    readBoard(name, left.signal).then(
      (view) => learn({ name, view }),
      () => left.signal.aborted || learn((last) => ({ ...(last.name === name && last), name, lost: true })),
    );
    const next = setTimeout(() => again(round + 1), MINUTE);
    return () => {
      left.abort();
      clearTimeout(next);
    };
  }, [name, round]);
  return { ...(known.name === name ? known : { name }), again: () => again(round + 1) };
}

/** What stands in a line behind the name. */
type Column<L> = readonly [title: string, cell: (line: L) => ReactNode, faint?: boolean];

function Lines<L extends RealmLine | TimeLine>({ t, rows, own, name, columns }: { t: Say; rows: L[]; own?: L; name: (line: L) => string; columns: readonly Column<L>[] }) {
  const line = (l: L) => (
    <tr key={l.place + name(l)} className={l.you ? 'ladder__row ladder__row--you' : 'ladder__row'}>
      <td className="ladder__place display">{countIn(t, l.place)}</td>
      <th scope="row" className="ladder__name">
        <bdi>{name(l)}</bdi>
        {l.you && <span className="ladder__you">{t('board.you')}</span>}
      </th>
      {columns.map(([title, cell, faint]) => (
        <td key={title} className={faint ? 'ladder__time' : undefined}>
          {cell(l)}
        </td>
      ))}
    </tr>
  );
  return (
    <table className="ladder__table boards">
      <thead>
        <tr>
          <th scope="col">
            <span className="sr-only">{t('board.place')}</span>
          </th>
          <th scope="col">{t('board.name')}</th>
          {columns.map(([title, , faint]) => (
            <th key={title} scope="col" className={faint ? 'ladder__time' : undefined}>
              {title}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{rows.map(line)}</tbody>
      {own && <tfoot>{line(own)}</tfoot>}
    </table>
  );
}

/** `calling`: in the words of which class the realms are named. */
type Reading = { mode: ModeId; calling?: Calling };

function Standing({ mode, calling, of }: Reading & { of: Look }) {
  const t = useT(mode);
  const { view, lost, again } = useBoard(nameOf(of));
  const all = ({ names, people }: TimeLine) => {
    const said = names.join(', '),
      rest = people - names.length;
    return rest ? said + ' ' + t('boards.more', { n: rest }) : said;
  };
  return (
    <>
      {!view && !lost && <p className="ladder__note">{t('carried.loading')}</p>}
      {view && !view.rows.length && <p className="ladder__note">{t(view.of === 'realm' ? 'boards.empty' : 'boards.nobody')}</p>}
      {!!view?.rows.length &&
        (view.of === 'realm' ? (
          <Lines
            t={t}
            {...(view as Extract<BoardView, { of: 'realm' }>)}
            name={(l) => l.name}
            columns={[
              [t('glossary.realm'), (l) => realmOf(t, progression(l.xp, l.passed).rank, calling), true],
              [t('glossary.cultivation'), (l) => countIn(t, l.xp)],
            ]}
          />
        ) : (
          <Lines
            t={t}
            rows={view.rows as TimeLine[]}
            own={view.own as TimeLine | undefined}
            name={all}
            columns={[[t('board.time'), (l) => stopwatch(l.ticks / HZ)]]}
          />
        ))}
      {view?.of === 'realm' && view.total > 0 && <p className="settings__hint">{t('board.players', { n: view.total })}</p>}
      {lost && (
        <div className="ladder__note">
          <p>{t('board.away')}</p>
          <Button onClick={again}>{t('board.again')}</Button>
        </div>
      )}
    </>
  );
}

const Realms = (reading: Reading) => (
  <>
    <p className="settings__hint">{useT(reading.mode)('boards.byRealm')}</p>
    <Standing {...reading} of="realm" />
  </>
);

type Mode = 'story' | 'hard';
/** For one person and in the story, until he asks for something else. */
function Times({ doors, first = doors[0], ...reading }: Reading & { doors: readonly Dungeon[]; first?: Dungeon }) {
  const t = useT(reading.mode),
    v = reader(t, undefined);
  const [kind, enter] = useState<Dungeon>(first);
  const [mode, dare] = useState<Mode>('story');
  const [people, gather] = useState('1');
  const at = doors.indexOf(kind),
    door = (n: number) => (doors[n] ? () => enter(doors[n]) : undefined);
  return (
    <>
      <Turner label={t('boards.dungeon')} back={{ label: t('boards.back'), go: door(at - 1) }} on={{ label: t('boards.on'), go: door(at + 1) }}>
        {v(doorSaid(kind))}
      </Turner>
      <div className="boards__terms">
        <Choice<Mode>
          label={t('boards.mode')}
          className="choice--words"
          options={(['story', 'hard'] as const).map((value) => ({ value, name: t(`boards.${value}`), content: t(`boards.${value}`) }))}
          value={mode}
          onChange={dare}
        />
        <span className="menu__label" aria-hidden="true">
          {t('boards.people')}
        </span>
        <Choice
          label={t('boards.people')}
          className="choice--words boards__people"
          options={partyOf.map((n) => ({ value: String(n), name: t('boards.party', { n }), content: n }))}
          value={people}
          onChange={gather}
        />
      </div>
      <Standing {...reading} of={{ kind, hard: mode === 'hard', people: Number(people) }} />
      <p className="settings__hint">{t('boards.byTime')}</p>
    </>
  );
}

/** Everybody by tu vi, or with doors the times behind them. */
export default function WorldBoard({ doors, first, ...reading }: Reading & { doors?: readonly Dungeon[]; first?: Dungeon }) {
  return doors ? <Times {...reading} doors={doors} first={first} /> : <Realms {...reading} />;
}
