/** How to play, with keys or with thumbs. */
import { Key } from './Button';

interface Control {
  action: string;
  /** Alternatives; each is a set of keys. */
  keys: readonly (readonly string[])[];
  /** The gesture or the button to press; left out where the screen already shows it. */
  touch?: string;
  /** Listed only where there is room for everything. */
  extra?: boolean;
}

const CONTROLS: readonly Control[] = [
  { action: 'Move', keys: [['W', 'A', 'S', 'D'], ['Arrows']], touch: 'Drag on the left side' },
  { action: 'Dash through attacks and reeling foes', keys: [['Space'], ['Shift']], touch: 'Dash' },
  { action: 'Ride a blade: hold on to the dash', keys: [['Hold Space'], ['Hold Shift']], touch: 'Hold Dash' },
  { action: 'Throw and recall blades', keys: [['E'], ['Right mouse']], touch: 'Volley' },
  { action: 'Blade wheel, once fervor is high', keys: [['R'], ['L']], touch: 'Wheel' },
  { action: 'Ten thousand swords, at full intent', keys: [['X'], ['O']], touch: 'Tap their name' },
  { action: 'Change formation', keys: [['C'], ['I']], touch: 'Tap the blades' },
  { action: 'Change target', keys: [['Q']], extra: true },
  { action: 'Auto-slash', keys: [['F']], touch: 'Auto', extra: true },
  { action: 'Turn blows and fire aside', keys: [['J'], ['Left mouse']], touch: 'Slash as they land', extra: true },
  { action: 'Slash by hand', keys: [['J'], ['Left mouse']], touch: 'Turn Auto off, hold Slash', extra: true },
  { action: 'Change season', keys: [['1', '2', '3', '4']], extra: true },
  { action: 'Sound on or off', keys: [['M']], extra: true },
  { action: 'Performance', keys: [['F3'], ['`']], extra: true },
  { action: 'Pause', keys: [['Esc'], ['P']] },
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

interface ControlListProps {
  touch: boolean;
  /** Only what a first run needs, one way to do each. */
  compact?: boolean;
}

export function ControlList({ touch, compact = false }: ControlListProps) {
  const listed = CONTROLS.filter((control) => !(compact && control.extra) && !(touch && !control.touch));
  return (
    <dl className={compact ? 'controls controls--compact' : 'controls'} aria-label="Controls">
      {listed.map(({ action, keys, touch: gesture }) => (
        <div key={action} className="controls__row">
          <dt>{action}</dt>
          <dd>{touch ? gesture : <Keys sets={compact ? keys.slice(0, 1) : keys} />}</dd>
        </div>
      ))}
    </dl>
  );
}
