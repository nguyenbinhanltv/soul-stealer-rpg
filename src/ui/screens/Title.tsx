import { useEffect, useRef } from 'react';
import { count, rankFor } from '../format';
import { useFocusWhen } from '../hooks';
import { Button } from '../parts/Button';
import { SeasonChoice } from '../parts/Choice';
import { ControlList } from '../parts/ControlList';
import { useHud, type GameCommands } from '../store';
import { Menu, type MenuScreenProps } from './Menu';

function BestRun() {
  const best = useHud((s) => s.best);
  if (best <= 0) return null;
  return (
    <p>
      Best run {count(best)} points, <span lang="vi">{rankFor(best).name}</span>
    </p>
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
  useFocusWhen(open, begin);
  useEnterToBegin(open, game);

  return (
    <Menu className="title" labelledBy="title-name" open={open}>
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
        <BestRun />
      </div>
      <SeasonChoice onChange={(biome) => game.setBiome(biome)} />
      <ControlList touch={touch} compact />
    </Menu>
  );
}
