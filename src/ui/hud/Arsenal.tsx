/** The blade fan, with dash and volley readiness on either side. */
import type { CSSProperties, ReactNode } from 'react';
import type { PadButton } from '../../engine/gamepad';
import { BLADES, FORMATIONS, ISSEN, LAST, MAX_BLADES, MAX_TIER, MYRIAD, RELICS, WHEEL } from '../../game/config';
import type { BladePhase, VolleyState } from '../../game/types';
import { percent, roman } from '../format';
import { BladeGlyph } from '../parts/BladeGlyph';
import type { Action } from '../../engine/keys';
import { ActionHint } from '../parts/Button';
import { Lords } from '../parts/Lords';
import { Meter } from '../parts/Meter';
import { tap } from '../parts/tap';
import { useHud, type GameCommands, type HudBlade } from '../store';

interface ArsenalProps {
  game: GameCommands;
  touch: boolean;
}

type Place = 'home' | 'away' | 'returning' | 'under';

function placeOf(phase: BladePhase): Place {
  if (phase === 'orbit') return 'home';
  if (phase === 'ride') return 'under';
  return phase === 'recall' ? 'returning' : 'away';
}

const PLACE_TEXT: Record<Place, string> = { home: 'at your side', away: 'in the field', returning: 'coming back', under: 'under your feet' };

interface SlotProps {
  blade: HudBlade | undefined;
  index: number;
  /** It undoes the enemy in sight. */
  answers: boolean;
  /** Drawn and read out instead of the blade. */
  mark?: { glyph: ReactNode; name: string };
}

export function Slot({ blade, index, answers, mark }: SlotProps) {
  const position = { '--slot': index } as CSSProperties;
  if (!blade) {
    return (
      <li className="slot slot--empty" style={position}>
        <span className="sr-only">Empty</span>
      </li>
    );
  }
  const place = placeOf(blade.phase);
  const awake = blade.tier === MAX_TIER;
  return (
    <li className={`slot slot--${place}`} data-awake={awake} style={position}>
      {/* Keyed by tier as well, so a merge draws the blade in again. */}
      <span key={`${blade.id}-${blade.tier}`} className="slot__blade">
        {mark?.glyph ?? <BladeGlyph archetype={blade.archetype} tier={blade.tier} />}
      </span>
      {answers && <i className="slot__star" />}
      <span className="slot__tier display" aria-hidden="true">
        {roman(blade.tier)}
      </span>
      {mark && (
        <span className="sr-only" lang="vi">
          {mark.name} · bậc {blade.tier}
        </span>
      )}
      <span className="sr-only" hidden={!!mark}>
        <span lang="vi">{BLADES[blade.archetype].name}</span>, tier {blade.tier}, {PLACE_TEXT[place]}
        {awake && (
          <>
            , awakened to <span lang="vi">{RELICS[blade.archetype].name}</span>
          </>
        )}
        {answers && ', undoes the enemy in sight'}
      </span>
    </li>
  );
}

/** An arc about the point the fan turns on, in the units of `.fan`. */
const RAIL = 'M37.100 88.600A195 195 0 0 1 198.900 88.600';

/** Fills from one end to the other while the volley cools down. */
function Rail() {
  const ready = useHud((s) => s.volleyReady);
  return <FanRail ready={ready} />;
}

export function FanRail({ ready }: { ready: number }) {
  return (
    <svg className="fan__rail" viewBox="0 0 236 106" aria-hidden="true">
      <path d={RAIL} />
      <path className="fan__sweep" d={RAIL} pathLength={1} strokeDashoffset={1 - ready} />
    </svg>
  );
}

/** The bell line fills until the bell can take another blow. */
function BellLine() {
  const rested = useHud((s) => s.bell);
  return <Meter label="Bell" value={rested} text={rested >= 1 ? 'Ready' : percent(rested)} className="meter--bell" />;
}

