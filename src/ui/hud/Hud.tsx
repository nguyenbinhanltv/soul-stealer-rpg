/** Everything on screen during a run. It stays mounted under the menus and only fades. */
import { useRef } from 'react';
import { useFocusWhen } from '../hooks';
import { useHud, type GameCommands } from '../store';
import { Arsenal } from './Arsenal';
import { Announcer, Headline, Notes, useBanners } from './Banners';
import { Gifts } from '../parts/Gifts';
import { BossBar } from './BossBar';
import { DuelPanel } from './DuelPanel';
import { Offer } from './Offer';
import { QuickControls } from './QuickControls';
import { RankPanel } from './RankPanel';
import { Vitals } from './Vitals';
import { WavePanel } from './WavePanel';

interface HudProps {
  game: GameCommands;
  /** False while a menu covers the run. */
  active: boolean;
  touch: boolean;
}

export function Hud({ game, active, touch }: HudProps) {
  const root = useRef<HTMLDivElement>(null);
  const duel = useHud((s) => s.duel);
  const { headline, notes, spoken, dispatch } = useBanners();
  // Buttons of the menu that just closed take the focus with them; keys and Tab should start here.
  useFocusWhen(active, root);

  return (
    <div ref={root} className="hud" role="region" aria-label="Run" tabIndex={-1} inert={!active}>
      <div className="bars" aria-hidden="true" />
      <Offer game={game} />
      <Headline banner={headline} dispatch={dispatch} />
      <div className="hud__top">
        <div className="hud__status">
          {duel ? (
            <DuelPanel kind={duel} />
          ) : (
            <>
              <WavePanel />
              <RankPanel />
              <Gifts />
            </>
          )}
        </div>
        <BossBar />
        <QuickControls game={game} />
        <Notes banners={notes} dispatch={dispatch} />
      </div>
      <div className="hud__bottom">
        <Vitals />
        <Arsenal game={game} touch={touch} />
      </div>
      <Announcer banner={spoken} />
    </div>
  );
}
