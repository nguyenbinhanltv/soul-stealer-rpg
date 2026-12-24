/** Vạn Hồn Lục, the Record of Ten Thousand Souls: everybody he has met and every blade he has forged, to be turned about and looked at. */
import { useEffect, useRef, type PointerEvent } from 'react';
import { countMarks, marksOf } from '../../engine/duels';
import { FAMILIES, isKnown, KINDS } from '../../engine/souls';
import { BLADES, COUNTERS, FIRST_MET, MAX_TIER, RECORD, RELICS, UNDOING } from '../../game/config';
import type { BladeArchetype, BladeTier, EnemyKind, Exhibit } from '../../game/types';
import { count, roman, stopwatch } from '../format';
import { useFocusWhen } from '../hooks';
import { BladeGlyph } from '../parts/BladeGlyph';
import { Button } from '../parts/Button';
import { Laurels } from '../parts/Laurels';
import { useHud, type GameCommands } from '../store';
import { Menu, type MenuScreenProps } from './Menu';
import { PAGES } from './pages';

const TIERS = Array.from({ length: MAX_TIER }, (_, i) => (i + 1) as BladeTier);
/** Radians for a drag across a stage as wide as it is high, and how much nearer one notch of a wheel goes. */
const TURNS = 3.4;
const TILTS = 1.6;
const NOTCH = 0.0011;

const preyOf = (family: BladeArchetype) => KINDS.filter((kind) => UNDOING[kind].by === family).map((kind) => PAGES[kind].meaning.toLowerCase());

/** The part of the picture that can be dragged, with one finger to turn it and with two to come nearer. */
function Stage({ game }: { game: GameCommands }) {
  const stage = useRef<HTMLDivElement>(null);
  const held = useRef(new Map<number, { x: number; y: number }>());
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    // React listens for wheels passively, and then the page could not keep its place.
    const roll = (event: WheelEvent) => {
      event.preventDefault();
      game.approachPage(Math.exp(event.deltaY * NOTCH));
    };
    element.addEventListener('wheel', roll, { passive: false });
    return () => element.removeEventListener('wheel', roll);
  }, [game]);

  const grasp = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    held.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
  };
  const drag = (event: PointerEvent<HTMLDivElement>) => {
    const fingers = held.current;
    const last = fingers.get(event.pointerId);
    if (!last) return;
    const other = [...fingers].find(([id]) => id !== event.pointerId)?.[1];
    const { clientX: x, clientY: y } = event;
    if (other) {
      const before = Math.hypot(last.x - other.x, last.y - other.y);
      const after = Math.hypot(x - other.x, y - other.y);
      if (after > 0) game.approachPage(before / after);
    } else {
      const { clientHeight: height } = event.currentTarget;
      game.turnPage(((last.x - x) / height) * TURNS, ((y - last.y) / height) * TILTS);
    }
    fingers.set(event.pointerId, { x, y });
  };
  const letGo = (event: PointerEvent<HTMLDivElement>) => held.current.delete(event.pointerId);

  return <div ref={stage} className="record__stage" onPointerDown={grasp} onPointerMove={drag} onPointerUp={letGo} onPointerCancel={letGo} />;
}

/** How many of the three marks he has earned in duels with somebody. */
const Tally = ({ shown }: { shown: number }) =>
  shown > 0 && (
    <span className="record__tally" role="img" aria-label={`${shown} of 3 marks`}>
      {Array.from({ length: 3 }, (_, i) => (
        <i key={i} data-on={i < shown} />
      ))}
    </span>
  );

/** All there is to be found, whether he has found it or not. */
function Contents({ game }: { game: GameCommands }) {
  const souls = useHud((s) => s.souls);
  const page = useHud((s) => s.page);
  const duels = useHud((s) => s.duels);
  const read = (next: Exhibit) => () => game.readPage(next);
  return (
    <nav className="record__contents" aria-label="Pages">
      <ul className="record__foes">
        {KINDS.map((kind) => {
          const next: Exhibit = { sort: 'foe', kind };
          const known = isKnown(souls, next);
          const { name, meaning } = PAGES[kind];
          return (
            <li key={kind}>
              <button type="button" className="record__entry" data-known={known} aria-current={page.sort === 'foe' && page.kind === kind ? 'page' : undefined} onClick={read(next)}>
                <span className="lozenge" data-on={known} />
                <span className="record__name display" lang="vi">
                  {name}
                </span>
                <span className="record__meaning">{known ? meaning : 'Not met yet'}</span>
                <Tally shown={countMarks(marksOf(duels, kind))} />
              </button>
            </li>
          );
        })}
      </ul>
      <ul className="record__blades">
        {FAMILIES.map((family) => (
          <li key={family} className="record__family" role="group" aria-label={BLADES[family].meaning}>
            <BladeGlyph archetype={family} />
            {TIERS.map((tier) => {
              const next: Exhibit = { sort: 'blade', archetype: family, tier };
              const known = isKnown(souls, next);
              const here = page.sort === 'blade' && page.archetype === family && page.tier === tier;
              return (
                <button key={tier} type="button" className="record__tier display" data-known={known} data-awake={known && tier === MAX_TIER} aria-current={here ? 'page' : undefined} aria-label={`${BLADES[family].meaning} ${roman(tier)}${known ? '' : ', not forged'}`} onClick={read(next)}>
                  {roman(tier)}
                </button>
              );
            })}
          </li>
        ))}
      </ul>
    </nav>
  );
}

