/** The menu, and during a run the pause: what can be done with the run, the settings most often changed, and the keys. */
import { flags } from '../../flags';
import type { ModeId } from '../../modes';
import { useT } from '../../i18n/useT';
import { Line } from '../hub/SettingsPage';
import { arenaWasOpen } from '../lobby/useSession';
import { inWords } from '../notices';
import { ControlList } from '../parts/ControlList';
import { remember } from '../remember';
import { PracticeResult } from '../screens/Sandbox';
import { WorkshopReport } from './WorkshopFight';
import { useHud, type GameCommands, type HudState } from '../store';
import { cameByGate, leaveByGate } from '../towerGate';
import type { Place } from './place';
import { RunLine } from './RunLine';
import { wants } from './saves/sides';
import { Ways, type WayOut } from './Ways';

/** Only the build with the open world has the other two modes, and of the arena the lobby speaks only where the server has opened it. */
const others = (): readonly ModeId[] => (import.meta.env.VITE_WORLD !== '1' ? [] : arenaWasOpen() ? ['world', 'arena'] : ['world']);
const LINES = { world: 'lobby.worldLine', arena: 'lobby.arenaLine', tower: 'lobby.towerLine' } as const satisfies Record<ModeId, string>;

/** Once more what he is in the middle of. Not all of it begins on the first floor, or as another run. */
function useAgain(game: GameCommands): WayOut {
  const t = useT('tower');
  const duel = useHud((s) => s.duel);
  const rush = useHud((s) => s.rush);
  const drill = useHud((s) => s.drill > 0);
  const race = useHud((s) => s.rivalDelta !== undefined);
  const practice = useHud((s) => s.practice !== null);
  if (rush) return { name: t(rush.route ? 'run.restartExpedition' : 'run.restartRush'), text: t('pages.rushText'), go: () => game.startRush(rush.mode) };
  if (duel) return { name: t('run.restart'), text: t('pages.againText'), go: () => game.duel(duel) };
  if (drill) return { name: t('run.rehearseAgain'), text: t('pages.drillText'), go: () => game.again() };
  return { name: t('run.restart'), text: t(race ? 'pages.raceText' : practice ? 'pages.practiceText' : 'pages.restartText'), go: () => game.again() };
}

const SAVES = { offer: 'saves.toOffer', choose: 'saves.toChoose', full: 'saves.toFull', away: 'saves.toAway', held: 'saves.toHeld', kept: 'saves.toKept' } as const;
/** How the saves of this browser stand to the account, in one line, or nothing as long as there is none. */
const savesOf = (tower: HudState['tower']) => (tower.state === 'off' ? null : SAVES[wants(tower) ?? tower.state]);

/** Where it goes from here. Whatever ends the run says so. */
function Acts({ game, place }: { game: GameCommands; place: Place }) {
  const t = useT('tower');
  const [waits, ran] = [place === 'run', place !== 'title'];
  const duel = useHud((s) => s.duel);
  const rush = useHud((s) => s.rush);
  const again = useAgain(game);
  const saves = useHud((s) => savesOf(s.tower));
  const byGate = cameByGate();
  /** The lobby opens on the mode that he has asked for. */
  const change = (mode: ModeId) => () => {
    remember('mode', mode);
    game.toTitle();
  };
  return (
    <Ways
      ways={[
        { name: t('common.settings'), text: t('pages.settingsText'), go: () => game.openSettings() },
        waits && { name: t('controls.paint'), text: t('pages.paintText'), go: () => game.openPicture() },
        waits && again,
        saves && { name: t('saves.title'), text: t(saves), go: () => game.openPage('saves') },
        { name: t('title.sandbox'), text: t('lobby.sandboxText'), go: () => game.openPage('practice') },
        ran && duel !== null && !rush && { name: t('run.toBook'), text: t('pages.bookText'), go: () => game.leaveDuel() },
        ran && { name: t('pages.toLobby'), text: t('pages.titleText'), go: () => game.toTitle() },
        ran && byGate && { name: t('towerGate.back'), text: t('pages.modeText', { line: t('towerGate.backText') }), go: () => leaveByGate(game) },
        ...others().map((mode) => ran && !(byGate && mode === 'world') && { name: t(`glossary.${mode}`), text: t('pages.modeText', { line: t(LINES[mode]) }), go: change(mode) }),
      ]}
    />
  );
}

/** How a run in the sandbox has gone so far, and whether one without the leaderboard is kept. */
function Standing({ game }: { game: GameCommands }) {
  const t = useT('tower');
  const note = useHud((s) => s.checkpointNote);
  return (
    <section className="settings__part">
      <RunLine />
      {note && <p role="status">{inWords(t, note)}</p>}
      <PracticeResult game={game} />
      <WorkshopReport />
    </section>
  );
}

export function MenuPage({ game, touch, place }: { game: GameCommands; touch: boolean; place: Place }) {
  const t = useT('tower');
  const line = { mode: 'tower', game } as const;
  return (
    <>
      {place !== 'title' && <Standing game={game} />}
      <section className="settings__part">
        <Acts game={game} place={place} />
      </section>
      <section className="settings__part">
        <Line field="autoSlash" {...line} />
        <Line field="sound" name={t('settings.audio')} {...line} />
        {flags.languages && <Line field="language" {...line} />}
      </section>
      <section className="settings__part">
        <h3 className="menu__label">{t('controls.list')}</h3>
        <ControlList touch={touch} />
      </section>
    </>
  );
}
