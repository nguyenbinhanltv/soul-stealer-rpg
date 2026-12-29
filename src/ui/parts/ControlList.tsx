/** How to play, with keys, with thumbs or with a gamepad. */
import type { ReactNode } from 'react';
import type { PadBrand } from '../../engine/gamepad';
import { keysOf, nameOfKey, type Action, type KeyChoice } from '../../engine/keys';
import { flags } from '../../flags';
import type { Say } from '../../i18n';
import { useT } from '../../i18n/useT';
import { useHud } from '../store';
import { Key } from './Button';
import { Icon, type IconName } from './icons';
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
  /** What is on that button, where it has no word. */
  sign?: IconName;
  /** Alternatives on a gamepad; left out where it has none. */
  pad?: readonly PadPart[];
  /** It has to be held. */
  hold?: boolean;
  /** Listed only where there is room for everything. */
  extra?: boolean;
}

function towerControls(t: Say): readonly Control[] {
  // The button for it is a sign in the new layout, and a short word in the old one.
  const auto = t(flags.hub ? 'controls.auto' : 'controls.autoTouch');
  return [
    { action: t('controls.move'), does: ['up', 'left', 'down', 'right'], touch: t('controls.moveTouch'), pad: ['stick'] },
    { action: t('controls.dash'), does: ['dash'], touch: t('controls.dashTouch'), pad: ['south'] },
    { action: t('controls.ride'), does: ['dash'], touch: t('controls.rideTouch'), pad: ['south'], hold: true },
    { action: t('controls.volley'), does: ['volley'], mouse: 'right', touch: t('controls.volleyTouch'), pad: ['r1', 'r2'] },
    { action: t('controls.mark'), does: ['volley'], mouse: 'right', touch: t('controls.markTouch'), pad: ['r1', 'r2'], hold: true, extra: true },
    { action: t('controls.wheel'), does: ['wheel'], touch: t('controls.wheelTouch'), pad: ['north'] },
    { action: t('controls.myriad'), does: ['myriad'], touch: t('controls.myriadTouch'), pad: ['l2'] },
    { action: t('controls.formation'), does: ['formation'], touch: t('controls.formationTouch'), pad: ['east'] },
    { action: t('controls.target'), does: ['cycleTarget'], pad: ['l1'], extra: true },
    { action: t('controls.auto'), does: ['toggleAuto'], touch: auto, sign: flags.hub ? 'slash' : undefined, pad: ['r3'], extra: true },
    { action: t('controls.parry'), does: ['slash'], mouse: 'left', touch: t('controls.parryTouch'), pad: ['west'], extra: true },
    { action: t('controls.slash'), does: ['slash'], mouse: 'left', touch: t('controls.slashTouch', { auto }), pad: ['west'], extra: true },
    { action: t('controls.season'), keys: [['1', '2', '3', '4']], extra: true },
    { action: t('controls.sound'), keys: [['M']], extra: true },
    { action: t('controls.performance'), keys: [['F3'], ['`']], extra: true },
    { action: t('controls.paint'), keys: [['V']], extra: true },
    { action: t('controls.pause'), keys: [['Esc'], ['P']], pad: ['start'] },
  ];
}

const ARROWS = 'ArrowUp,ArrowLeft,ArrowDown,ArrowRight';

/** The sets of keys for what he does in a fight: his own, and then the mouse or the second key. */
function setsOf({ keys, does, mouse, hold }: Control, choice: KeyChoice, t: Say): readonly (readonly string[])[] {
  if (!does) return keys ?? [];
  const [own, second] = [0, 1].map((i) => does.map((action) => keysOf(choice, action)[i]));
  const name = (code: string) => (hold ? t('controls.holdKey', { key: nameOfKey(code) }) : nameOfKey(code));
  if (mouse) return [own.map(name), [t(`controls.${hold ? (mouse === 'left' ? 'holdLeft' : 'holdRight') : mouse}Mouse`)]];
  if (second.join() === ARROWS) return [own.map(name), [t('controls.arrows')]];
  return second.every(Boolean) ? [own.map(name), second.map(name)] : [own.map(name)];
}

function Keys({ sets, t }: { sets: readonly (readonly string[])[]; t: Say }) {
  return sets.map((keys, i) => (
    <span key={keys.join()} className="controls__keys">
      {i > 0 && <span className="controls__or">{t('controls.or')}</span>}
      {keys.map((key) => (
        <Key key={key}>{key}</Key>
      ))}
    </span>
  ));
}

function PadKeys({ brand, parts, hold, t }: { brand: PadBrand; parts: readonly PadPart[]; hold: boolean; t: Say }) {
  return parts.map((part, i) => (
    <span key={part} className="controls__keys">
      {i > 0 && <span className="controls__or">{t('controls.or')}</span>}
      {hold && <span className="controls__or">{t('controls.hold')}</span>}
      <PadKey brand={brand} part={part} />
    </span>
  ));
}

const Gesture = ({ sign, children }: { sign?: IconName; children: ReactNode }) => (
  <>
    {sign && <Icon name={sign} />}
    {children}
  </>
);

interface ControlListProps {
  controls?: readonly Control[];
  touch: boolean;
  /** Only what a first run needs, one way to do each. */
  compact?: boolean;
}

export function ControlList({ touch, controls, compact = false }: ControlListProps) {
  // The open world brings its own list, but has always shared the words between the keys.
  const t = useT('tower');
  const brand = useHud((s) => s.pad);
  const choice = useHud((s) => s.settings.keys);
  const listed = (controls ?? towerControls(t)).filter((control) => !(compact && control.extra) && (brand ? control.pad : !touch || control.touch));
  return (
    <dl className={compact ? 'controls controls--compact' : 'controls'} aria-label={t('controls.list')}>
      {listed.map((control) => {
        const { action, touch: gesture, sign, pad = [], hold = false } = control;
        const sets = setsOf(control, choice, t);
        return (
          <div key={action} className="controls__row">
            <dt>{action}</dt>
            <dd>{brand ? <PadKeys brand={brand} parts={compact ? pad.slice(0, 1) : pad} hold={hold} t={t} /> : touch ? <Gesture sign={sign}>{gesture}</Gesture> : <Keys sets={compact ? sets.slice(0, 1) : sets} t={t} />}</dd>
          </div>
        );
      })}
    </dl>
  );
}
