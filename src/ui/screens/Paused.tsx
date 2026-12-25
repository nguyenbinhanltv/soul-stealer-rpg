import { useRef } from 'react';
import { BIOME_NAMES, DAILY, DUEL } from '../../game/config';
import type { EnemyKind } from '../../game/types';
import { rankAt } from '../format';
import { useFocusWhen } from '../hooks';
import { Button } from '../parts/Button';
import { QualityChoice, SoundChoice } from '../parts/Choice';
import { ControlList } from '../parts/ControlList';
import { Counters } from '../parts/Counters';
import { Gifts } from '../parts/Gifts';
import { Lords } from '../parts/Lords';
import { useHud, type GameCommands } from '../store';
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
      Wave {wave}, {season}, <span className="display" lang="vi">
        {rankAt(rank).name}
      </span>
    </p>
  );
}

export function Paused({ game, open, touch }: MenuScreenProps<GameCommands>) {
  const resume = useRef<HTMLButtonElement>(null);
  const duel = useHud((s) => s.duel);
  useFocusWhen(open, resume);

  return (
    <Menu className="paused" labelledBy="paused-title" open={open} modal>
      <div className="paused__main">
        <h2 id="paused-title" className="menu__title display">
          Paused
        </h2>
        {duel ? <DuelSummary kind={duel} /> : <RunSummary />}
        <div className="menu__actions">
          <Button ref={resume} primary hint={touch ? undefined : 'Esc'} onClick={() => game.resume()}>
            Resume
          </Button>
          <Button onClick={() => (duel ? game.duel(duel) : game.again())}>Restart</Button>
          <Button onClick={() => game.openPicture()}>Paint this moment</Button>
          {duel && <Button onClick={() => game.leaveDuel()}>Back to the book</Button>}
          <Button onClick={() => game.toTitle()}>Back to title</Button>
        </div>
        <Gifts named />
        <Lords named />
        <Counters />
      </div>
      <div className="paused__side">
        <div className="paused__settings">
          <div>
            <h3 className="menu__label">Quality</h3>
            <QualityChoice onChange={(level) => game.setQuality(level)} />
          </div>
          <div>
            <h3 className="menu__label">Sound</h3>
            <SoundChoice onChange={(level) => game.setSound(level)} />
          </div>
        </div>
        <h3 className="menu__label">Controls</h3>
        <ControlList touch={touch} />
      </div>
    </Menu>
  );
}
