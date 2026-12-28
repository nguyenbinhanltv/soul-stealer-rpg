import { ALLOWED, type Chosen, type Field, type Settings } from '../engine/settings';
import { flags } from '../flags';
import type { Say } from '../i18n';
import type words from '../i18n/en/worldSettings';
import { useT } from '../i18n/useT';
import { Choice } from './parts/Choice';
import { useHud } from './store';

type Word = keyof typeof words;
/** Under a heading, what can be set, with the hint beneath it. The dictionary goes by the same names. */
type Part = [title: Word, lines: [field: Field & Word, hint?: Word & `${string}Hint`][]];

/** Of what the tower can set, what the open world goes by. */
export const parts: Part[] = [
  ['picture', [['quality'], ['adaptive', 'adaptiveHint']]],
  ['audio', [['sound'], ['effects'], ['output']]],
  ['warnings', [['warning', 'warningHint'], ['patterns', 'patternsHint']]],
  ['motion', [['flashes'], ['looks'], ['rumble', 'rumbleHint']]],
];

const worldParts: Part[] = [
  ['world', [['largeText'], ['fieldMusic', 'fieldMusicHint'], ['others'], ['allyFx', 'allyFxHint'], ['shake']]],
];

const ALLY_FX = { full: 'allyFull', soft: 'allySoft', off: 'allyOff' } as const;
/** How much of an ally is drawn has words of its own: it never goes away altogether. */
const choiceIn = (t: Say, field: Field, value: Settings[Field]): string =>
  field === 'allyFx' ? t(`worldSettings.${ALLY_FX[value as Settings['allyFx']]}`) : t(`choices.${value}`);

/** The settings of the tower, kept in the same place, in the words of the open world. */
export function WorldSettings({
  sound,
  preview,
  set,
  say,
}: {
  sound: string;
  preview?: boolean;
  set: (change: Chosen) => void;
  say: (text: string) => string;
}) {
  const t = useT('world');
  const settings = useHud((s) => s.settings);
  const line = (field: Field, name: string, hint?: string) => {
    const label = say(name);
    const allowed: readonly Settings[Field][] = ALLOWED[field];
    return (
      <div key={field} className="settings__line">
        <p className="settings__label">
          {label}
          {hint && <span className="settings__hint">{hint}</span>}
        </p>
        <Choice
          label={label}
          className="choice--words"
          value={field === 'sound' ? sound : String(settings[field])}
          options={allowed.map((each) => ({
            value: String(each),
            name: choiceIn(t, field, each),
            content: (
              <>
                {field === 'warning' && <span className="settings__sample" data-color={each} aria-hidden="true" />}
                {choiceIn(t, field, each)}
              </>
            ),
          }))}
          onChange={(to) => set({ [field]: allowed.find((each) => String(each) === to) })}
        />
      </div>
    );
  };
  return (
    <>
      <p>{t('worldSettings.shared')}</p>
      {flags.languages && line('language', t('common.language'))}
      {(preview ? [...parts, ...worldParts] : parts).map(([title, lines]) => (
        <section key={title}>
          <h3 className="display">{t(`worldSettings.${title}`)}</h3>
          {lines.map(([field, hint]) => line(field, t(`worldSettings.${field}`), hint && t(`worldSettings.${hint}`)))}
        </section>
      ))}
    </>
  );
}
