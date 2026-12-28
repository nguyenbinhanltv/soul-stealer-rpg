import type { Newcomer } from '../WorldEntry';
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { DAILY } from '../../game/config';
import { count } from '../format';
import { useFocusWhen } from '../hooks';
import { ArmsChoice } from '../parts/ArmsChoice';
import { Button } from '../parts/Button';
import { SeasonChoice } from '../parts/Choice';
import { Icon } from '../parts/icons';
import { tap } from '../parts/tap';
import { ControlList } from '../parts/ControlList';
import { Outdated } from '../parts/Outdated';
import { useHud, type GameCommands } from '../store';
import { Sandbox } from './Sandbox';
import { Stale } from './Stale';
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

/** The one setting that is on the title itself, for whoever opens the game in a quiet room. */
function SoundToggle({ onToggle }: { onToggle(): void }) {
  const on = useHud((s) => s.settings.sound !== 'off');
  return (
    <button type="button" className="tool" aria-label="Sound" aria-pressed={on} title="Sound (M)" {...tap(onToggle)}>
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

const Entry = import.meta.env.VITE_WORLD === '1' ? lazy(() => import('../WorldEntry').catch(() => ({ default: Stale }))) : null;

export function Title({ game, open, touch, direct, joinWorld }: MenuScreenProps<GameCommands> & { direct?: boolean; joinWorld?: (who?: Newcomer) => void }) {
  const [joining, showEntry] = useState(!!direct);
  const begin = useRef<HTMLButtonElement>(null);
  const sandbox = useHud((s) => s.sandboxOpen);
  const covered = useHud((s) => s.ladderOpen || s.settingsOpen) || sandbox;
  useFocusWhen(open && !covered && !joining, begin);
  useEnterToBegin(open && !covered && !joining, game);
  if (joining && Entry && joinWorld) {
    return (
      <Suspense fallback={null}>
        <Entry touch={touch} join={joinWorld} back={direct ? undefined : () => showEntry(false)} toggleSound={() => game.toggleSound()} />
      </Suspense>
    );
  }
  if (sandbox) return <Sandbox game={game} open={open} touch={touch} />;

  return (
    <Menu className="title" labelledBy="title-name" open={open && !covered}>
      <header className="title__head">
        <h1 id="title-name" className="title__name display" lang="vi">
          <span>Hồn</span> <span>Kiếm</span>
        </h1>
        <p className="title__sub display-italic">Blades that devour souls</p>
      </header>
      <div className="title__start" data-world={Entry && joinWorld ? true : undefined}>
        <Button ref={begin} primary hint={touch ? undefined : 'Enter'} onClick={() => game.start()}>
          Begin
        </Button>
        {Entry && joinWorld && <Button onClick={() => showEntry(true)}>Open world</Button>}
        <Button onClick={() => game.openLadder('all')}>Leaderboard</Button>
        <Button onClick={() => game.openRecord()}>Book of souls</Button>
        <Button onClick={() => game.openLadder('day')}>{DAILY.meaning}</Button>
        <BestRun />
        <Outdated className="title__outdated" />
      </div>
      <ArmsChoice onChange={(arms) => game.setArms(arms)} />
      <SeasonChoice onChange={(biome) => game.setBiome(biome)} />
      <ControlList touch={touch} compact />
      <div className="title__tools" role="group" aria-label="Settings">
        <button type="button" className="tool" aria-label="Sandbox" title="Sandbox" {...tap(() => game.showSandbox(true))}>
          <Icon name="slash" />
        </button>
        <SoundToggle onToggle={() => game.toggleSound()} />
        <button type="button" className="tool" aria-label="Settings" title="Settings" {...tap(() => game.openSettings())}>
          <Icon name="settings" />
        </button>
      </div>
    </Menu>
  );
}
