/** All that the player can set, over the title or the pause. Every change is seen and kept at once. */
import { useRef, type ReactNode } from 'react';
import { ALLOWED, type Field, type Settings as Values } from '../../engine/settings';
import { flags } from '../../flags';
import type words from '../../i18n/en/settings';
import { useT } from '../../i18n/useT';
import { Journal } from '../parts/Journal';
import { Profile } from '../parts/Profile';
import { KeyList } from '../parts/KeyList';
import { useFocusWhen } from '../hooks';
import { Button } from '../parts/Button';
import { Choice } from '../parts/Choice';
import { useHud, type GameCommands } from '../store';
import { Menu, type MenuScreenProps } from './Menu';

type Word = keyof typeof words;
/** A field, which is also the name of its label in the dictionary, and the hint beneath it. */
type Line = readonly [field: Field & Word, hint?: Word & `${string}Hint`];

const PARTS: readonly { title: Word; lines: readonly Line[] }[] = [
  {
    title: 'fight',
    lines: [
      ['autoSlash', 'autoSlashHint'],
      ['stops', 'stopsHint'],
      ['impact', 'impactHint'],
      ['slowdown', 'slowdownHint'],
      ['radar', 'radarHint'],
      ['precise', 'preciseHint'],
      ['focusTarget', 'focusTargetHint'],
      ['patterns', 'patternsHint'],
      ['rumble', 'rumbleHint'],
      ['warning', 'warningHint'],
    ],
  },
  {
    title: 'picture',
    lines: [
      ['quality'],
      ['temporal', 'temporalHint'],
      ['distantLod', 'distantLodHint'],
      ['inkFlow', 'inkFlowHint'],
      ['weather', 'weatherHint'],
      ['iceLut', 'iceLutHint'],
      ['staticShadows', 'staticShadowsHint'],
      ['targetFps', 'targetFpsHint'],
      ['adaptive', 'adaptiveHint'],
      ['masterySilks', 'masterySilksHint'],
      ['finisher', 'finisherHint'],
      ['accents', 'accentsHint'],
      ['shake'],
      ['looks', 'looksHint'],
      ['flashes'],
    ],
  },
  {
    title: 'audio',
    lines: [['sound'], ['output'], ['music'], ['effects']],
  },
];

function Setting({ field, label, hint, game }: { field: Field; label: string; hint?: string; game: GameCommands }) {
  const t = useT('tower');
  const value = useHud((s) => s.settings[field]);
  const allowed: readonly Values[Field][] = ALLOWED[field];
  const options = allowed.map((each) => ({
    value: String(each),
    name: t(`choices.${each}`),
    content: (
      <>
        {field === 'warning' && <span className="settings__sample" data-color={each} aria-hidden="true" />}
        {t(`choices.${each}`)}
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
  const t = useT('tower');
  const title = useHud(s => s.screen === 'title');
  const back = useRef<HTMLButtonElement>(null);
  useFocusWhen(open, back);
  return (
    <Menu className="settings" labelledBy="settings-title" open={open} modal>
      <div className="settings__sheet">
        <h2 id="settings-title" className="menu__title display">
          {t('common.settings')}
        </h2>
        <div className="settings__list" tabIndex={0} role="region" aria-labelledby="settings-title">
          {flags.languages && (
            <section className="settings__part">
              <Setting field="language" label={t('common.language')} game={game} />
            </section>
          )}
          {PARTS.map(({ title, lines }) => (
            <section key={title} className="settings__part">
              <h3 className="menu__label">{t(`settings.${title}`)}</h3>
              {lines.map(([field, hint]) => (
                <Setting key={field} field={field} label={t(`settings.${field}`)} hint={hint && t(`settings.${hint}`)} game={game} />
              ))}
            </section>
          ))}
          {title && <Journal game={game} />}
          {title && <Profile />}
          {!touch && <KeyList game={game} />}
        </div>
        <div className="settings__foot">
          <Button ref={back} primary hint={touch ? undefined : 'Esc'} onClick={() => game.closeSettings()}>
            {t('common.back')}
          </Button>
          <Button onClick={() => game.resetSettings()}>{t('settings.resetAll')}</Button>
        </div>
      </div>
    </Menu>
  );
}