/** The name of the formation under the middle of the fan. Fingers tap the fan itself to change it. */
function Formation({ game, touch }: ArsenalProps) {
  const id = useHud((s) => s.formation);
  const { name } = FORMATIONS[id];
  return (
    <>
      <div className="formation">
        <ActionHint action="formation" pad="east" />
        <span lang="vi">{name}</span>
        {id === 'bell' && <BellLine />}
      </div>
      {touch && <button type="button" className="fan__change" aria-label="Change formation" {...tap(() => game.changeFormation())} />}
    </>
  );
}

function Fan({ game, touch }: ArsenalProps) {
  const blades = useHud((s) => s.blades);
  const volley = useHud((s) => s.volley);
  const formation = useHud((s) => s.formation);
  const answer = useHud((s) => s.answer);
  return (
    <div className="fan" data-volley={volley} data-formation={formation}>
      <Rail />
      <ol aria-label="Spirit blades">
        {Array.from({ length: MAX_BLADES }, (_, i) => (
          <Slot key={blades[i]?.id ?? `empty-${i}`} blade={blades[i]} index={i} answers={blades[i]?.archetype === answer} />
        ))}
      </ol>
      <Formation game={game} touch={touch} />
    </div>
  );
}

interface AbilityProps {
  label: string;
  action: Action;
  pad: PadButton;
  /** 0..1 */
  ready: number;
  className: string;
}

export function Ability({ label, action, pad, ready, className }: AbilityProps) {
  return (
    <div className={`ability ${className}`} data-ready={ready >= 1}>
      <p className="ability__name" aria-hidden="true">
        <ActionHint action={action} pad={pad} />
        {label}
      </p>
      <Meter label={label} value={ready} text={ready >= 1 ? 'Ready' : percent(ready)} className="meter--thin" />
    </div>
  );
}

function Dash() {
  const rides = useHud((s) => s.ride > 0);
  const ready = useHud((s) => (s.ride > 0 ? s.ride : s.dash));
  const held = useHud((s) => s.held);
  const cuts = useHud((s) => s.issen || s.held);
  const last = useHud((s) => s.last);
  return <Ability label={held ? 'Tear free' : last ? LAST.meaning : cuts ? ISSEN.meaning : rides ? 'Riding' : 'Dash'} action="dash" pad="south" ready={ready} className={cuts ? 'ability--dash ability--cuts' : 'ability--dash'} />;
}

export const VOLLEY_LABEL: Record<VolleyState['phase'], string> = {
  ready: 'Volley',
  wheel: 'Release',
  pointing: 'Let go',
  flying: 'Recall',
  recalling: 'Returning',
  cooldown: 'Volley',
};

function Volley() {
  const phase = useHud((s) => s.volley);
  const ready = useHud((s) => s.volleyReady);
  return <Ability label={VOLLEY_LABEL[phase]} action="volley" pad="r1" ready={ready} className="ability--volley" />;
}

/** Shows up over the fan for as long as fervor could turn the wheel. */
function WheelPrompt() {
  const ready = useHud((s) => s.wheelReady && s.volley === 'ready');
  return (
    <p className="wheel-prompt" data-ready={ready} aria-hidden="true">
      <ActionHint action="wheel" pad="north" />
      {WHEEL.meaning}
    </p>
  );
}

/** The ten thousand swords can be called. Fingers tap the words themselves. */
function CallPrompt({ game, touch }: ArsenalProps) {
  const ready = useHud((s) => s.calls);
  if (touch) {
    return (
      <button type="button" className="call-prompt" data-ready={ready} disabled={!ready} {...tap(() => game.callSwords())}>
        <span lang="vi">{MYRIAD.name}</span>
      </button>
    );
  }
  return (
    <p className="call-prompt" data-ready={ready} aria-hidden="true">
      <ActionHint action="myriad" pad="l2" />
      <span lang="vi">{MYRIAD.name}</span>
    </p>
  );
}

export function Arsenal({ game, touch }: ArsenalProps) {
  return (
    <section className="arsenal" aria-label="Blades">
      {!touch && <Dash />}
      {!touch && <Lords />}
      <Fan game={game} touch={touch} />
      {!touch && <Volley />}
      {!touch && <WheelPrompt />}
      <CallPrompt game={game} touch={touch} />
    </section>
  );
}
