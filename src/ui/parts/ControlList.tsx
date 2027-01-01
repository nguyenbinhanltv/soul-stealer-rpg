/** How to play, with keys, with thumbs or with a gamepad. */
import type { ReactNode } from 'react';
import { buttonsOf, codesOf, type Asked, type Hand, type Keymap } from '../../engine/commands';
import type { PadBrand } from '../../engine/gamepad';
import { nameOfKey } from '../../engine/keys';
import { flags } from '../../flags';
import type { Say } from '../../i18n';
import { useT } from '../../i18n/useT';
import type { ModeId } from '../../modes';
import { looks } from '../crafts';
import { useHud } from '../store';
import { fighting, voiced } from '../voice';
import { skillIn } from '../../world/skills';
import { Key, useKeymap } from './Button';
import { Icon, type IconName } from './icons';
import { PadKey, type PadPart } from './PadKey';

export interface Control {
  action: string;
  /** What it is in a fight, where he can choose the key for it. */
  does?: readonly Asked[];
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

const pages = (t: Say): readonly Control[] => [
  { action: t('hub.arts'), does: ['book'], extra: true },
  { action: t('hub.map'), does: ['map'], extra: true },
  { action: t('controls.lastPage'), pad: ['select'], extra: true },
];
/** The skills of whoever has the same ones as in the open world, under the names that they have there. */
function skillControls(t: Say, { slots, calling, home }: Hand): readonly Control[] {
  const { slots: names, skills, waits } = looks[calling!];
  return slots.map((slot) => ({
    action: t(names[slot]!),
    does: [slot],
    mouse: slot === home ? 'right' : undefined,
    // Its button shows the short name of what stands in it first.
    touch: t('controls.skillTouch', { name: t((waits?.[slot] ?? skills[skillIn(calling!, slot, { still: true })!.id]!).short) }),
    pad: [],
  }));
}

function towerControls(said: Say, hand: Hand): readonly Control[] {
  const t = voiced(said, fighting(hand.calling));
  // The button for it is a sign in the new layout, and a short word in the old one.
  const auto = t(flags.hub ? 'controls.auto' : 'controls.autoTouch');
  const parry: Control = { action: t('controls.parry'), does: ['slash'], mouse: 'left', touch: t('controls.parryTouch'), pad: ['west'], extra: true };
  const rest: readonly Control[] = [
    ...(flags.keys && flags.hub ? pages(t) : []),
    { action: t('controls.season'), keys: [['1', '2', '3', '4']], extra: true },
    { action: t('controls.sound'), keys: [['M']], extra: true },
    { action: t('controls.performance'), keys: [['F3'], ['`']], extra: true },
    { action: t('controls.paint'), keys: [['V']], extra: true },
    { action: t('controls.pause'), keys: [['Esc'], ['P']], pad: ['start'] },
  ];
  const target: Control = { action: t('controls.target'), does: ['cycleTarget'], pad: ['l1'], extra: true };
  const byItself: Control = { action: t('controls.auto'), does: ['toggleAuto'], touch: auto, sign: flags.hub ? 'slash' : undefined, pad: ['r3'], extra: true };
  if (hand.calling) {
    return [
      { action: t('controls.move'), does: ['up', 'left', 'down', 'right'], touch: t('controls.moveTouch'), pad: ['stick'] },
      { action: t('controls.dash'), does: ['dash'], touch: t('controls.dashTouch'), pad: ['south'] },
      ...skillControls(t, hand),
      target,
      byItself,
      parry,
      ...rest,
    ];
  }
  return [
    { action: t('controls.move'), does: ['up', 'left', 'down', 'right'], touch: t('controls.moveTouch'), pad: ['stick'] },
    { action: t('controls.dash'), does: ['dash'], touch: t('controls.dashTouch'), pad: ['south'] },
    { action: t('controls.ride'), does: ['dash'], touch: t('controls.rideTouch'), pad: ['south'], hold: true },
    ...(flags.keys ? [{ action: t('controls.moon'), does: ['q'], touch: t('fight.moon'), pad: ['l1'] } as const] : []),
    { action: t('controls.volley'), does: ['e'], mouse: 'right', touch: t('controls.volleyTouch'), pad: ['r1', 'r2'] },
    { action: t('controls.mark'), does: ['e'], mouse: 'right', touch: t('controls.markTouch'), pad: ['r1', 'r2'], hold: true, extra: true },
    { action: t('controls.wheel'), does: ['r'], touch: t('controls.wheelTouch'), pad: ['north'] },
    { action: t('controls.myriad'), does: ['myriad'], touch: t('controls.myriadTouch'), pad: ['l2'] },
    { action: t('controls.formation'), does: ['formation'], touch: t('controls.formationTouch'), pad: ['east'] },
    target,
    byItself,
    parry,
    { action: t('controls.slash'), does: ['slash'], mouse: 'left', touch: t('controls.slashTouch', { auto }), pad: ['west'], extra: true },
    ...rest,
  ];
}

const ARROWS = 'ArrowUp,ArrowLeft,ArrowDown,ArrowRight';

/** The buttons for it on a gamepad. The stick is always the same. */
function partsOf({ does, pad }: Control, map: Keymap): readonly PadPart[] | undefined {
  if ((!flags.keys && !map.hand.calling) || !does || pad?.[0] === 'stick') return pad;
  const parts = does.flatMap((each) => buttonsOf(map, each));
  return parts.length ? parts : undefined;
}

/** The sets of keys for what he does in a fight: his own, and then the mouse or the second key. */
function setsOf({ keys, does, mouse, hold }: Control, map: Keymap, t: Say): readonly (readonly string[])[] {
  if (!does) return keys ?? [];
  const [own, second] = [0, 1].map((i) => does.map((each) => codesOf(map, each)[i]));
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

function PadKeys({ brand, parts, hold, mode, t }: { brand: PadBrand; parts: readonly PadPart[]; hold: boolean; mode: ModeId; t: Say }) {
  return parts.map((part, i) => (
    <span key={part} className="controls__keys">
      {i > 0 && <span className="controls__or">{t('controls.or')}</span>}
      {hold && <span className="controls__or">{t('controls.hold')}</span>}
      <PadKey brand={brand} part={part} mode={mode} />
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
  /** Whose language it speaks. A mode besides the tower brings a list of its own. */
  mode?: ModeId;
  controls?: readonly Control[];
  touch: boolean;
  /** Only what a first run needs, one way to do each. */
  compact?: boolean;
  /** Where it is about, if not where he fights now. */
  hand?: Hand;
}

export function ControlList({ mode = 'tower', touch, controls, compact = false, hand }: ControlListProps) {
  const t = useT(mode);
  const brand = useHud((s) => s.pad);
  const map = useKeymap(hand);
  const listed = (controls ?? towerControls(t, map.hand)).filter((control) => !(compact && control.extra) && (brand ? partsOf(control, map) : touch ? control.touch : control.does ?? control.keys));
  return (
    <dl className={compact ? 'controls controls--compact' : 'controls'} aria-label={t('controls.list')}>
      {listed.map((control) => {
        const { action, touch: gesture, sign, hold = false } = control;
        const pad = partsOf(control, map) ?? [];
        const sets = setsOf(control, map, t);
        return (
          <div key={action} className="controls__row">
            <dt>{action}</dt>
            <dd>{brand ? <PadKeys brand={brand} parts={compact ? pad.slice(0, 1) : pad} hold={hold} mode={mode} t={t} /> : touch ? <Gesture sign={sign}>{gesture}</Gesture> : <Keys sets={compact ? sets.slice(0, 1) : sets} t={t} />}</dd>
          </div>
        );
      })}
    </dl>
  );
}
