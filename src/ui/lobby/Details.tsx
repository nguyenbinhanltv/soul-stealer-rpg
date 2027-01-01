/** What belongs to the mode that is chosen: what he sets out with, where he stands, or why there is no way in. */
import { useEffect, useRef, type ReactNode, type Ref } from 'react';
import { marksIn, openWith } from '../../engine/arms';
import { carriesBlades } from '../../engine/calling';
import { accountTower } from '../../flags';
import { ARMS } from '../../game/config';
import type { CallingId } from '../../game/types';
import type { BodyId } from '../../world/bodies';
import type { Ladder } from '../../world/ranks';
import type { Say } from '../../i18n';
import { useT } from '../../i18n/useT';
import type { Session, Traveler } from '../../net/account';
import { Button } from '../parts/Button';
import { Belongings } from '../parts/Carried';
import { CallingChoice } from '../parts/CallingChoice';
import { SeasonSwitch } from '../parts/Choice';
import { Meter } from '../parts/Meter';
import { tap } from '../parts/tap';
import { VowsButton } from '../parts/VowsButton';
import { useHud, type GameCommands } from '../store';
import type { Call } from '../WorldEntry';
import { stageOf, type Door, type Known, type Stage } from './doors';
import { nextOf, realmName } from './realm';
import { Streams } from './Streams';

/** The one button that goes on. The lobby keeps hold of it, for the key that presses it from anywhere. */
type Primary = Ref<HTMLButtonElement>;

function Arms({ onChange }: { onChange: GameCommands['setArms'] }) {
  const t = useT('tower');
  const marks = useHud((s) => marksIn(s.duels));
  const arms = useHud((s) => s.arms);
  const open = openWith(marks);
  const chosen = useRef<HTMLButtonElement>(null);
  // On a small phone they stand in a row that slides.
  useEffect(() => void chosen.current?.scrollIntoView({ block: 'nearest', inline: 'center' }), [arms]);
  // Before the first marks from duels there is nothing to choose.
  if (open.length < 2) return null;
  return (
    <div className="lobby__arms">
      <p className="lobby__label">{t('lobby.startWith')}</p>
      <div role="group" aria-label={t('title.arms')} className="choice">
        {open.map((id) => (
          <button
            key={id}
            ref={id === arms ? chosen : undefined}
            type="button"
            className="choice__option display"
            aria-label={`${ARMS[id].name}, ${t(`arms.${id}Meaning`)}`}
            aria-pressed={id === arms}
            {...tap(() => onChange(id))}
          >
            <span lang="vi">{ARMS[id].name}</span>
          </button>
        ))}
      </div>
      <p role="status">{t(`arms.${arms}`)}</p>
    </div>
  );
}

interface TowerProps {
  game: GameCommands;
  primary: Primary;
  hint?: string;
  start(): void;
  daily(): void;
  /** Back to the gate that he has come by, if he has. */
  back?(): void;
  busy: boolean;
  /** What his fighter in the open world is, if he has one. */
  own?: CallingId;
  ownBody?: BodyId;
}

export function TowerDetails({ game, primary, hint, start, daily, back, busy, own, ownBody }: TowerProps) {
  const t = useT('tower');
  const armed = useHud((s) => carriesBlades(s.calling));
  return (
    <div className="lobby__box lobby__box--tower">
      <CallingChoice game={game} className="lobby__calling" own={own} ownBody={ownBody} />
      {armed && <Arms onChange={(arms) => game.setArms(arms)} />}
      <div className="lobby__seasons">
        <span className="lobby__label">{t('lobby.firstSeason')}</span>
        <SeasonSwitch onChange={(biome) => game.setBiome(biome)} />
        <VowsButton game={game} />
        {back && (
          <Button sending={busy} onClick={back}>
            <span>
              {t('towerGate.back')} <small>{t('towerGate.backNote')}</small>
            </span>
          </Button>
        )}
      </div>
      <div className="lobby__acts" role="group">
        <Button ref={primary} primary hint={hint} onClick={start}>
          {t('lobby.enterTower')}
        </Button>
        <Button onClick={daily}>
          <span>
            {t('glossary.daily')} <small>{t('lobby.dailyNote')}</small>
          </span>
        </Button>
        {game.startWorkshop && <Button onClick={() => game.openPage('practice', 'workshops')}>{t('workshops.short')}</Button>}
      </div>
    </div>
  );
}

function Next({ t, at }: { t: Say; at: Stage }) {
  const [name, takes] = nextOf(t, at);
  return (
    <div>
      <p className="lobby__label">{t('lobby.next')}</p>
      <p className="lobby__next display">{name}</p>
      <p className="lobby__note">{takes}</p>
    </div>
  );
}

function Standing({ t, who }: { t: Say; who: Traveler }) {
  const at = stageOf(who);
  return (
    <div className="lobby__standing">
      <div>
        <p className="lobby__label">{t('lobby.standing')}</p>
        <p className="lobby__place display" lang="vi">
          {t(who.area === 'lake' ? 'lobby.lake' : 'lobby.dock')}
        </p>
        {at && (
          <>
            <p className="lobby__realm">{realmName(t, at)}</p>
            <Meter label={t('glossary.cultivation')} value={at.ratio} text={realmName(t, at)} />
          </>
        )}
      </div>
      {at && <Next t={t} at={at} />}
    </div>
  );
}

