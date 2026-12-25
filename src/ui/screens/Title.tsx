import { useEffect, useRef } from 'react';
import { count } from '../format';
import { useFocusWhen } from '../hooks';
import { ArmsChoice } from '../parts/ArmsChoice';
import { Button } from '../parts/Button';
import { SeasonChoice } from '../parts/Choice';
import { Icon } from '../parts/icons';
import { tap } from '../parts/tap';
import { ControlList } from '../parts/ControlList';
import { useHud, type GameCommands } from '../store';
import { Menu, type MenuScreenProps } from './Menu';

function BestRun() {
  const best = useHud((s) => s.best);
  if (!best) return null;
  return (
    <p>
      Best run wave {best.wave}, {count(best.points)} points
    </p>
  );
}

/** Now and then a page stays open for so long that the leaderboard has forgotten the game it plays. */
function Outdated() {
  const outdated = useHud((s) => s.outdated);
  if (!outdated) return null;
  return (
    <p className="title__outdated" role="status">
      The game has changed since this page was opened. Runs no longer reach the leaderboard.{' '}
      <button type="button" className="link" onClick={() => location.reload()}>
        Load the new version
      </button>
    </p>
  );
}

/** The only setting on the title, for whoever opens the game in a quiet room. */
function SoundToggle({ onToggle }: { onToggle(): void }) {
  const on = useHud((s) => s.sound !== 'off');
  return (
    <button type="button" className="tool title__sound" aria-label="Sound" aria-pressed={on} title="Sound (M)" {...tap(onToggle)}>
      <Icon name={on ? 'sound' : 'silence'} />
    </button>
  );
}

/** Enter begins from anywhere on the screen; a focused button already answers to it. */
function useEnterToBegin(open: boolean, game: GameCommands): void {
  useEffect(() => {
    if (!open) return;
    const begin = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || event.repeat || event.target instanceof HTMLButtonElement) return;
      game.start();
    };
    window.addEventListener('keydown', begin);
    return () => window.removeEventListener('keydown', begin);
  }, [open, game]);
}

export function Title({ game, open, touch }: MenuScreenProps<GameCommands>) {
  const begin = useRef<HTMLButtonElement>(null);
  const covered = useHud((s) => s.ladderOpen);
  useFocusWhen(open && !covered, begin);
  useEnterToBegin(open && !covered, game);

  return (
    <Menu className="title" labelledBy="title-name" open={open && !covered}>
      <header className="title__head">
        <h1 id="title-name" className="title__name display" lang="vi">
          <span>Hồn</span> <span>Kiếm</span>
        </h1>
        <p className="title__sub display-italic">Blades that devour souls</p>
      </header>
      <div className="title__start">
        <Button ref={begin} primary hint={touch ? undefined : 'Enter'} onClick={() => game.start()}>
          Begin
        </Button>
        <Button onClick={() => game.openLadder('all')}>Leaderboard</Button>
        <Button onClick={() => game.openRecord()}>Book of souls</Button>
        <BestRun />
        <Outdated />
      </div>
      <ArmsChoice onChange={(arms) => game.setArms(arms)} />
      <SeasonChoice onChange={(biome) => game.setBiome(biome)} />
      <ControlList touch={touch} compact />
      <SoundToggle onToggle={() => game.toggleSound()} />
    </Menu>
  );
}