function FoePage({ kind, game }: { kind: EnemyKind; game: GameCommands }) {
  const felled = useHud((s) => s.souls.foes[kind]);
  const acting = useHud((s) => s.acting);
  const duels = useHud((s) => s.duels);
  const best = duels[kind];
  const { name, meaning, tale, advice } = PAGES[kind];
  const { by } = UNDOING[kind];
  const known = felled !== undefined;
  return (
    <>
      <h3 className="record__title display" lang="vi">
        {name}
      </h3>
      <p className="record__sub display-italic">{meaning}</p>
      <p className="record__tale">{tale}</p>
      {known ? (
        <>
          <p className="record__advice">{advice}</p>
          <dl className="record__facts">
            <div>
              <dt className="menu__label">Felled</dt>
              <dd className="display">{count(felled)}</dd>
            </div>
            <div>
              <dt className="menu__label">Undone by</dt>
              <dd className="display">{by ? BLADES[by].meaning : 'Nothing but you'}</dd>
            </div>
            {best && (
              <div>
                <dt className="menu__label">Best duel</dt>
                <dd className="display">{stopwatch(best.time)}</dd>
              </div>
            )}
          </dl>
          <div className="record__acts">
            <Button onClick={() => game.perform(!acting)}>{acting ? 'Hold still' : 'Show what it does'}</Button>
            <Button onClick={() => game.duel(kind)}>Cross swords</Button>
          </div>
          <Laurels kind={kind} marks={marksOf(duels, kind)} />
        </>
      ) : (
        <p className="record__advice">You have only heard of it. They say it comes from wave {FIRST_MET[kind]} on.</p>
      )}
    </>
  );
}

function BladePage({ archetype, tier }: { archetype: BladeArchetype; tier: BladeTier }) {
  const best = useHud((s) => s.souls.blades[archetype]);
  const { name, meaning } = BLADES[archetype];
  const divine = tier === MAX_TIER;
  return (
    <>
      <h3 className="record__title display" lang="vi">
        {name} <span className="record__rank">{roman(tier)}</span>
      </h3>
      <p className="record__sub display-italic">{meaning}</p>
      {best >= tier ? (
        <>
          <p className="record__tale">{COUNTERS[archetype].rule}.</p>
          {divine && (
            <p className="record__advice record__advice--divine">
              <b className="display" lang="vi">
                {RELICS[archetype].name}
              </b>{' '}
              {RELICS[archetype].rule}.
            </p>
          )}
          <dl className="record__facts">
            <div>
              <dt className="menu__label">Undoes</dt>
              <dd className="record__prey">{preyOf(archetype).join(', ')}</dd>
            </div>
          </dl>
        </>
      ) : (
        <p className="record__advice">Not forged yet. Two blades of tier {roman(tier > 1 ? tier - 1 : 1)} become one of tier {roman(tier > 1 ? tier : 2)}.</p>
      )}
    </>
  );
}

export function Record({ game, open, touch }: MenuScreenProps<GameCommands>) {
  const close = useRef<HTMLButtonElement>(null);
  const page = useHud((s) => s.page);
  const met = useHud((s) => Object.keys(s.souls.foes).length);
  const forged = useHud((s) => FAMILIES.reduce((sum, family) => sum + s.souls.blades[family], 0));
  useFocusWhen(open, close);
  useEffect(() => {
    if (!open) return;
    const leave = (event: KeyboardEvent) => event.key === 'Escape' && game.closeRecord();
    window.addEventListener('keydown', leave);
    return () => window.removeEventListener('keydown', leave);
  }, [open, game]);

  return (
    <Menu className="record" labelledBy="record-title" open={open}>
      <Stage game={game} />
      <header className="record__head">
        <h2 id="record-title" className="menu__title display" lang="vi">
          {RECORD.name}
        </h2>
        <p className="record__motto display-italic">
          {RECORD.meaning}, {met + forged} of {KINDS.length + FAMILIES.length * MAX_TIER}
        </p>
      </header>
      <Contents game={game} />
      <article className="record__page" aria-live="polite">
        {page.sort === 'foe' ? <FoePage kind={page.kind} game={game} /> : <BladePage archetype={page.archetype} tier={page.tier} />}
      </article>
      <div className="record__close">
        <Button ref={close} primary hint={touch ? undefined : 'Esc'} onClick={() => game.closeRecord()}>
          Back
        </Button>
      </div>
    </Menu>
  );
}
