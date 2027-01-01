/** Chooses what is on screen. It knows the game only through its commands and touch input. */
import { flags } from '../flags';
import { useT } from '../i18n/useT';
import type { JoinWorld } from './WorldEntry';
import { useEffect, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { useLinger, useMediaQuery } from './hooks';
import { Hud } from './hud/Hud';
import { PerfPanel } from './hud/PerfPanel';
import { Replay } from './screens/Replay';
import { Failure } from './screens/Failure';
import { Fallen } from './screens/Fallen';
import { Ladder } from './screens/Ladder';
import { Loading } from './screens/Loading';
import { Paused } from './screens/Paused';
import { Picture } from './screens/Picture';
import { Record } from './screens/Record';
import { Settings } from './screens/Settings';
import { Title } from './screens/Title';
import { TowerHub } from './screens/TowerHub';
import { Verdict } from './screens/Verdict';
import { Vows } from './screens/Vows';
import { remember } from './remember';
import { useHud, type GameCommands } from './store';
import { TouchControls, type TouchInput } from './touch/TouchControls';
import { WorkshopCue, WorkshopEnd } from './tower/WorkshopFight';

type PlayableGame = GameCommands & { readonly input: TouchInput };

/** Every exit animation is shorter than this. */
const EXIT_MS = 700;

/** Keeps its content mounted, and closed, until it has faded out. */
function Fading({ when, children }: { when: boolean; children: (open: boolean) => ReactNode }) {
  const { shown, leaving } = useLinger(when || null, EXIT_MS);
  return shown && <div className="fading" data-leaving={leaving}>{children(!leaving)}</div>;
}

/**
 * During play the keyboard belongs to the ronin: a clicked button must not take
 * the focus, and Space, which dashes, must not press the one that has it.
 */
const PLAY_GUARDS = {
  onMouseDown: (event: MouseEvent) => event.preventDefault(),
  onKeyUp: (event: KeyboardEvent) => event.code === 'Space' && event.preventDefault(),
  onContextMenu: (event: MouseEvent) => event.preventDefault(),
};

export function Interface({ game, direct, joinWorld }: { game: PlayableGame | null; direct?: boolean; joinWorld?: JoinWorld }) {
  const t = useT('tower');
  const screen = useHud((s) => s.screen);
  const ladder = useHud((s) => s.ladderOpen);
  const vows = useHud((s) => s.vowsShown);
  const settings = useHud((s) => s.settingsOpen);
  const coaching = useHud(s => s.practice && s.screen === 'playing' ? s.coaching : '');
  const preparing = useHud(s => s.preparing);
  const awaits = useHud((s) => s.awaits);
  const warning = useHud((s) => s.settings.warning);
  const entrance = useHud((s) => s.entrance);
  const pad = useHud((s) => s.pad);
  // Whoever has a gamepad in hand needs no buttons on the glass.
  const touch = useMediaQuery('(pointer: coarse)') && !pad;
  const finish = useHud((s) =>
    !s.workshop?.main && (s.screen === 'dead' || (s.screen === 'playing' && s.workshop?.complete)) ? s.workshop : null,
  );
  const playing = screen === 'playing' && !finish;
  const menu = { touch, open: true };
  // The lobby opens on it the next time, whichever way the run began.
  useEffect(() => {
    if (playing && flags.hub) remember('mode', 'tower');
  }, [playing]);

  return (
    <div className={flags.hub ? 'ui field tower' : 'ui'} data-touch={touch} data-pad={pad ?? undefined} data-ladder={ladder || vows} data-settings={settings} data-warning={warning} data-entrance={entrance} {...(playing ? PLAY_GUARDS : {})}>
      {game && (
        <>
          <Fading when={playing || screen === 'paused' || screen === 'dead' || screen === 'verdict'}>{() => <Hud game={game} active={playing} touch={touch} />}</Fading>
          {playing && touch && <TouchControls input={game.input} />}
          {playing && <WorkshopCue />}
          {finish && !settings && <WorkshopEnd game={game} state={finish} />}
          {screen === 'replay' && <Replay game={game} />}
          <PerfPanel game={game} active={playing || screen === 'title'} />
          <Fading when={screen === 'title'}>{(open) => <Title {...menu} direct={direct} joinWorld={joinWorld} game={game} open={open} />}</Fading>
          <Fading when={screen === 'record'}>{(open) => <Record {...menu} game={game} open={open} />}</Fading>
          {/* With the pages in their frame the pause is one of them. */}
          <Fading when={screen === 'paused' && !flags.hub}>{(open) => <Paused {...menu} game={game} open={open} />}</Fading>
          <Fading when={screen === 'picture'}>{(open) => <Picture {...menu} game={game} open={open} />}</Fading>
          <Fading when={screen === 'dead' && !finish}>{(open) => <Fallen {...menu} game={game} open={open} />}</Fading>
          <Fading when={screen === 'verdict'}>{(open) => <Verdict {...menu} game={game} open={open} />}</Fading>
          <Fading when={ladder}>{(open) => <Ladder {...menu} game={game} open={open} />}</Fading>
          <Fading when={vows}>{(open) => <Vows {...menu} game={game} open={open} />}</Fading>
          <Fading when={settings}>
            {(open) => (flags.hub ? <TowerHub {...menu} game={game} open={open} linger={EXIT_MS} /> : <Settings {...menu} game={game} open={open} />)}
          </Fading>
        </>
      )}
      {coaching && !awaits && <p className="practice-coaching">{coaching}</p>}
      {awaits && (
        <p className="awaits" role="status">
          {preparing || t('fight.preparing')}
        </p>
      )}
      <Fading when={screen === 'loading'}>{() => <Loading />}</Fading>
      {screen === 'error' && <Failure />}
    </div>
  );
}