/** What can be done about the way in, by whoever draws the lobby. */
export interface Ways {
  /** Straight in, with the character of this browser. In the arena it can ask a friend at once. */
  go(call?: Call): void;
  /** To the friends who can be asked, where there is an arena to meet them in. */
  invite?(): void;
  make(): void;
  signIn(): void;
  link(): void;
  ask(): void;
  /** The entry of the open world, where everything about a character and an account can be settled. */
  entry(restoring?: boolean): void;
}

type Way = [label: string, act: () => void];
interface Told {
  text: ReactNode;
  note?: string;
  main: Way;
  others?: Way[];
}

/** What stands in the way, and what to do about it. */
function toldAt(t: Say, door: Door, arena: boolean, session: Session | undefined, left: number | undefined, ways: Ways, of?: Ladder): Told {
  const { name = '', provider = '', fighter, leaving, note, account } = session ?? {},
    even = of === 'even';
  const enter = t(arena ? 'lobby.enterArena' : 'lobby.enterWorld');
  switch (door) {
    case 'away':
    case 'closed':
      return {
        text: left === undefined ? t('lobby.retrying') : t(door === 'away' ? 'lobby.retryIn' : 'lobby.servicedFor', { n: left }),
        note: t('lobby.towerWorks'),
        main: [t('lobby.retry'), ways.ask],
      };
    case 'old':
      return { text: t('lobby.datedText'), note: t('lobby.towerWorks'), main: [t('title.update'), () => location.reload()] };
    case 'asking':
      return { text: t('lobby.asking'), main: [enter, () => ways.entry()] };
    case 'look':
      return {
        text: leaving ? t('lobby.leavingText', { name: name ?? '', date: new Date(leaving) }) : (note ?? t('lobby.attentionText')),
        main: [t('lobby.look'), () => ways.entry()],
      };
    case 'sign':
      return {
        text: t(arena ? (even ? 'lobby.evenSignText' : 'lobby.arenaSignText') : accountTower ? 'lobby.guestJoinText' : 'lobby.guestText'),
        main: [t('lobby.signIn', { provider }), ways.signIn],
        // A character without an account is of no use in the arena.
        others: [[t('lobby.code'), () => ways.entry(true)], ...(arena ? [] : [[t('lobby.asGuest'), ways.make] satisfies Way])],
      };
    case 'make':
      return {
        text: t(!arena ? 'lobby.makeText' : even ? 'lobby.evenMakeText' : 'lobby.arenaMakeText'),
        main: [arena ? t('lobby.make') : enter, ways.make],
        // Whoever has signed in without one has none.
        others: account ? undefined : [[t('lobby.haveOne'), () => ways.entry()]],
      };
    case 'link':
      return {
        text: t('lobby.arenaLinkText', { name: name ?? '' }),
        main: provider ? [t('lobby.signIn', { provider }), ways.link] : [t('lobby.look'), () => ways.entry()],
      };
    case 'code':
      return { text: t('lobby.onlyArena', { name: name ?? '' }), main: [t('lobby.giveCode'), () => ways.entry()] };
    case 'open':
      return {
        // Where there are two ways in, the cards have said it.
        text: arena ? !of && t('lobby.arenaText') : fighter ? <Standing t={t} who={fighter} /> : t('lobby.goesOn', { name: name ?? '' }),
        main: [enter, () => ways.go()],
        others: arena && ways.invite ? [[t('lobby.invite'), ways.invite]] : undefined,
      };
  }
}

interface OnlineProps {
  door: Door;
  known: Known;
  arena?: boolean;
  /** Where the arena has two ways in: the one that is chosen, and how to choose the other. */
  stream?: { of: Ladder; choose: (of: Ladder) => void };
  left?: number;
  ways: Ways;
  busy: boolean;
  /** Said by whoever came for the page of company, which is in the open world. */
  about?: string;
  /** What became of the last press, if it did not lead on. */
  message: string;
  primary: Primary;
  hint?: string;
}

export function OnlineDetails({ door, known, arena = false, stream, left, ways, busy, about, message, primary, hint }: OnlineProps) {
  const t = useT('tower');
  const { text, note, main, others = [] } = toldAt(t, door, arena, known.session, left, ways, stream?.of);
  const who = known.session?.fighter;
  // Only a way that leads on is taken by the key.
  const leads = door === 'open' || door === 'make' || door === 'asking';
  const unreached = door === 'away' || door === 'closed';
  const barred = unreached || door === 'old' || door === 'look';
  return (
    <div className="lobby__box" data-barred={barred || undefined}>
      {about && <p className="lobby__about">{about}</p>}
      {stream && !barred && door !== 'asking' && <Streams session={known.session!} {...stream} />}
      {(text || note) && (
        <div className="lobby__told">
          {typeof text === 'string' ? <p>{text}</p> : text}
          {note && <p className="lobby__note">{note}</p>}
        </div>
      )}
      {accountTower && door === 'open' && who?.carried && stream?.of !== 'even' && <Belongings t={t} who={who} />}
      <div className="lobby__acts" role="group">
        <Button ref={primary} primary sending={busy} hint={leads ? hint : undefined} onClick={main[1]}>
          {main[0]}
        </Button>
        {others.map(([label, act]) => (
          <Button key={label} sending={busy} onClick={act}>
            {label}
          </Button>
        ))}
      </div>
      <p className="lobby__note" role="status">
        {/* That nobody answers is said above. */}
        {!unreached && message}
      </p>
    </div>
  );
}
