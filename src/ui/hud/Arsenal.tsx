/** The blade fan, with dash and volley readiness on either side. */
import type { CSSProperties } from 'react';
import type { Asked } from '../../engine/commands';
import { flags } from '../../flags';
import { BLADES, FORMATIONS, MAX_BLADES, MAX_TIER, MYRIAD, RELICS } from '../../game/config';
import type { BladePhase, VolleyState } from '../../game/types';
import type { PlainKey } from '../../i18n';
import { useT } from '../../i18n/useT';
import { percent, roman } from '../format';
import { BladeGlyph } from '../parts/BladeGlyph';
import { ActionHint } from '../parts/Button';
import { Lords } from '../parts/Lords';
import { Meter } from '../parts/Meter';
import { tap } from '../parts/tap';
import { useHud, type GameCommands, type HudBlade, type HudState } from '../store';
import { SkillBars, useLook } from './Skills';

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

interface SlotProps {
  blade: HudBlade | undefined;
  index: number;
  /** It undoes the enemy in sight. */
  answers: boolean;
}

function Slot({ blade, index, answers }: SlotProps) {
  const t = useT('tower');
  const position = { '--slot': index } as CSSProperties;
  if (!blade) {
    return (
      <li className="slot slot--empty" style={position}>
        <span className="sr-only">{t('fight.empty')}</span>
      </li>
    );
  }
  const place = placeOf(blade.phase);
  const awake = blade.tier === MAX_TIER;
  return (
    <li className={`slot slot--${place}`} data-awake={awake} style={position}>
      {/* Keyed by tier as well, so a merge draws the blade in again. */}
      <span key={`${blade.id}-${blade.tier}`} className="slot__blade">
        <BladeGlyph archetype={blade.archetype} tier={blade.tier} />
      </span>
      {answers && <i className="slot__star" />}
      <span className="slot__tier display" aria-hidden="true">
        {roman(blade.tier)}
      </span>
      <span className="sr-only">
        <span lang="vi">{BLADES[blade.archetype].name}</span>
        {[
          '',
          t('fight.tier', { tier: blade.tier }),
          t(`fight.${place}`),
          ...(awake ? [t('fight.awakened', { name: RELICS[blade.archetype].name })] : []),
          ...(answers ? [t('fight.answers')] : []),
        ].join(', ')}
      </span>
    </li>
  );
}

/** An arc about the point the fan turns on, in the units of `.fan`. */
const RAIL = 'M37.100 88.600A195 195 0 0 1 198.900 88.600';

/** Fills from one end to the other while the volley cools down. */
function Rail() {
  const ready = useHud((s) => s.volleyReady);
  return (
    <svg className="fan__rail" viewBox="0 0 236 106" aria-hidden="true">
      <path d={RAIL} />
      <path className="fan__sweep" d={RAIL} pathLength={1} strokeDashoffset={1 - ready} />
    </svg>
  );
}

/** The bell line fills until the bell can take another blow. */
function BellLine() {
  const t = useT('tower');
  const rested = useHud((s) => s.bell);
  return <Meter label={t('fight.bell')} value={rested} text={rested >= 1 ? t('fight.ready') : percent(rested)} className="meter--bell" />;
}

/** The name of the formation under the middle of the fan. Fingers tap the fan itself to change it. */
function Formation({ game, touch }: ArsenalProps) {
  const t = useT('tower');
  const id = useHud((s) => s.formation);
  const { name } = FORMATIONS[id];
  return (
    <>
      <div className="formation">
        <ActionHint action="formation" />
        <span lang="vi">{name}</span>
        {id === 'bell' && <BellLine />}
      </div>
      {touch && <button type="button" className="fan__change" aria-label={t('fight.change')} {...tap(() => game.changeFormation())} />}
    </>
  );
}

export function Fan({ game, touch }: ArsenalProps) {
  const t = useT('tower');
  const blades = useHud((s) => s.blades);
  const volley = useHud((s) => s.volley);
  const formation = useHud((s) => s.formation);
  const answer = useHud((s) => s.answer);
  return (
    <div className="fan" data-volley={volley} data-formation={formation}>
      <Rail />
      <ol aria-label={t('fight.spirits')}>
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
  action: Asked;
  /** 0..1 */
  ready: number;
  className: string;
}

function Ability({ label, action, ready, className }: AbilityProps) {
  const t = useT('tower');
  return (
    <div className={`ability ${className}`} data-ready={ready >= 1}>
      <p className="ability__name" aria-hidden="true">
        <ActionHint action={action} />
        {label}
      </p>
      <Meter label={label} value={ready} text={ready >= 1 ? t('fight.ready') : percent(ready)} className="meter--thin" />
    </div>
  );
}

/** What the dash comes to right now. A lord on his knees may be waiting for another key than this one. */
export const dashOf = ({ held, last, issen, ride }: HudState): PlainKey => (held ? 'fight.tear' : last && issen ? 'fight.last' : issen ? 'fight.issen' : ride > 0 ? 'fight.riding' : 'fight.dash');

function Dash() {
  const t = useT('tower');
  const ready = useHud((s) => (s.ride > 0 ? s.ride : s.dash));
  const cuts = useHud((s) => s.issen || s.held);
  return <Ability label={t(useHud(dashOf))} action="dash" ready={ready} className={cuts ? 'ability--dash ability--cuts' : 'ability--dash'} />;
}

/** What the key of the volley does with the blades where they are. */
export const VOLLEYS = { ready: 'fight.volley', wheel: 'fight.release', pointing: 'fight.letGo', flying: 'fight.recall', recalling: 'fight.recalling', cooldown: 'fight.volley' } as const satisfies Record<VolleyState['phase'], PlainKey>;

function Volley() {
  const t = useT('tower');
  const phase = useHud((s) => s.volley);
  const ready = useHud((s) => s.volleyReady);
  return <Ability label={t(VOLLEYS[phase])} action="e" ready={ready} className="ability--volley" />;
}

/** Behind the switch that gives it a key. */
function Moon() {
  const t = useT('tower');
  const hangs = useHud((s) => s.moonHangs);
  return <Ability label={t(hangs ? 'fight.moonShut' : 'fight.moon')} action="q" ready={useHud((s) => (s.moonHangs ? 1 : s.moon))} className="ability--moon" />;
}

/** Shows up over the fan for as long as fervor could turn the wheel. */
function WheelPrompt() {
  const t = useT('tower');
  const ready = useHud((s) => s.wheelReady && s.volley === 'ready');
  return (
    <p className="wheel-prompt" data-ready={ready} aria-hidden="true">
      <ActionHint action="r" />
      {t('glossary.wheel')}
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
      <ActionHint action="myriad" />
      <span lang="vi">{MYRIAD.name}</span>
    </p>
  );
}

export function Arsenal({ game, touch }: ArsenalProps) {
  const t = useT('tower');
  const look = useLook();
  if (look) {
    return (
      <section className="arsenal arsenal--skills" aria-label={t('fight.skills')}>
        {!touch && <Dash />}
        {!touch && <Lords />}
        {!touch && <SkillBars />}
      </section>
    );
  }
  return (
    <section className="arsenal" aria-label={t('fight.blades')}>
      {!touch && <Dash />}
      {!touch && <Lords />}
      <Fan game={game} touch={touch} />
      {!touch && <Volley />}
      {!touch && flags.keys && <Moon />}
      {!touch && <WheelPrompt />}
      <CallPrompt game={game} touch={touch} />
    </section>
  );
}
