/** Bảng xếp hạng: who has come furthest in the open world, how fast each dungeon was done, and the boards of the Tower. */
import { useEffect, useState } from 'react';
import { flags } from '../flags';
import type { Say } from '../i18n';
import { useT } from '../i18n/useT';
import { readBoard } from '../net/boards';
import { Ladder } from '../net/ladder';
import { nameOf, partyOf, type BoardView, type Look, type RealmLine, type TimeLine } from '../world/boards';
import { enabled } from '../world/journey';
import { progression } from '../world/progression';
import { HZ } from '../world/protocol';
import { doorSaid, doorsOf, type Dungeon } from '../world/runs';
import { numbered } from '../world/say';
import { countIn, stopwatch } from './format';
import type { Stop } from './hub/way';
import { Button } from './parts/Button';
import { Choice, SpanChoice } from './parts/Choice';
import { Contents, Turner, Turns, type Shelf } from './screens/Ladder';
import { hud } from './store';
import { Tabs, type Tab } from './tower/Tabs';
import { useWords } from './words';
import type { AdventureProps } from './WorldAdventure';
import '../styles/boards.css';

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
type Column<L> = readonly [title: string, cell: (line: L) => string, faint?: boolean];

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

function Standing({ hero, of }: Pick<AdventureProps, 'hero'> & { of: Look }) {
  const t = useT('world'),
    v = useWords(hero);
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
              [t('glossary.realm'), (l) => v(numbered('realm', progression(l.xp, l.passed).rank + 1)), true],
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

const Realms = ({ hero }: Pick<AdventureProps, 'hero'>) => (
  <>
    <p className="settings__hint">{useT('world')('boards.byRealm')}</p>
    <Standing hero={hero} of="realm" />
  </>
);

type Mode = 'story' | 'hard';
/** It opens on the last of the doors that he has been through, for one person and in the story. */
function Times({ hero }: Pick<AdventureProps, 'hero'>) {
  const t = useT('world'),
    v = useWords(hero);
  const doors = doorsOf(hero);
  const [kind, enter] = useState<Dungeon>(doors.findLast((d) => hero.journey?.runs?.clears[d]) ?? doors[0]);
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
      <Standing hero={hero} of={{ kind, hard: mode === 'hard', people: Number(people) }} />
      <p className="settings__hint">{t('boards.byTime')}</p>
    </>
  );
}

/** What the server of the leaderboard keeps. Nothing of the open world counts there. */
function Tower() {
  const [shelf, fetch] = useState<Shelf>();
  useEffect(() => {
    const ladder = new Ladder(hud, false);
    fetch({ openLadder: (span, from) => void ladder.load(span, from), extendLadder: (where) => void ladder.extend(where), turnLadder: (calling) => void ladder.load(hud.get().ladder.span, 1, calling) });
    void ladder.load('all');
    return () => ladder.dispose();
  }, []);
  if (!shelf) return null;
  return (
    <>
      <SpanChoice onChange={(span) => shelf.openLadder(span)} />
      <Turns game={shelf} />
      <Contents game={shelf} />
    </>
  );
}

export function WorldBoards({ hero, tab }: AdventureProps) {
  const t = useT('world');
  const [at] = useState<Stop<string>>({ id: 0, page: 'boards', top: 0, tab });
  // Each board has one line here. That of the ranked matches belongs before the Tower.
  const tabs: Tab[] = [['realm', t('glossary.realm'), () => <Realms hero={hero} />]];
  if (enabled(hero, 'runs')) tabs.push(['dungeons', t('boards.dungeons'), () => <Times hero={hero} />]);
  if (flags.hub) tabs.push(['tower', t('glossary.tower'), () => <Tower />]);
  // Nothing to choose from, so there is no row for it.
  if (tabs.length < 2) return <Realms hero={hero} />;
  return <Tabs at={at} label={t('boards.tabs')} tabs={tabs} />;
}
