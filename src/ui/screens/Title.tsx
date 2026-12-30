import type { JoinWorld } from '../WorldEntry';
import { Suspense, useEffect, useRef, useState } from 'react';
import { flags } from '../../flags';
import { useT } from '../../i18n/useT';
import { useFocusWhen } from '../hooks';
import { Lobby } from '../lobby/Lobby';
import { ArmsChoice } from '../parts/ArmsChoice';
import { Button } from '../parts/Button';
import { CallingChoice } from '../parts/CallingChoice';
import { SeasonChoice } from '../parts/Choice';
import { VowsButton } from '../parts/VowsButton';
import { Icon } from '../parts/icons';
import { tap } from '../parts/tap';
import { ControlList } from '../parts/ControlList';
import { Outdated } from '../parts/Outdated';
import { remember } from '../remember';
import { carriesBlades } from '../../engine/calling';
import { useHud, type GameCommands } from '../store';
import { comeByGate } from '../towerGate';
import { worldPage } from '../worldPage';
import { Sandbox } from './Sandbox';
import { Menu, type MenuScreenProps } from './Menu';

function BestRun() {
  const t = useT('tower');
  const best = useHud((s) => s.best);
  if (!best) return null;
  return <p>{t('title.best', { floor: best.wave, points: best.points })}</p>;
}

/** The one setting that is on the title itself, for whoever opens the game in a quiet room. */
function SoundToggle({ onToggle }: { onToggle(): void }) {
  const t = useT('tower');
  const on = useHud((s) => s.settings.sound !== 'off');
  return (
    <button type="button" className="tool" aria-label={t('common.sound')} aria-pressed={on} title={t('common.soundKey')} {...tap(onToggle)}>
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

const Entry = import.meta.env.VITE_WORLD === '1' ? worldPage(() => import('../WorldEntry')) : null;

export function Title({ game, open, touch, direct, joinWorld }: MenuScreenProps<GameCommands> & { direct?: boolean; joinWorld?: JoinWorld }) {
  const [joining, showEntry] = useState<'join' | 'restore' | undefined>(direct ? 'join' : undefined);
  const sandbox = useHud((s) => s.sandboxOpen);
  const join: JoinWorld | undefined =
    Entry && joinWorld
      ? (who, arena, call) => {
          // The lobby opens on it the next time.
          if (flags.hub) remember('mode', arena ? 'arena' : 'world');
          comeByGate(false);
          joinWorld(who, arena, call);
        }
      : undefined;
  if (joining && Entry && join) {
    return (
      <Suspense fallback={null}>
        <Entry touch={touch} join={join} restoring={joining === 'restore'} back={direct ? undefined : () => showEntry(undefined)} toggleSound={() => game.toggleSound()} signed={() => game.tower?.soon(0)} />
      </Suspense>
    );
  }
  if (sandbox) return <Sandbox game={game} open={open} touch={touch} />;
  if (flags.hub) return <Lobby game={game} open={open} touch={touch} join={join} entry={(restoring) => showEntry(restoring ? 'restore' : 'join')} />;
  return <Face game={game} open={open} touch={touch} showEntry={join && (() => showEntry('join'))} />;
}

/** The title as it is without the lobby. */
function Face({ game, open, touch, showEntry }: MenuScreenProps<GameCommands> & { showEntry?: () => void }) {
  const t = useT('tower');
  const begin = useRef<HTMLButtonElement>(null);
  const covered = useHud((s) => s.ladderOpen || s.vowsShown || s.settingsOpen);
  const armed = useHud((s) => carriesBlades(s.calling));
  useFocusWhen(open && !covered, begin);
  useEnterToBegin(open && !covered, game);
  return (
    <Menu className="title" labelledBy="title-name" open={open && !covered}>
      <header className="title__head">
        <h1 id="title-name" className="title__name display" lang="vi">
          <span>Hồn</span> <span>Kiếm</span>
        </h1>
        <p className="title__sub display-italic">{t('title.tagline')}</p>
      </header>
      <div className="title__start" data-world={showEntry ? true : undefined}>
        <Button ref={begin} primary hint={touch ? undefined : 'Enter'} onClick={() => game.start()}>
          {t('glossary.tower')}
        </Button>
        {showEntry && <Button onClick={showEntry}>{t('glossary.world')}</Button>}
        <Button onClick={() => game.openLadder('all')}>{t('glossary.leaderboard')}</Button>
        <Button onClick={() => game.openRecord()}>{t('glossary.book')}</Button>
        <Button onClick={() => game.openLadder('day')}>{t('glossary.daily')}</Button>
        <VowsButton game={game} />
        <BestRun />
        {/* The rows stand on the seasons, so this one stays where it is, whatever changes with the choice above it. */}
        <CallingChoice game={game} className="title__calling" />
        <Outdated className="title__outdated" />
      </div>
      {armed && <ArmsChoice onChange={(arms) => game.setArms(arms)} />}
      <SeasonChoice onChange={(biome) => game.setBiome(biome)} />
      <ControlList touch={touch} compact />
      <div className="title__tools" role="group" aria-label={t('common.settings')}>
        <button type="button" className="tool" aria-label={t('title.sandbox')} title={t('title.sandbox')} {...tap(() => game.showSandbox(true))}>
          <Icon name="slash" />
        </button>
        <SoundToggle onToggle={() => game.toggleSound()} />
        <button type="button" className="tool" aria-label={t('common.settings')} title={t('common.settings')} {...tap(() => game.openSettings())}>
          <Icon name="settings" />
        </button>
      </div>
    </Menu>
  );
}
