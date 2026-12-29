/** All that can be set in a mode, on one page for all of them. Every change is seen and kept at once. */
import type { ReactNode } from 'react';
import { ALLOWED, type Field, type Settings } from '../../engine/settings';
import { flags } from '../../flags';
import { useT } from '../../i18n/useT';
import type { ModeId } from '../../modes';
import type { Calling } from '../../world/callings';
import { Button } from '../parts/Button';
import { Choice } from '../parts/Choice';
import { KeyList } from '../parts/KeyList';
import { useHud, type GameCommands } from '../store';
import { PARTS, SETTINGS, settingsIn, wordsOf } from './settings';

interface Shared {
  mode: ModeId;
  game: Pick<GameCommands, 'set'>;
  /** Whose words the names are in, where his class has some of its own. */
  calling?: Calling;
}

/** `name` is for a line that stands without the heading of its part. */
export function Line({ field, mode, game, calling, now, name }: Shared & { field: Field; now?: string; name?: string }) {
  const t = useT(mode);
  const value = useHud((s) => s.settings[field]);
  const words = wordsOf(field, mode);
  // Nothing is said by a name that is not in the dictionary.
  const label = name ?? ((calling && (t as (key: string) => string)(words.label + '_' + calling)) || t(words.label));
  const allowed: readonly Settings[Field][] = ALLOWED[field];
  const nameOf = (each: Settings[Field]) => t(SETTINGS[field].choices?.[String(each)] ?? `choices.${each}`);
  return (
    <div className="settings__line">
      <p className="settings__label">
        {label}
        {words.hint && <span className="settings__hint">{t(words.hint)}</span>}
      </p>
      <Choice
        label={label}
        className="choice--words"
        value={now ?? String(value)}
        options={allowed.map((each) => ({
          value: String(each),
          name: nameOf(each),
          content: (
            <>
              {field === 'warning' && <span className="settings__sample" data-color={each} aria-hidden="true" />}
              {nameOf(each)}
            </>
          ),
        }))}
        onChange={(to) => game.set({ [field]: allowed.find((each) => String(each) === to) })}
      />
    </div>
  );
}

interface SettingsPageProps extends Shared {
  touch: boolean;
  preview?: boolean;
  /** What is heard now, where a button silences it without touching what is set. */
  sound?: string;
  /** Takes all of it back. Left out where the button stands somewhere else. */
  reset?: () => void;
  /** What a mode has to add. It stands before the keys. */
  children?: ReactNode;
}

export function SettingsPage({ touch, preview, sound, reset, children, ...shared }: SettingsPageProps) {
  const t = useT(shared.mode);
  const fields = settingsIn(shared.mode, preview);
  const lineOf = (field: Field) => <Line key={field} field={field} now={field === 'sound' ? sound : undefined} {...shared} />;
  return (
    <>
      {flags.languages && <section className="settings__part">{lineOf('language')}</section>}
      {PARTS.map((part) => (
        <section key={part} className="settings__part">
          <h3 className="menu__label">{t(`settings.${part}`)}</h3>
          {fields.map((field) => field !== 'keys' && SETTINGS[field].part === part && lineOf(field))}
        </section>
      ))}
      {children}
      {/* Whoever plays on glass has no keys to choose. */}
      {!touch && <KeyList {...shared} />}
      {reset && <Button onClick={reset}>{t('settings.resetAll')}</Button>}
    </>
  );
}
