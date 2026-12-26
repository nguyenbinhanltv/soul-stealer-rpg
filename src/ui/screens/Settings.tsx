/** All that the player can set, over the title or the pause. Every change is seen and kept at once. */
import { useRef, type ReactNode } from 'react';
import { ALLOWED, type Field } from '../../engine/settings';
import { Journal } from '../parts/Journal';
import { Profile } from '../parts/Profile';
import { KeyList } from '../parts/KeyList';
import { useFocusWhen } from '../hooks';
import { Button } from '../parts/Button';
import { Choice } from '../parts/Choice';
import { useHud, type GameCommands } from '../store';
import { Menu, type MenuScreenProps } from './Menu';

const NAMES: Record<string, string> = { 30:'30',45:'45',60:'60', flat: 'Original', phone: 'Phone', headphones: 'Headphones', true: 'On', false: 'Off', off: 'Off', soft: 'Soft', full: 'Full', low: 'Low', medium: 'Medium', high: 'High', vermilion: 'Red', yellow: 'Yellow', 0: 'Off', 25: '25', 50: '50', 75: '75', 100: 'Full' };

interface Line {
  field: Field;
  label: string;
  hint?: string;
}

const PARTS: readonly { title: string; lines: readonly Line[] }[] = [
  {
    title: 'Fight',
    lines: [
      { field: 'autoSlash', label: 'Auto-slash', hint: 'He strikes by himself whoever is close enough' },
      { field: 'stops', label: 'Heavy hits stop time', hint: 'For a blink, and longer for the last of a wave' },
      { field: 'impact', label: 'Impact freeze', hint: 'While heavy hits stop time' },
      { field: 'slowdown', label: 'Slow finish', hint: 'Slow the last blow independently of impact freeze' },
      { field: 'radar', label: 'Threat radar', hint: 'Show up to three off-screen strikes in order of release.' },
      { field: 'precise', label: 'Precision inputs', hint: 'Queue taps for 200 ms and capture dash direction at press time' },
      { field: 'focusTarget', label: 'Frame the target', hint: 'Follow threats and keep the target clear of HUD panels' },
      { field: 'patterns', label: 'Patterned warnings', hint: 'Rings for parry threats, dots for areas, stripes to evade' },
      { field: 'rumble', label: 'Vibration', hint: 'Heavy blows are felt in the gamepad or the phone' },
      { field: 'warning', label: 'Colour of warnings', hint: 'Yellow is easier to see for whoever cannot tell red from green' },
    ],
  },
  {
    title: 'Picture',
    lines: [
      { field: 'quality', label: 'Quality' },
      { field: 'temporal', label: 'Reuse water reflection', hint: 'Medium only. Reproject reflections for one frame during slow camera motion.' },
      { field: 'distantLod', label: 'Distant geometry', hint: 'Simplify distant trees and outer stone detail on Medium and Low.' },
      { field: 'inkFlow', label: 'Ink currents', hint: 'Let slashes, dashes and fallen bosses stain the water.' },
      { field: 'weather', label: 'Boss weather', hint: 'Paint the edge of the sky as each boss changes phase.' },
      { field: 'iceLut', label: 'Ice detail lookup', hint: 'Try cached crack patterns on Medium or Low. The pattern may shift slightly.' },
      { field: 'staticShadows', label: 'Cache static shadows', hint: 'Reuse stage depth under a stationary light on Medium or Low. Uses extra video memory.' },
      { field: 'targetFps', label: 'Target FPS', hint: 'Adaptive quality aims for this rate. It does not cap frames.' },
      { field: 'adaptive', label: 'Adaptive quality', hint: 'Adjust sharpness and reflections when frames run long' },
      { field: 'masterySilks', label: 'Mastery silks', hint: 'Jade, ivory and amber ribbons for earned blade seals' },
      { field: 'finisher', label: 'Ink finish', hint: 'Brush stroke on the final cut. Respects reduced motion.' },
      { field: 'accents', label: 'Ink accents', hint: 'Extra sword trail and crests on elite foes' },
      { field: 'shake', label: 'Camera shake' },
      { field: 'looks', label: 'Camera leaves him', hint: 'For the entrance of a lord, a last stroke, a new season' },
      { field: 'flashes', label: 'Flashes' },
    ],
  },
  {
    title: 'Sound',
    lines: [
      { field: 'sound', label: 'All of it' },
      { field: 'output', label: 'Listening on' },
      { field: 'music', label: 'Music, wind and rain' },
      { field: 'effects', label: 'Blades, foes and signals' },
    ],
  },
];

function Setting({ field, label, hint, game }: Line & { game: GameCommands }) {
  const value = useHud((s) => s.settings[field]);
  const allowed: readonly (string | number | boolean)[] = ALLOWED[field];
  const options = allowed.map((each) => ({
    value: String(each),
    name: NAMES[String(each)],
    content: (
      <>
        {field === 'warning' && <span className="settings__sample" data-color={each} aria-hidden="true" />}
        {NAMES[String(each)]}
      </>
    ) as ReactNode,
  }));
  return (
    <div className="settings__line">
      <p className="settings__label">
        {label}
        {hint && <span className="settings__hint">{hint}</span>}
      </p>
      <Choice label={label} className="choice--words" options={options} value={String(value)} onChange={(to) => game.set({ [field]: allowed.find((each) => String(each) === to) })} />
    </div>
  );
}

export function Settings({ game, open, touch }: MenuScreenProps<GameCommands>) {
  const title = useHud(s => s.screen === 'title');
  const back = useRef<HTMLButtonElement>(null);
  useFocusWhen(open, back);
  return (
    <Menu className="settings" labelledBy="settings-title" open={open} modal>
      <div className="settings__sheet">
        <h2 id="settings-title" className="menu__title display">
          Settings
        </h2>
        <div className="settings__list" tabIndex={0} role="region" aria-labelledby="settings-title">
          {PARTS.map(({ title, lines }) => (
            <section key={title} className="settings__part">
              <h3 className="menu__label">{title}</h3>
              {lines.map((line) => (
                <Setting key={line.field} {...line} game={game} />
              ))}
            </section>
          ))}
          {title && <Journal game={game} />}
          {title && <Profile />}
          {!touch && <KeyList game={game} />}
        </div>
        <div className="settings__foot">
          <Button ref={back} primary hint={touch ? undefined : 'Esc'} onClick={() => game.closeSettings()}>
            Back
          </Button>
          <Button onClick={() => game.resetSettings()}>Reset all</Button>
        </div>
      </div>
    </Menu>
  );
}
