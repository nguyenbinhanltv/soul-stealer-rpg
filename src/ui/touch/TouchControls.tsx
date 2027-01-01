/** Thumb controls: a joystick wherever the left thumb lands, and buttons under the right one. */
import { useEffect, useState, type PointerEvent, type ReactNode } from 'react';
import type { InputController } from '../../engine/input';
import { flags } from '../../flags';
import { WHEEL } from '../../game/config';
import { useT } from '../../i18n/useT';
import type { Slot } from '../../slots';
import { VOLLEYS } from '../hud/Arsenal';
import { Rings, MoonRest, VolleyRest } from '../hud/Keys';
import { Refusal, SkillThumbs, useBlow, useLook } from '../hud/Skills';
import { Icon, type IconName } from '../parts/icons';
import { Lords } from '../parts/Lords';
import { hold } from '../parts/tap';
import { RotateTip } from './RotateTip';
import { useMediaQuery } from '../hooks';
import { useHud } from '../store';
import { useVoice } from '../voice';
import { follow, tilt, type Grip } from './stick';

export type TouchInput = Pick<InputController, 'setStick' | 'press' | 'setSlash' | 'setDash' | 'setVolley' | 'setSkill'>;

/** One swing, for assistive technology that can click but not hold. */
const TAP_SLASH_MS = 400;

const at = (x: number, y: number) => ({ transform: `translate(${x}px, ${y}px)` });

export function Stick({ input }: { input: TouchInput }) {
  const [held, setHeld] = useState<(Grip & { pointer: number }) | null>(null);
  useEffect(() => () => input.setStick(0, 0), [input]);

  const grab = (event: PointerEvent<HTMLDivElement>) => {
    if (held) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setHeld({ pointer: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dy: 0 });
  };
  const drag = (event: PointerEvent) => {
    if (event.pointerId !== held?.pointer) return;
    const grip = follow(held, event.clientX, event.clientY);
    const { x, z } = tilt(grip);
    setHeld({ ...grip, pointer: held.pointer });
    input.setStick(x, z);
  };
  const release = (event: PointerEvent) => {
    if (event.pointerId !== held?.pointer) return;
    setHeld(null);
    input.setStick(0, 0);
  };

  return (
    <div className="stick" data-held={held !== null} onPointerDown={grab} onPointerMove={drag} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
      <div className="stick__base" style={held ? at(held.x, held.y) : undefined}>
        <div className="stick__knob" style={held ? at(held.dx, held.dy) : undefined} />
      </div>
    </div>
  );
}

interface TouchButtonProps {
  icon: IconName;
  glyph?: ReactNode;
  children: ReactNode;
  className: string;
  /** 0..1; the disc fills as it recovers. */
  ready?: number;
  /** No clock runs for it: something else is missing. */
  lacks?: boolean;
  /** Something else that rises in it, 0 to 1. */
  fill?: number;
  onPress(): void;
  onRelease?(): void;
  /** Stands in for press and release when there is no finger to follow. */
  onTap?(): void;
  /** Sits on the rim of the disc. */
  crest?: ReactNode;
  /** Where it stands among the four skills. Without the switch `keys` most hands have no places for them yet. */
  slot?: Slot;
  placed?: boolean;
}

export function TouchButton({ icon, glyph, children, className, ready = 1, lacks = false, fill = ready, onPress, onRelease, onTap = onPress, crest, slot, placed = flags.keys }: TouchButtonProps) {
  return (
    <button
      type="button"
      className={`thumb ${className}`}
      data-ready={ready >= 1}
      data-lacks={lacks || undefined}
      data-slot={placed ? slot : undefined}
      {...hold(onPress, onRelease, onTap)}
    >
      <span className="thumb__disc">
        <span className="thumb__fill" style={{ transform: `translateY(${(1 - fill) * 100}%)` }} />
      </span>
      {glyph || <Icon name={icon} />}
      <span className="thumb__label">{children}</span>
      {crest}
    </button>
  );
}

/** One of the four skills. It lasts for as long as the finger stays, if it is one that he holds. */
export function SkillButton({ input, slot, ...look }: Omit<TouchButtonProps, 'onPress' | 'onRelease' | 'onTap'> & { input: Pick<InputController, 'press' | 'setSkill'>; slot: Slot }) {
  // The button may go away under the finger, and then nobody tells of its release.
  useEffect(() => () => input.setSkill(slot, false), [input, slot]);
  return <TouchButton slot={slot} {...look} onPress={() => input.setSkill(slot, true)} onRelease={() => input.setSkill(slot, false)} onTap={() => input.press(slot)} />;
}

/** The new layout draws them with the brush, as the open world does. */
const glyph = (name: IconName) => flags.hub && <Icon name={name} brushed />;

