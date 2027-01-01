/** Lower right: what he can do, a hexagon for each. Fervor and sword intent run round the one that they are for. */
import { useEffect } from 'react';
import { MYRIAD, WHEEL } from '../../game/config';
import { useT } from '../../i18n/useT';
import { clamp01, percent, pointed } from '../format';
import { ActionHint } from '../parts/Button';
import { Gauge } from '../parts/Gauge';
import { Cool, Hex } from '../parts/Hex';
import { Icon } from '../parts/icons';
import { Lords } from '../parts/Lords';
import { Meter } from '../parts/Meter';
import { hold, tap } from '../parts/tap';
import { flags } from '../../flags';
import { useHud, type GameCommands } from '../store';
import type { TouchInput } from '../touch/TouchControls';
import { useVoice } from '../voice';
import { dashOf, VOLLEYS } from './Arsenal';
import { Refusal, SkillKeys, useBlow, useLook } from './Skills';

/** Outside runs fervor, with a notch from where on the wheel turns; inside sword intent, in the colour of souls. */
export function Rings() {
  const fervor = useHud((s) => Math.round(clamp01(s.fervor) * 100) / 100);
  const intent = useHud((s) => Math.round(clamp01(s.intent) * 100) / 100);
  const ready = useHud((s) => s.wheelReady || s.volley === 'wheel');
  const calls = useHud((s) => s.calls);
  return <Gauge outer={fervor} notch={WHEEL.ready} inner={intent} ready={ready} calls={calls} />;
}

/** The time until the blades can fly again. */
export function VolleyRest() {
  const t = useT('tower');
  return <Cool seconds={useHud((s) => s.volleyRest)} says={(seconds) => t('fight.rests', { seconds })} writes={(left) => pointed(t, String(left))} />;
}

/** The time until he can cut another moon. As long as one hangs, his key shuts it. */
export function MoonRest() {
  const t = useT('tower');
  return <Cool seconds={useHud((s) => (s.moonHangs ? 0 : s.moonRest))} says={(seconds) => t('fight.rests', { seconds })} writes={(left) => pointed(t, String(left))} />;
}

/** The same for whoever cannot see the rings. */
function Gauges() {
  const t = useT('tower');
  const edge = useHud((s) => s.edge);
  const fervor = useHud((s) => clamp01(s.fervor));
  const intent = useHud((s) => s.intent);
  return (
    <div className="sr-only">
      <Meter label={t('fight.edge')} value={edge} text={edge === 1 ? t('fight.full') : percent(edge)} />
      {/* Otherwise it stands beside his health, for every calling. */}
      {!flags.heat && <Meter label={t('glossary.fervor')} value={fervor} text={percent(fervor)} />}
      <Meter label={t('glossary.intent')} value={intent} text={intent === 1 ? t('fight.full') : percent(intent)} />
    </div>
  );
}

/** Rises in the hexagon. */
const Fill = ({ share }: { share: number }) => <span className="hub-fill" style={{ transform: `translateY(${(1 - share) * 100}%)` }} />;

/** One swing, for assistive technology that can click but not hold. */
const SWING_MS = 400;

function Slash({ input }: { input: TouchInput }) {
  const t = useVoice();
  const blow = useBlow();
  const edge = useHud((s) => s.edge);
  const swing = () => {
    input.setSlash(true);
    setTimeout(() => input.setSlash(false), SWING_MS);
  };
  return (
    <Hex
      label={t('fight.slash')}
      data-full={edge === 1}
      {...hold(() => input.setSlash(true), () => input.setSlash(false), swing)}
      icon={
        <>
          <Fill share={edge} />
          <Icon name={blow} brushed />
        </>
      }
      hint={<ActionHint action="slash" />}
    />
  );
}

function Dash({ input }: { input: TouchInput }) {
  const t = useT('tower');
  const ready = useHud((s) => (s.ride > 0 ? s.ride : s.dash));
  const rides = useHud((s) => s.ride > 0);
  const cuts = useHud((s) => s.issen || s.held);
  return (
    <Hex
      label={t(useHud(dashOf))}
      data-lit={cuts}
      {...hold(() => input.setDash(true), () => input.setDash(false), () => input.press('dash'))}
      icon={
        <>
          {rides && <Fill share={ready} />}
          <Icon name={cuts ? 'slash' : 'dash'} brushed />
        </>
      }
      hint={<ActionHint action="dash" />}
      ready={rides || ready >= 1}
      rings={<Lords />}
    />
  );
}

function Moon({ input }: { input: TouchInput }) {
  const t = useT('tower');
  const hangs = useHud((s) => s.moonHangs);
  return (
    <Hex
      label={t(hangs ? 'keys.moonShut' : 'keys.moon')}
      data-lit={hangs}
      {...hold(() => input.press('thrust'))}
      icon={<Icon name="moon" brushed />}
      hint={<ActionHint action="q" />}
      ready={useHud((s) => s.moonHangs || s.moon >= 1)}
      cool={<MoonRest />}
    />
  );
}

function Volley({ input }: { input: TouchInput }) {
  const t = useT('tower');
  const phase = useHud((s) => s.volley);
  const ready = useHud((s) => s.volleyReady);
  return (
    <Hex
      label={t(VOLLEYS[phase])}
      data-volley={phase}
      {...hold(() => input.setVolley(true), () => input.setVolley(false), () => input.press('volley'))}
      icon={<Icon name="volley" brushed />}
      hint={<ActionHint action="e" />}
      ready={ready >= 1}
      cool={<VolleyRest />}
    />
  );
}

function Wheel({ input }: { input: TouchInput }) {
  const t = useT('tower');
  const ready = useHud((s) => s.wheelReady || s.volley === 'wheel');
  const turning = useHud((s) => s.volley === 'wheel');
  return (
    <Hex
      label={t('glossary.wheel')}
      data-lit={turning}
      {...hold(() => input.press('wheel'))}
      icon={<Icon name="wheel" />}
      hint={<ActionHint action="r" />}
      ready={ready}
      rings={<Rings />}
    />
  );
}

export function Keys({ input }: { input: TouchInput }) {
  const t = useT('tower');
  const look = useLook();
  // A key that he holds as the fight stops must not stay down.
  useEffect(
    () => () => {
      input.setSlash(false);
      input.setDash(false);
      input.setVolley(false);
    },
    [input],
  );
  return (
    <nav className="hub-keys" aria-label={t('fight.actions')}>
      <Slash input={input} />
      <Dash input={input} />
      {look ? (
        <SkillKeys input={input} />
      ) : (
        <>
          {flags.keys && <Moon input={input} />}
          <Volley input={input} />
          <Wheel input={input} />
          <Refusal touch={false} />
        </>
      )}
    </nav>
  );
}

/** Over the keys as soon as sword intent has closed its ring: the ten thousand swords can be called. */
export function Call({ game }: { game: GameCommands }) {
  const ready = useHud((s) => s.calls);
  return (
    <>
      <Gauges />
      <button type="button" className="tower-call" data-ready={ready} disabled={!ready} {...tap(() => game.callSwords())}>
        <ActionHint action="myriad" />
        <span lang="vi">{MYRIAD.name}</span>
      </button>
    </>
  );
}
