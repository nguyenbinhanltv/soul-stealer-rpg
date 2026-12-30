/** Ghi chép: the book of souls, the leaderboard, the trial of the day, his own runs, and what he trains for. */
import { useEffect, useState, type ReactNode } from 'react';
import { isOfTrials, isOfVows, type Span } from '../../../server/protocol';
import { useT } from '../../i18n/useT';
import { LobbyBoards } from '../boards/LobbyBoards';
import type { Stop } from '../hub/way';
import { tasksWereOpen } from '../lobby/useSession';
import { Button } from '../parts/Button';
import { SpanChoice } from '../parts/Choice';
import { DailyTrial } from '../parts/DailyTrial';
import { Mastery, Offline, Runs, Seals, Week } from '../parts/Journal';
import { OwnLine } from '../parts/OwnLine';
import { Contents, Turns } from '../screens/Ladder';
import { hud, useHud, type GameCommands } from '../store';
import { Tasks } from '../tasks/Tasks';
import { BookTab } from './BookTab';
import type { Place } from './place';
import { Tabs, type Tab } from './Tabs';

interface TabProps {
  game: GameCommands;
  place: Place;
}

/** One of Tầng Kiếp if he has come for that, and otherwise that of all. */
const wanted = (): Span => {
  const { span } = hud.get().ladder;
  return isOfVows(span) ? span : 'all';
};

/** `note`: what is said to him about the seasons. */
function Board({ game, place, trials, note }: TabProps & { trials: boolean; note?: ReactNode }) {
  const t = useT('tower');
  const span = useHud((s) => s.ladder.span);
  const total = useHud((s) => s.ladder.board?.total ?? 0);
  const [own, setOwn] = useState(false);
  const fits = isOfTrials(span) === trials;
  // It opens on the first of its own, and as it is now: another run may have been entered, or another day begun.
  useEffect(() => {
    game.openLadder(trials ? 'day' : wanted());
    return () => game.putAway();
  }, [game, trials]);
  const turn = (to: boolean) => {
    setOwn(to);
    game.putAway();
  };
  if (own) {
    return (
      <section className="settings__part">
        <Button onClick={() => turn(false)}>{t('pages.readOwn')}</Button>
        <OwnLine game={game} />
      </section>
    );
  }
  return (
    <section className="settings__part page-board">
      {trials && place === 'run' && <p className="settings__hint">{t('pages.readOnly')}</p>}
      {trials ? <DailyTrial game={game} free={place !== 'run'} /> : <SpanChoice runs onChange={(to) => game.openLadder(to)} />}
      {fits && <Turns game={game} note={note} />}
      {fits && <Contents game={game} />}
      <div className="settings__line">
        {fits && total > 0 && <p className="settings__hint">{t('board.players', { n: total })}</p>}
        <Button onClick={() => turn(true)}>{t('board.own')}</Button>
      </div>
    </section>
  );
}

function RunsTab({ game, place }: TabProps) {
  const t = useT('tower');
  const free = place === 'title';
  return (
    <>
      {!free && <p className="settings__hint">{t('pages.readOnly')}</p>}
      <section className="settings__part">
        <Runs game={game} free={free} />
      </section>
      {free && (
        <section className="settings__part">
          <Offline game={game} />
        </section>
      )}
    </>
  );
}

/** With the tasks of the day there are no goals of the week beside them. */
const Feats = ({ tasks }: { tasks: boolean }) => (
  <>
    {tasks && <Tasks mode="tower" titled />}
    <section className="settings__part">
      <Week goals={!tasks} />
    </section>
    <section className="settings__part">
      <Seals />
    </section>
    <section className="settings__part">
      <Mastery />
    </section>
  </>
);

export function RecordsPage({ at, game, place }: TabProps & { at: Stop<string> }) {
  const t = useT('tower');
  const [tasks] = useState(tasksWereOpen);
  const tabs: Tab[] = [
    ['book', t('glossary.book'), () => <BookTab game={game} place={place} />],
    ['board', t('glossary.leaderboard'), () => <LobbyBoards tower={(note) => <Board key="board" game={game} place={place} trials={false} note={note} />} />],
    ['daily', t('pages.trial'), () => <Board key="daily" game={game} place={place} trials />],
    ['runs', t('pages.runs'), () => <RunsTab game={game} place={place} />],
    ['feats', t('pages.feats'), () => <Feats tasks={tasks} />],
  ];
  return <Tabs at={at} label={t('pages.tabs')} tabs={tabs} />;
}
