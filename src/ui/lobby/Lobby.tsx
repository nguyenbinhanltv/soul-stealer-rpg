/**
 * The title as one lobby for the three modes, behind the switch `hub`. The first press shows what belongs to a mode, the
 * second one goes in. The tower needs neither a network nor an account, and nothing here waits for either: the server is
 * only asked who is here, and of the other two modes nothing is loaded until somebody goes there.
 */
import { useEffect, useRef, useState, type RefObject } from 'react';
import { enterLandscape, leaveLandscape } from '../../engine/landscape';
import { flags } from '../../flags';
import type { Say } from '../../i18n';
import { LANGUAGES } from '../../i18n/language';
import { useT } from '../../i18n/useT';
import { MODES, type ModeId } from '../../modes';
import { askSession, type Session } from '../../net/account';
import { GROUPS, type Group } from '../hub/way';
import { useFocusWhen } from '../hooks';
import { Key } from '../parts/Button';
import { Outdated } from '../parts/Outdated';
import { recall, remember } from '../remember';
import { Menu, type MenuScreenProps } from '../screens/Menu';
import { useHud, type GameCommands } from '../store';
import type { JoinWorld } from '../WorldEntry';
import { Coin } from './Coin';
import { OnlineDetails, realmName, TowerDetails, type Ways } from './Details';
import { arenaDoor, newcomerOf, stageOf, worldDoor, type Door, type Known } from './doors';
import { useSession } from './useSession';

/** The groups that a key opens from here, as the open world has them. */
const KEYS: Partial<Record<Group, { code: string; cap: string }>> = {
  arts: { code: 'KeyB', cap: 'B' },
  map: { code: 'KeyG', cap: 'G' },
  company: { code: 'KeyH', cap: 'H' },
  menu: { code: 'Escape', cap: 'Esc' },
};

/** Why there is no way in, in one line. */
const SHUT = {
  away: 'lobby.needsNet',
  closed: 'lobby.serviced',
  old: 'lobby.dated',
  link: 'lobby.arenaUnlinked',
} as const;

/** Whoever has no character can make one on the way into the open world, but not on the way into the arena. */
const isShut = (door: Door, arena: boolean) => door !== 'open' && door !== 'asking' && (arena || door !== 'make');

function lineOf(t: Say, door: Door, arena: boolean, session?: Session): string {
  if (door === 'look') return session?.leaving && session.name ? t('lobby.leaving', { name: session.name }) : t('lobby.attention');
  if (door === 'sign' || door === 'make') return arena ? t('lobby.arenaGuest') : t(door === 'sign' ? 'lobby.worldGuest' : 'lobby.worldLine');
  if (door === 'open' || door === 'asking') return t(arena ? 'lobby.arenaLine' : 'lobby.worldLine');
  return t(SHUT[door]);
}

/** Enter goes on from anywhere on the screen, and the letters open their groups. A focused button already answers to Enter. */
function useKeys(open: boolean, primary: RefObject<HTMLButtonElement | null>, enter: (group: Group) => void): void {
  const turn = useRef(enter);
  turn.current = enter;
  useEffect(() => {
    if (!open) return;
    const press = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) primary.current?.click();
      const group = GROUPS.find((each) => KEYS[each]?.code === event.code);
      if (group) turn.current(group);
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [open, primary]);
}

/** Who is here. Where the server keeps accounts closed, only the character of this browser is spoken of. */
function Who({ t, known: { reach, session }, ways }: { t: Say; known: Known; ways: Ways }) {
  if (reach === 'away')
    return (
      <div className="lobby__who">
        <Coin calling={session?.fighter?.calling} />
        <div>
          <p className="lobby__self">{t(navigator.onLine ? 'lobby.unreached' : 'lobby.offline')}</p>
          <button type="button" className="lobby__link" onClick={ways.ask}>
            {t('lobby.retry')}
          </button>
        </div>
      </div>
    );
  if (!session || (!session.name && session.account === undefined)) return null;
  const { name, account, provider, fighter } = session;
  const at = fighter && stageOf(fighter);
  if (account === null && provider)
    return (
      <div className="lobby__who">
        <Coin calling={fighter?.calling} />
        <div>
          <p className="lobby__self">{name ?? t('lobby.guest')}</p>
          <button type="button" className="lobby__link" onClick={name ? ways.link : ways.signIn}>
            <span className="lobby__long">{t(name ? 'lobby.keepLong' : 'lobby.signInLong')}</span>
            <span className="lobby__short">{t('lobby.signInShort')}</span>
          </button>
        </div>
      </div>
    );
  return (
    <button type="button" className="lobby__who" title={t('lobby.account')} onClick={() => ways.entry()}>
      {(fighter || !name) && <Coin calling={fighter?.calling} />}
      <span>
        <span className="lobby__self">{name ?? t('lobby.signedIn')}</span>
        {fighter && (
          <span className="lobby__note">
            {t(`glossary.${fighter.calling ?? 'sword'}`)}
            {at && <span className="lobby__long">, {realmName(t, at)}</span>}
          </span>
        )}
        {!name && <span className="lobby__note">{t('lobby.nobody')}</span>}
      </span>
    </button>
  );
}

function LanguageButton({ t, game }: { t: Say; game: GameCommands }) {
  const language = useHud((s) => s.settings.language);
  const next = LANGUAGES[(LANGUAGES.indexOf(language) + 1) % LANGUAGES.length];
  const name = t(`choices.${language}`);
  return (
    <button type="button" className="lobby__language" aria-label={`${t('common.language')}: ${name}`} onClick={() => game.set({ language: next })}>
      {name}
    </button>
  );
}

