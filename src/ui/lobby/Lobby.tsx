/**
 * The title as one lobby for the three modes. The first press shows what belongs to a mode, the
 * second one goes in. The tower needs neither a network nor an account, and nothing here waits for either: the server is
 * only asked who is here, and of the other two modes nothing is loaded until somebody goes there.
 */
import { Suspense, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { enterLandscape, leaveLandscape } from '../../engine/landscape';
import { flags } from '../../flags';
import type { Say } from '../../i18n';
import { LANGUAGES } from '../../i18n/language';
import { useT } from '../../i18n/useT';
import { MODES, type ModeId } from '../../modes';
import { answered, askSession, placesOf, type Answer, type Session } from '../../net/account';
import { shown } from '../../world/terms';
import { titled } from '../arena/standing';
import { keepStream, lastStream, pickedTitle } from '../arena/streams';
import { GROUPS, type Group } from '../hub/way';
import { useFocusWhen } from '../hooks';
import { Key } from '../parts/Button';
import { Outdated } from '../parts/Outdated';
import { recall, remember } from '../remember';
import { Menu, type MenuScreenProps } from '../screens/Menu';
import { useHud, type GameCommands } from '../store';
import { TasksLine } from '../tasks/TasksLine';
import { cameByGate, hasLeft, isLeaving } from '../towerGate';
import { wants } from '../tower/saves/sides';
import type { Call, JoinWorld } from '../WorldEntry';
import { worldPage } from '../worldPage';
import { Coin } from './Coin';
import { OnlineDetails, TowerDetails, type Ways } from './Details';
import { arenaDoor, newcomerOf, stageOf, streamOf, unsettled, worldDoor, worthALook, type Door, type Known } from './doors';
import { realmName } from './realm';
import { useSession } from './useSession';

/** It weighs two characters against each other, which nothing else in here does. */
const Invite = import.meta.env.VITE_WORLD === '1' ? worldPage(() => import('./Invite')) : null;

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
  code: 'lobby.needsCode',
} as const;

/** Whoever has no character can make one on the way into the open world, with an account or without. Into the arena only where
 * an account is enough for it. */
const isShut = (door: Door, barred: boolean) => door !== 'open' && door !== 'asking' && (barred || (door !== 'make' && door !== 'sign'));

