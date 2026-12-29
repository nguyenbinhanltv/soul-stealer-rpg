/** Thumb controls: a joystick wherever the left thumb lands, and buttons under the right one. */
import { useEffect, useState, type PointerEvent, type ReactNode } from 'react';
import type { InputController } from '../../engine/input';
import { flags } from '../../flags';
import { ISSEN, WHEEL } from '../../game/config';
import type { Slot } from '../../slots';
import { VOLLEY_LABEL } from '../hud/Arsenal';
import { Icon, type IconName } from '../parts/icons';
import { Lords } from '../parts/Lords';
import { RotateTip } from './RotateTip';
import { useMediaQuery } from '../hooks';
import { useHud } from '../store';
import { follow, tilt, type Grip } from './stick';

export type TouchInput = Pick<InputController, 'setStick' | 'press' | 'setSlash' | 'setDash' | 'setVolley'>;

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
  onPress(): void;
  onRelease?(): void;
  /** Stands in for press and release when there is no finger to follow. */
  onTap?(): void;
  /** Sits on the rim of the disc. */
  crest?: ReactNode;
  /** Where it stands among the four skills, with the switch `keys`. */
  slot?: Slot;
}

/** Acts when the finger lands: waiting for a click would cost a dash its timing. */
export function TouchButton({ icon, glyph, children, className, ready = 1, onPress, onRelease, onTap = onPress, crest, slot }: TouchButtonProps) {
  return (
    <button
      type="button"
      className={`thumb ${className}`}
      data-ready={ready >= 1}
      data-slot={flags.keys ? slot : undefined}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        onPress();
      }}
      onLostPointerCapture={onRelease}
      onClick={(event) => event.detail === 0 && onTap()}
    >
      <span className="thumb__disc">
        <span className="thumb__fill" style={{ transform: `translateY(${(1 - ready) * 100}%)` }} />
      </span>
      {glyph ?? <Icon name={icon} />}
      <span className="thumb__label">{children}</span>
      {crest}
    </button>
  );
}

/** Held on to, it takes him on to a blade; then it shows how long that will carry him. */
function DashButton({ input }: { input: TouchInput }) {
  useEffect(() => () => input.setDash(false), [input]);
  const rides = useHud((s) => s.ride > 0);
  const ready = useHud((s) => (s.ride > 0 ? Math.min(0.99, s.ride) : s.dash));
  const held = useHud((s) => s.held);
  const cuts = useHud((s) => s.issen || s.held);
  return (
    <TouchButton icon={cuts && !held ? 'slash' : 'dash'} className={cuts ? 'thumb--dash thumb--cuts' : 'thumb--dash'} ready={ready} onPress={() => input.setDash(true)} onRelease={() => input.setDash(false)} onTap={() => input.press('dash')} crest={<Lords />}>
      {held ? 'Tear free' : cuts ? ISSEN.meaning : rides ? 'Riding' : 'Dash'}
    </TouchButton>
  );
}

/** Held on to, it marks a foe for every blade. */
function VolleyButton({ input }: { input: TouchInput }) {
  useEffect(() => () => input.setVolley(false), [input]);
  const phase = useHud((s) => s.volley);
  const ready = useHud((s) => s.volleyReady);
  return (
    <TouchButton slot="e" icon="volley" className={`thumb--volley thumb--${phase}`} ready={ready} onPress={() => input.setVolley(true)} onRelease={() => input.setVolley(false)} onTap={() => input.press('volley')}>
      {VOLLEY_LABEL[phase]}
    </TouchButton>
  );
}

/** Fills with fervor, up to where the wheel can be formed; while it turns, it shows the fervor left. */
function WheelButton({ input }: { input: TouchInput }) {
  const turning = useHud((s) => s.volley === 'wheel');
  const fill = useHud((s) => (s.volley === 'wheel' ? s.fervor : s.wheelReady ? 1 : Math.min(0.99, s.fervor / WHEEL.ready)));
  return (
    <TouchButton slot="r" icon="wheel" className={turning ? 'thumb--formation thumb--turning' : 'thumb--formation'} ready={fill} onPress={() => input.press('wheel')}>
      Wheel
    </TouchButton>
  );
}

/** Also there while he slashes by himself: fire only flies back if he is told when. */
function SlashButton({ input }: { input: TouchInput }) {
  useEffect(() => () => input.setSlash(false), [input]);
  const tap = () => {
    input.setSlash(true);
    setTimeout(() => input.setSlash(false), TAP_SLASH_MS);
  };
  return (
    <TouchButton icon="slash" className="thumb--slash" onPress={() => input.setSlash(true)} onRelease={() => input.setSlash(false)} onTap={tap}>
      Slash
    </TouchButton>
  );
}

export function TouchControls({ input }: { input: TouchInput }) {
  const portrait = useMediaQuery('(orientation: portrait)');
  return (
    <div className="touch" key={String(portrait)}>
      <RotateTip />
      <Stick input={input} />
      <div className="touch__buttons" data-slots={flags.keys || undefined} role="group" aria-label="Actions">
        <WheelButton input={input} />
        <SlashButton input={input} />
        <VolleyButton input={input} />
        <DashButton input={input} />
      </div>
    </div>
  );
}