export interface LobbyProps extends MenuScreenProps<GameCommands> {
  /** Both are missing in a build without the open world. Then there is only the tower. */
  join?: JoinWorld;
  entry?: (restoring?: boolean) => void;
}

export function Lobby({ game, open, touch, join, entry }: LobbyProps) {
  const t = useT('tower');
  const best = useHud((s) => s.best);
  const pad = useHud((s) => s.pad);
  const covered = useHud((s) => s.ladderOpen || s.settingsOpen);
  const primary = useRef<HTMLButtonElement>(null);
  const { known, left, ask } = useSession(!!join);
  const { session } = known;
  const [busy, setBusy] = useState(false);
  const [message, say] = useState('');

  const modes = MODES.filter((mode) => mode === 'tower' || (join && (mode === 'world' || session?.arena)));
  // It opens on the mode played last. One that the server only tells of later does not push itself under his finger.
  const [picked, pick] = useState<{ mode: ModeId; company?: boolean }>(() => ({ mode: modes.find((each) => each === recall('mode')) ?? 'tower' }));
  const mode = modes.includes(picked.mode) ? picked.mode : 'tower';
  const doors: Record<ModeId, Door> = { tower: 'open', world: worldDoor(known), arena: arenaDoor(known) };
  const usable = open && !covered;

  const choose = (next: ModeId, company = false) => {
    say('');
    pick({ mode: next, company });
  };
  const enter = (group: Group) => {
    if (group !== 'company') game.enterGroup(group);
    else if (join) choose('world', true);
  };
  useFocusWhen(usable, primary);
  // Choosing a mode leads to its button, so the second press goes in. On the smallest screens it may lie below the edge.
  useEffect(() => {
    if (!usable) return;
    primary.current?.focus({ preventScroll: true });
    primary.current?.scrollIntoView({ block: 'nearest' });
  }, [picked, mode]);
  useKeys(usable, primary, enter);

  const run = async (act: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    say('');
    try {
      await act();
    } catch {
      leaveLandscape();
      say(t('lobby.refused'));
      ask();
    } finally {
      setBusy(false);
    }
  };
  /** To the provider, who sends them back to the entry. */
  const depart = (action: 'signin' | 'link') => () =>
    run(async () => {
      const { data } = await askSession({ action });
      if (data.url) return location.assign(data.url);
      // The tower has no place for it: nothing about an account is said there.
      if (mode === 'tower') pick({ mode: 'world' });
      say(data.error ?? t('lobby.refused'));
    });
  const ways: Ways = {
    ask,
    signIn: depart('signin'),
    link: depart('link'),
    entry: (restoring) => entry?.(restoring),
    make: () => {
      const newcomer = session && newcomerOf(session);
      if (!newcomer) return entry?.();
      void enterLandscape();
      join?.(newcomer);
    },
    go: () =>
      run(async () => {
        void enterLandscape();
        const { ok } = await askSession({ action: 'continue' });
        if (ok) return join?.(undefined, mode === 'arena');
        // The session is over or something has happened to it. The entry knows what to say.
        leaveLandscape();
        entry?.();
      }),
  };

  const lines: Record<ModeId, string> = {
    tower: best ? t('lobby.towerBest', { floor: best.wave }) : t('lobby.towerLine'),
    world: lineOf(t, doors.world, false, session),
    arena: lineOf(t, doors.arena, true, session),
  };
  const hint = touch ? undefined : 'Enter';
  return (
    <Menu className="lobby" labelledBy="title-name" open={usable}>
      <header className="lobby__head">
        <h1 id="title-name" className="lobby__name display" lang="vi">
          {t('lobby.game')}
        </h1>
        <p className="lobby__sub display-italic">{t('title.tagline')}</p>
      </header>
      <div className="lobby__corner" role="group">
        {flags.languages && <LanguageButton t={t} game={game} />}
        {join && <Who t={t} known={known} ways={ways} />}
        <Outdated className="lobby__outdated" />
      </div>
      <div className="lobby__side">
        <ul className="lobby__modes" aria-label={t('lobby.modes')}>
          {modes.map((id) => (
            <li key={id}>
              <button type="button" className="lobby__mode" aria-pressed={id === mode} data-shut={isShut(doors[id], id === 'arena') || undefined} onClick={() => choose(id)}>
                <i className="lozenge" data-on={id === mode} />
                <span>
                  <span className="lobby__title display">{t(`glossary.${id}`)}</span>
                  <span className="lobby__line">{lines[id]}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {mode === 'tower' ? (
          <TowerDetails
            game={game}
            primary={primary}
            hint={hint}
            start={() => {
              remember('mode', 'tower');
              game.start();
            }}
            daily={() => game.openLadder('day')}
          />
        ) : (
          <OnlineDetails
            key={mode}
            door={doors[mode]}
            known={known}
            arena={mode === 'arena'}
            left={left}
            ways={ways}
            busy={busy}
            about={picked.company ? t('lobby.company') : undefined}
            message={message}
            primary={primary}
            hint={hint}
          />
        )}
      </div>
      <nav className="lobby__groups" aria-label={t('hub.groups')}>
        <div role="group">
          {GROUPS.filter((group) => group !== 'company' || join).map((group) => (
            <button key={group} type="button" onClick={() => enter(group)}>
              {KEYS[group] && !touch && !pad && <Key>{KEYS[group].cap}</Key>}
              {t(`hub.${group}`)}
            </button>
          ))}
        </div>
      </nav>
    </Menu>
  );
}
