import { useRef } from 'react';
import { BIOME_NAMES, DAILY, DUEL } from '../../game/config';
import type { EnemyKind } from '../../game/types';
import { rankAt } from '../format';
import { useT } from '../../i18n/useT';
import { useFocusWhen, useWhileOpen } from '../hooks';
import { Button } from '../parts/Button';
import { ControlList } from '../parts/ControlList';
import { Counters } from '../parts/Counters';
import { Gifts } from '../parts/Gifts';
import { Lords } from '../parts/Lords';
import { useHud, type GameCommands } from '../store';
import { PracticeResult } from './Sandbox';
import { Menu, type MenuScreenProps } from './Menu';
import { PAGES } from './pages';

function DuelSummary({ kind }: { kind: EnemyKind }) {
  const { name, meaning } = PAGES[kind];
  return (
    <p className="paused__run display-italic">
      {DUEL.meaning}: <span className="display" lang="vi">
        {name}
      </span>
      , {meaning.toLowerCase()}
    </p>
  );
}

function RunSummary() {
  const wave = useHud((s) => s.wave);
  const season = useHud((s) => BIOME_NAMES[s.biome].meaning);
  const rank = useHud((s) => s.rank);
  const onTrial = useHud((s) => s.onTrial);
  return (
    <p className="paused__run display-italic">
      {onTrial && `${DAILY.meaning}: `}
      Floor {wave}, {season}, <span className="display" lang="vi">
        {rankAt(rank).name}
      </span>
    </p>
  );
}

export function Paused({ game, open, touch }: MenuScreenProps<GameCommands>) {
  const t = useT('tower');
  const resume = useRef<HTMLButtonElement>(null);
  const rush = useHud(s => s.rush);
  const note = useHud(s => s.checkpointNote);
  const duel = useHud((s) => s.duel);
  const covered = useHud((s) => s.settingsOpen);
  // From a page he goes straight back to the fight, and does not see again what lay under it.
  const unseen = useWhileOpen(open, covered) && !open;
  useFocusWhen(open && !covered, resume);

  return (
    <Menu className={unseen ? 'paused paused--unseen' : 'paused'} labelledBy="paused-title" open={open && !covered} modal>
      <div className="paused__main">
        <h2 id="paused-title" className="menu__title display">
          Paused
        </h2>
        {duel ? <DuelSummary kind={duel} /> : <RunSummary />}
        {note && <p role="status">{note}</p>}
        <PracticeResult game={game} />
        <div className="menu__actions">
          <Button ref={resume} primary hint={touch ? undefined : 'Esc'} onClick={() => game.resume()}>
            Resume
          </Button>
          <Button onClick={() => (rush ? game.startRush(rush.mode) : duel ? game.duel(duel) : game.again())}>{rush?.route ? 'Restart expedition' : rush ? 'Restart Boss Rush' : 'Restart'}</Button>
          <Button onClick={() => game.openPicture()}>{t('controls.paint')}</Button>
          <Button onClick={() => game.openSettings()}>{t('common.settings')}</Button>
          {duel && !rush && <Button onClick={() => game.leaveDuel()}>Back to the book</Button>}
          <Button onClick={() => game.toTitle()}>Back to title</Button>
        </div>
        <Gifts named />
        <Lords named />
        <Counters />
      </div>
      <div className="paused__side">
        <h3 className="menu__label">{t('controls.list')}</h3>
        <ControlList touch={touch} />
      </div>
    </Menu>
  );
}
