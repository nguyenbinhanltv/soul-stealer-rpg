/** How to play, with keys, with thumbs or with a gamepad. */
import type { PadBrand } from '../../engine/gamepad';
import { keysOf, nameOfKey, type Action, type KeyChoice } from '../../engine/keys';
import { useHud } from '../store';
import { Key } from './Button';
import { PadKey, type PadPart } from './PadKey';

export interface Control {
  action: string;
  /** What it is in a fight, where he can choose the key for it. */
  does?: readonly Action[];
  /** The button of the mouse that does the same. */
  mouse?: 'left' | 'right';
  /** Alternatives that are always the same; each is a set of keys. */
  keys?: readonly (readonly string[])[];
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
  { action: 'Move', does: ['up', 'left', 'down', 'right'], touch: 'Drag on the left side', pad: ['stick'] },
  { action: 'Dash through attacks and reeling foes', does: ['dash'], touch: 'Dash', pad: ['south'] },
  { action: 'Ride a blade: hold on to the dash', does: ['dash'], touch: 'Hold Dash', pad: ['south'], hold: true },
  { action: 'Throw and recall blades', does: ['volley'], mouse: 'right', touch: 'Volley', pad: ['r1', 'r2'] },
  { action: 'Mark a foe for every blade: hold on to the volley', does: ['volley'], mouse: 'right', touch: 'Hold Volley', pad: ['r1', 'r2'], hold: true, extra: true },
  { action: 'Blade wheel, once fervor is high', does: ['wheel'], touch: 'Wheel', pad: ['north'] },
  { action: 'Ten thousand swords, at full intent', does: ['myriad'], touch: 'Tap their name', pad: ['l2'] },
  { action: 'Change formation', does: ['formation'], touch: 'Tap the blades', pad: ['east'] },
  { action: 'Change target', does: ['cycleTarget'], pad: ['l1'], extra: true },
  { action: 'Auto-slash', does: ['toggleAuto'], touch: 'Auto', pad: ['r3'], extra: true },
  { action: 'Turn blows and fire aside', does: ['slash'], mouse: 'left', touch: 'Slash as they land', pad: ['west'], extra: true },
  { action: 'Slash by hand', does: ['slash'], mouse: 'left', touch: 'Turn Auto off, hold Slash', pad: ['west'], extra: true },
  { action: 'Change season', keys: [['1', '2', '3', '4']], extra: true },
  { action: 'Sound on or off', keys: [['M']], extra: true },
  { action: 'Performance', keys: [['F3'], ['`']], extra: true },
  { action: 'Paint this moment', keys: [['V']], extra: true },
  { action: 'Pause', keys: [['Esc'], ['P']], pad: ['start'] },
];

const ARROWS = 'ArrowUp,ArrowLeft,ArrowDown,ArrowRight';

/** The sets of keys for what he does in a fight: his own, and then the mouse or the second key. */
function setsOf({ keys, does, mouse, hold }: Control, choice: KeyChoice): readonly (readonly string[])[] {
  if (!does) return keys ?? [];
  const [own, second] = [0, 1].map((i) => does.map((action) => keysOf(choice, action)[i]));
  const name = (code: string) => (hold ? `Hold ${nameOfKey(code)}` : nameOfKey(code));
  if (mouse) return [own.map(name), [hold ? `Hold ${mouse} mouse` : mouse === 'left' ? 'Left mouse' : 'Right mouse']];
  if (second.join() === ARROWS) return [own.map(name), ['Arrows']];
  return second.every(Boolean) ? [own.map(name), second.map(name)] : [own.map(name)];
}

function Keys({ sets }: { sets: readonly (readonly string[])[] }) {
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
  controls?: readonly Control[];
  touch: boolean;
  /** Only what a first run needs, one way to do each. */
  compact?: boolean;
}

export function ControlList({ touch, controls = CONTROLS, compact = false }: ControlListProps) {
  const brand = useHud((s) => s.pad);
  const choice = useHud((s) => s.settings.keys);
  const listed = controls.filter((control) => !(compact && control.extra) && (brand ? control.pad : !touch || control.touch));
  return (
    <dl className={compact ? 'controls controls--compact' : 'controls'} aria-label="Controls">
      {listed.map((control) => {
        const { action, touch: gesture, pad = [], hold = false } = control;
        const sets = setsOf(control, choice);
        return (
          <div key={action} className="controls__row">
            <dt>{action}</dt>
            <dd>{brand ? <PadKeys brand={brand} parts={compact ? pad.slice(0, 1) : pad} hold={hold} /> : touch ? gesture : <Keys sets={compact ? sets.slice(0, 1) : sets} />}</dd>
          </div>
        );
      })}
    </dl>
  );
}
