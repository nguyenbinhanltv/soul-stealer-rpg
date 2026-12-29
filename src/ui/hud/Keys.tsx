/** Lower right: what he can do, a hexagon for each. Fervor and sword intent run round the one that they are for. */
import { useEffect } from 'react';
import { MYRIAD, WHEEL } from '../../game/config';
import { useT } from '../../i18n/useT';
import { clamp01, percent, pointed } from '../format';
import { ActionHint } from '../parts/Button';
import { Cool, Hex } from '../parts/Hex';
import { Icon } from '../parts/icons';
import { Lords } from '../parts/Lords';
import { Meter } from '../parts/Meter';
import { hold, tap } from '../parts/tap';
import { useHud, type GameCommands } from '../store';
import type { TouchInput } from '../touch/TouchControls';
import { dashOf, VOLLEYS } from './Arsenal';

const OUTER = '0,-33 28.6,-16.5 28.6,16.5 0,33 -28.6,16.5 -28.6,-16.5';
const INNER = '0,-29.4 25.5,-14.7 25.5,14.7 0,29.4 -25.5,14.7 -25.5,-14.7';

/** Outside runs fervor, with a notch from where on the wheel turns; inside sword intent, in the colour of souls. */
export function Rings() {
  const fervor = useHud((s) => Math.round(clamp01(s.fervor) * 100) / 100);
  const intent = useHud((s) => Math.round(clamp01(s.intent) * 100) / 100);
  const ready = useHud((s) => s.wheelReady || s.volley === 'wheel');
  const calls = useHud((s) => s.calls);
  return (
    <svg className="tower-rings" viewBox="-31 -35.5 62 71" preserveAspectRatio="none" aria-hidden="true" data-ready={ready} data-calls={calls}>
      <polygon className="tower-rings__bed" points={OUTER} />
      <polygon className="tower-rings__fervor" points={OUTER} pathLength={1} strokeDasharray={fervor + ' 1'} />
      <polygon className="tower-rings__notch" points={OUTER} pathLength={1} strokeDasharray={'0 ' + (WHEEL.ready - 0.005) + ' 0.01 1'} />
      <polygon className="tower-rings__intent" points={INNER} pathLength={1} strokeDasharray={intent + ' 1'} />
    </svg>
  );
}

/** The time until the blades can fly again. */
export function VolleyRest() {
  const t = useT('tower');
  return <Cool seconds={useHud((s) => s.volleyRest)} says={(seconds) => t('fight.rests', { seconds })} writes={(left) => pointed(t, String(left))} />;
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
      <Meter label={t('glossary.fervor')} value={fervor} text={percent(fervor)} />
      <Meter label={t('glossary.intent')} value={intent} text={intent === 1 ? t('fight.full') : percent(intent)} />
    </div>
  );
}

/** Rises in the hexagon. */
const Fill = ({ share }: { share: number }) => <span className="hub-fill" style={{ transform: `translateY(${(1 - share) * 100}%)` }} />;

/** One swing, for assistive technology that can click but not hold. */
const SWING_MS = 400;

function Slash({ input }: { input: TouchInput }) {
  const t = useT('tower');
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
          <Icon name="slash" brushed />
        </>
      }
      hint={<ActionHint action="slash" pad="west" />}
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
      hint={<ActionHint action="dash" pad="south" />}
      ready={rides || ready >= 1}
      rings={<Lords />}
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
      hint={<ActionHint action="volley" pad="r1" />}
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
      className="tower-wheel"
      data-lit={turning}
      {...hold(() => input.press('wheel'))}
      icon={<Icon name="wheel" />}
      hint={<ActionHint action="wheel" pad="north" />}
      ready={ready}
      rings={<Rings />}
    />
  );
}

export function Keys({ input }: { input: TouchInput }) {
  const t = useT('tower');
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
      <Volley input={input} />
      <Wheel input={input} />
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
        <ActionHint action="myriad" pad="l2" />
        <span lang="vi">{MYRIAD.name}</span>
      </button>
    </>
  );
}