/** Held on to, it takes him on to a blade; then it shows how long that will carry him. */
function DashButton({ input }: { input: TouchInput }) {
  const t = useT('tower');
  useEffect(() => () => input.setDash(false), [input]);
  const rides = useHud((s) => s.ride > 0);
  const ready = useHud((s) => (s.ride > 0 ? Math.min(0.99, s.ride) : s.dash));
  const held = useHud((s) => s.held);
  const cuts = useHud((s) => s.issen || s.held);
  return (
    <TouchButton icon={cuts && !held ? 'slash' : 'dash'} glyph={glyph(cuts && !held ? 'slash' : 'dash')} className={cuts ? 'thumb--dash thumb--cuts' : 'thumb--dash'} ready={ready} onPress={() => input.setDash(true)} onRelease={() => input.setDash(false)} onTap={() => input.press('dash')} crest={<Lords />}>
      {t(held ? 'fight.tear' : cuts ? 'fight.issen' : rides ? 'fight.riding' : 'fight.dash')}
    </TouchButton>
  );
}

/** Only the layout with a place for four skills has room for it. */
function MoonButton({ input }: { input: TouchInput }) {
  const t = useT('tower');
  const hangs = useHud((s) => s.moonHangs);
  return (
    <TouchButton slot="q" icon="moon" glyph={glyph('moon')} crest={flags.hub && <MoonRest />} className={hangs ? 'thumb--moon thumb--lit' : 'thumb--moon'} ready={useHud((s) => (s.moonHangs ? 1 : s.moon))} onPress={() => input.press('thrust')}>
      {t(hangs ? 'fight.moonShut' : 'fight.moon')}
    </TouchButton>
  );
}

/** Held on to, it marks a foe for every blade. */
function VolleyButton({ input }: { input: TouchInput }) {
  const t = useT('tower');
  useEffect(() => () => input.setVolley(false), [input]);
  const phase = useHud((s) => s.volley);
  const ready = useHud((s) => s.volleyReady);
  return (
    <TouchButton slot="e" icon="volley" glyph={glyph('volley')} crest={flags.hub && <VolleyRest />} className={`thumb--volley thumb--${phase}`} ready={ready} onPress={() => input.setVolley(true)} onRelease={() => input.setVolley(false)} onTap={() => input.press('volley')}>
      {t(VOLLEYS[phase])}
    </TouchButton>
  );
}

/** Fills with fervor, up to where the wheel can be formed; while it turns, it shows the fervor left. */
function WheelButton({ input }: { input: TouchInput }) {
  const t = useT('tower');
  const turning = useHud((s) => s.volley === 'wheel');
  const fill = useHud((s) => (s.volley === 'wheel' ? s.fervor : s.wheelReady ? 1 : Math.min(0.99, s.fervor / WHEEL.ready)));
  return (
    <TouchButton slot="r" icon="wheel" crest={flags.hub && <Rings />} className={turning ? 'thumb--formation thumb--turning' : 'thumb--formation'} ready={fill} fill={flags.hub ? 0 : fill} onPress={() => input.press('wheel')}>
      {t('fight.wheel')}
    </TouchButton>
  );
}

/** Also there while he slashes by himself: fire only flies back if he is told when. */
function SlashButton({ input }: { input: TouchInput }) {
  const t = useVoice();
  useEffect(() => () => input.setSlash(false), [input]);
  const blow = useBlow();
  const edge = useHud((s) => s.edge);
  const tap = () => {
    input.setSlash(true);
    setTimeout(() => input.setSlash(false), TAP_SLASH_MS);
  };
  return (
    <TouchButton icon={blow} glyph={glyph(blow)} className="thumb--slash" fill={flags.hub ? edge : 1} onPress={() => input.setSlash(true)} onRelease={() => input.setSlash(false)} onTap={tap}>
      {t('fight.slash')}
    </TouchButton>
  );
}

export function TouchControls({ input }: { input: TouchInput }) {
  const t = useT('tower');
  const portrait = useMediaQuery('(orientation: portrait)');
  const look = useLook();
  return (
    <div className="touch" key={String(portrait)}>
      <RotateTip />
      <Stick input={input} />
      <div className="touch__buttons" data-slots={flags.keys || !!look || undefined} data-named={flags.hub || undefined} role="group" aria-label={t('fight.actions')}>
        {!look && <WheelButton input={input} />}
        <SlashButton input={input} />
        {!look && <VolleyButton input={input} />}
        {!look && flags.keys && <MoonButton input={input} />}
        {look ? <SkillThumbs input={input} brushed={flags.hub} /> : flags.hub && <Refusal touch />}
        <DashButton input={input} />
      </div>
    </div>
  );
}