function lineOf(t: Say, door: Door, arena: boolean, session?: Session): string {
  if (door === 'look') return session?.leaving && session.name ? t('lobby.leaving', { name: session.name }) : t('lobby.attention');
  if (door === 'sign' || door === 'make') return arena ? t(session?.even ? 'lobby.evenGuest' : 'lobby.arenaGuest') : t(door === 'sign' ? 'lobby.worldGuest' : 'lobby.worldLine');
  if (door === 'open' || door === 'asking') return t(!arena ? 'lobby.worldLine' : session?.even ? 'lobby.evenLine' : 'lobby.arenaLine');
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

/** Whether he has done anything since the lobby came up: a finger, a mouse, a key or a gamepad, which presses both. */
function useUntouched(): RefObject<boolean> {
  const untouched = useRef(true);
  useEffect(() => {
    const touch = () => void (untouched.current = false);
    const kinds = ['pointerdown', 'keydown', 'click'];
    for (const kind of kinds) window.addEventListener(kind, touch, { capture: true });
    return () => {
      for (const kind of kinds) window.removeEventListener(kind, touch, { capture: true });
    };
  }, []);
  return untouched;
}

/** Who is here. Where the server keeps accounts closed, only the character of this browser is spoken of. */
function Who({ t, known: { reach, session }, ways }: { t: Say; known: Known; ways: Ways }) {
  if (reach === 'away')
    return (
      <div className="lobby__who">
        <Coin calling={session?.fighter?.calling} body={session?.fighter?.body} title={shown(session?.season, placesOf(session), pickedTitle())} />
        <div>
          <p className="lobby__self">{t(navigator.onLine ? 'lobby.unreached' : 'lobby.offline')}</p>
          <button type="button" className="lobby__link" onClick={ways.ask}>
            {t('lobby.retry')}
          </button>
        </div>
      </div>
    );
  if (!session) return null;
  const { name, account, provider, fighter, leaving } = session;
  const at = fighter && stageOf(fighter),
    title = shown(session.season, placesOf(session), pickedTitle());
  const look = account !== undefined && (unsettled(session) || worthALook(session));
  // A character that is to be deleted cannot be given to an account, and where nobody can sign in there is no button for it.
  if (account === null && provider && !look)
    return (
      <div className="lobby__who">
        <Coin calling={fighter?.calling} body={fighter?.body} />
        <div>
          <p className="lobby__self">{name ?? t('lobby.guest')}</p>
          <button type="button" className="lobby__link" onClick={name ? ways.link : ways.signIn}>
            {name && <span className="lobby__long">{t('lobby.keepLong')}</span>}
            <span className={name ? 'lobby__short' : undefined}>{t('lobby.signInShort')}</span>
          </button>
        </div>
      </div>
    );
  if (!name && !account && !look) return null;
  return (
    <button type="button" className="lobby__who" title={t('lobby.account')} onClick={() => ways.entry()}>
      {(fighter || !name) && <Coin calling={fighter?.calling} body={fighter?.body} title={title} />}
      <span>
        <span className="lobby__self">{name ?? t(account ? 'lobby.signedIn' : 'lobby.guest')}</span>
        {look ? (
          <span className="lobby__note">{t(leaving ? 'lobby.parting' : 'lobby.worthALook')}</span>
        ) : name ? (
          fighter && (
            <span className="lobby__note">
              {t(`glossary.${fighter.calling ?? 'sword'}`)}
              {at && <span className="lobby__long">, {realmName(t, at)}</span>}
              {title && <span className="lobby__long">, {titled(t, title)}</span>}
            </span>
          )
        ) : (
          // Whoever plays the Tower alone has no fighter, and gets titles all the same.
          <span className="lobby__note">{title ? titled(t, title) : t('lobby.nobody')}</span>
        )}
      </span>
    </button>
  );
}

const WANTS = { offer: 'saves.lobbyOffer', choose: 'saves.lobbyChoose', full: 'saves.lobbyFull' } as const;

/** What his saves wait for. Without a word from him nothing changes, so it is one quiet line. */
function Saves({ t, open }: { t: Say; open(): void }) {
  const waits = useHud((s) => wants(s.tower));
  if (!waits) return null;
  return (
    <button type="button" className="lobby__link lobby__saves" onClick={open}>
      {t(WANTS[waits])}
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
  const covered = useHud((s) => s.ladderOpen || s.vowsShown || s.settingsOpen);
  const primary = useRef<HTMLButtonElement>(null);
  const { known, left, ask } = useSession(!!join);
  const { session } = known;
  const [busy, setBusy] = useState(false);
  const [message, say] = useState('');

  const modes = MODES.filter((mode) => mode === 'tower' || (join && (mode === 'world' || session?.arena)));
  // It opens on the mode played last. The arena may only be known of once the server has answered, and then he is led
  // back to it as long as he has touched nothing.
  const [picked, pick] = useState<{ mode: ModeId; company?: boolean; inviting?: boolean }>(() => ({ mode: modes.find((each) => each === recall('mode')) ?? 'tower' }));
  const mode = modes.includes(picked.mode) ? picked.mode : 'tower';
  const untouched = useUntouched();
  const arenaIsOpen = modes.includes('arena');
  useEffect(() => {
    if (arenaIsOpen && untouched.current && recall('mode') === 'arena') pick({ mode: 'arena' });
  }, [arenaIsOpen]);
  const doors: Record<ModeId, Door> = { tower: 'open', world: worldDoor(known), arena: arenaDoor(known) };
  // Where an account is enough for the arena there are two ways in.
  const [stream, turn] = useState(lastStream),
    of = session?.even ? (stream ?? streamOf(session)) : undefined;
  const usable = open && !covered;
  const inviting = !!Invite && !!picked.inviting && mode === 'arena' && doors.arena === 'open';

  // Both sides of his saves come up once by themselves, unless he is about something already. After that they are a line in the corner.
  const offered = useHud((s) => s.tower.state === 'offer');
  useEffect(() => {
    if (usable && offered && untouched.current && game.tower?.unasked) game.openPage('saves');
  }, [usable, offered]);

  /** The question that the last press put to the server, while he waits for the answer. */
  const waiting = useRef<AbortController>(null);
  /** He has turned to something else. What the server says now must not lead him away from it. */
  const drop = () => {
    if (!waiting.current) return;
    waiting.current.abort();
    waiting.current = null;
    setBusy(false);
    leaveLandscape();
  };
  useEffect(() => void (usable || drop()), [usable]);
  useEffect(() => drop, []);

  const choose = (next: ModeId, company = false) => {
    untouched.current = false;
    if (next !== mode) drop();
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
  const back = () => {
    drop();
    say('');
    pick({ mode: 'arena' });
  };
  useKeys(usable, primary, (group) => (inviting && group === 'menu' ? back() : enter(group)));

  /** Why the last press did not lead on. The tower has no place for it: nothing about an account is said there. */
  const refuse = (why = t('lobby.refused')) => {
    if (mode === 'tower') pick({ mode: 'world' });
    say(why);
  };
  /** Asks the server, and goes on with what it says if he is still waiting for it. */
  const send = async (action: string, goOn: (ok: boolean, data: Answer) => void) => {
    if (waiting.current) return;
    const mine = (waiting.current = new AbortController());
    setBusy(true);
    say('');
    const answer = await askSession({ action }, mine.signal).catch(() => undefined);
    if (mine.signal.aborted) return;
    waiting.current = null;
    setBusy(false);
    if (answer) return goOn(answer.ok, answer.data);
    leaveLandscape();
    refuse();
    ask();
  };
  /** To the provider, who sends them back to the entry. */
  const depart = (action: 'signin' | 'link') => () => send(action, (_, { url, error, said }) => (url ? location.assign(url) : refuse(answered(t, error, said) || undefined)));
  /** The arena opens with the way that was chosen here. */
  const kept = () => mode === 'arena' && of && keepStream(of);
  const ways: Ways = {
    ask,
    signIn: () => {
      // The provider sends them back to the entry, and from there they come to where they wanted to go.
      if (mode === 'arena') remember('mode', mode);
      kept();
      void depart('signin')();
    },
    link: depart('link'),
    entry: (restoring) => entry?.(restoring),
    make: () => {
      const newcomer = session && newcomerOf(session, mode === 'arena' && of === 'even');
      kept();
      if (!newcomer) return entry?.();
      void enterLandscape();
      join?.(newcomer, ...(newcomer.arena ? [true] : []));
    },
    invite: Invite ? () => pick({ mode: 'arena', inviting: true }) : undefined,
    go: (call?: Call) => {
      if (waiting.current) return;
      kept();
      void enterLandscape();
      void send('continue', (ok) => {
        if (ok) return join?.(undefined, mode === 'arena', ...(call ? [call] : []));
        // The session is over or something has happened to it. The entry knows what to say.
        leaveLandscape();
        entry?.();
      });
    },
  };

  /** Back to Bến Đèn, for whoever has come by its gate. If there is no way in now, its card says why. */
  const home = () => (doors.world === 'open' ? ways.go() : choose('world'));
  // He has said so in the middle of the Tower already. The lobby has only to know first who he is.
  useEffect(() => {
    if (!usable || !isLeaving() || doors.world === 'asking') return;
    const go = setTimeout(() => {
      hasLeft();
      home();
    });
    return () => clearTimeout(go);
  }, [usable, doors.world]);

  const sworn = useHud((s) => s.vowsOpen && s.vows.length > 0);
  const towerLine = t(sworn ? 'lobby.towerLine' : 'workshops.arrival');
  const lines: Record<ModeId, ReactNode> = {
    tower: best ? (
      <>
        <span className="lobby__what">{towerLine}. </span>
        <span className="lobby__best">{t('lobby.towerBest', { floor: best.wave })}</span>
      </>
    ) : (
      towerLine
    ),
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
        <Saves t={t} open={() => game.openPage('saves')} />
        {session?.tasks && usable && <TasksLine open={() => game.openPage('records', 'feats')} />}
      </div>
      <div className="lobby__side">
        {inviting ? (
          <Suspense fallback={null}>
            <Invite back={back} ask={(call) => ways.go(call)} busy={busy} message={message} />
          </Suspense>
        ) : (
          <>
            <ul className="lobby__modes" aria-label={t('lobby.modes')}>
              {modes.map((id) => (
                <li key={id}>
                  <button type="button" className="lobby__mode" aria-pressed={id === mode} data-shut={isShut(doors[id], id === 'arena' && !session?.even) || undefined} onClick={() => choose(id)}>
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
                  // Before the run turns the phone, so that this does not turn it back.
                  drop();
                  game.start();
                }}
                daily={() => game.openLadder('day')}
                own={session?.fighter && (session.fighter.calling ?? 'sword')}
                ownBody={session?.fighter?.body}
                back={join && cameByGate() ? home : undefined}
                busy={busy}
              />
            ) : (
              <OnlineDetails
                key={mode}
                door={mode === 'arena' ? arenaDoor(known, of) : doors[mode]}
                known={known}
                arena={mode === 'arena'}
                stream={
                  mode === 'arena' && of
                    ? {
                        of,
                        choose: (next) => {
                          untouched.current = false;
                          drop();
                          say('');
                          turn(next);
                        },
                      }
                    : undefined
                }
                left={left}
                ways={ways}
                busy={busy}
                about={picked.company ? t('lobby.company') : undefined}
                message={message}
                primary={primary}
                hint={hint}
              />
            )}
          </>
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
