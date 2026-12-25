/** How to play, with keys, with thumbs or with a gamepad. */
import type { PadBrand } from '../../engine/gamepad';
import { useHud } from '../store';
import { Key } from './Button';
import { PadKey, type PadPart } from './PadKey';

interface Control {
  action: string;
  /** Alternatives; each is a set of keys. */
  keys: readonly (readonly string[])[];
  /** The gesture or the button to press; left out where the screen already shows it. */
  touch?: string;
  /** Alternatives on a gamepad; left out where it has none. */
  pad?: readonly PadPart[];
  /** It has to be held. */
  hold?: boolean;
  /** Listed only where there is room for everything. */
  extra?: boolean;
}

const CONTROLS: readonly Control[] = [
  { action: 'Move', keys: [['W', 'A', 'S', 'D'], ['Arrows']], touch: 'Drag on the left side', pad: ['stick'] },
  { action: 'Dash through attacks and reeling foes', keys: [['Space'], ['Shift']], touch: 'Dash', pad: ['south'] },
  { action: 'Ride a blade: hold on to the dash', keys: [['Hold Space'], ['Hold Shift']], touch: 'Hold Dash', pad: ['south'], hold: true },
  { action: 'Throw and recall blades', keys: [['E'], ['Right mouse']], touch: 'Volley', pad: ['r1', 'r2'] },
  { action: 'Mark a foe for every blade: hold on to the volley', keys: [['Hold E'], ['Hold right mouse']], touch: 'Hold Volley', pad: ['r1', 'r2'], hold: true, extra: true },
  { action: 'Blade wheel, once fervor is high', keys: [['R'], ['L']], touch: 'Wheel', pad: ['north'] },
  { action: 'Ten thousand swords, at full intent', keys: [['X'], ['O']], touch: 'Tap their name', pad: ['l2'] },
  { action: 'Change formation', keys: [['C'], ['I']], touch: 'Tap the blades', pad: ['east'] },
  { action: 'Change target', keys: [['Q']], pad: ['l1'], extra: true },
  { action: 'Auto-slash', keys: [['F']], touch: 'Auto', pad: ['r3'], extra: true },
  { action: 'Turn blows and fire aside', keys: [['J'], ['Left mouse']], touch: 'Slash as they land', pad: ['west'], extra: true },
  { action: 'Slash by hand', keys: [['J'], ['Left mouse']], touch: 'Turn Auto off, hold Slash', pad: ['west'], extra: true },
  { action: 'Change season', keys: [['1', '2', '3', '4']], extra: true },
  { action: 'Sound on or off', keys: [['M']], extra: true },
  { action: 'Performance', keys: [['F3'], ['`']], extra: true },
  { action: 'Paint this moment', keys: [['V']], extra: true },
  { action: 'Pause', keys: [['Esc'], ['P']], pad: ['start'] },
];

function Keys({ sets }: { sets: Control['keys'] }) {
  return sets.map((keys, i) => (
    <span key={keys.join()} className="controls__keys">
      {i > 0 && <span className="controls__or">or</span>}
      {keys.map((key) => (
        <Key key={key}>{key}</Key>
      ))}
    </span>
  ));
}

function PadKeys({ brand, parts, hold }: { brand: PadBrand; parts: readonly PadPart[]; hold: boolean }) {
  return parts.map((part, i) => (
    <span key={part} className="controls__keys">
      {i > 0 && <span className="controls__or">or</span>}
      {hold && <span className="controls__or">hold</span>}
      <PadKey brand={brand} part={part} />
    </span>
  ));
}

interface ControlListProps {
  touch: boolean;
  /** Only what a first run needs, one way to do each. */
  compact?: boolean;
}

export function ControlList({ touch, compact = false }: ControlListProps) {
  const brand = useHud((s) => s.pad);
  const listed = CONTROLS.filter((control) => !(compact && control.extra) && (brand ? control.pad : !touch || control.touch));
  return (
    <dl className={compact ? 'controls controls--compact' : 'controls'} aria-label="Controls">
      {listed.map(({ action, keys, touch: gesture, pad = [], hold = false }) => (
        <div key={action} className="controls__row">
          <dt>{action}</dt>
          <dd>{brand ? <PadKeys brand={brand} parts={compact ? pad.slice(0, 1) : pad} hold={hold} /> : touch ? gesture : <Keys sets={compact ? keys.slice(0, 1) : keys} />}</dd>
        </div>
      ))}
    </dl>
  );
}
