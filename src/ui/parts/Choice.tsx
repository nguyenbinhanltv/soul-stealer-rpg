/** One-of-many choices, as a labelled row of toggle buttons. */
import type { ReactNode } from 'react';
import type { Span } from '../../../server/protocol';
import { ALLOWED } from '../../engine/settings';
import { BIOME_NAMES, BIOME_ORDER } from '../../game/config';
import type { BiomeId } from '../../game/types';
import type { Say } from '../../i18n';
import { useT } from '../../i18n/useT';
import type { QualityLevel } from '../../render/contracts';
import type { PaintStyle } from '../../render/painting';
import { useHud } from '../store';
import { Icon } from './icons';
import { tap } from './tap';

interface Option<T extends string> {
  value: T;
  /** Accessible name. */
  name: string;
  content: ReactNode;
}

interface ChoiceProps<T extends string> {
  label: string;
  className: string;
  options: readonly Option<T>[];
  value: T;
  onChange(value: T): void;
}

export function Choice<T extends string>({ label, className, options, value, onChange }: ChoiceProps<T>) {
  return (
    <div role="group" aria-label={label} className={`choice ${className}`}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className="choice__option"
          aria-label={option.name}
          aria-pressed={option.value === value}
          {...tap(() => onChange(option.value))}
        >
          {option.content}
        </button>
      ))}
    </div>
  );
}

export function QualityChoice({ onChange }: { onChange(level: QualityLevel): void }) {
  const t = useT('tower');
  const quality = useHud((s) => s.settings.quality);
  const options = ALLOWED.quality.map((value) => ({ value, name: t(`choices.${value}`), content: t(`choices.${value}`) }));
  return <Choice label={t('settings.quality')} className="choice--words" options={options} value={quality} onChange={onChange} />;
}

const PAINT_OPTIONS: readonly Option<PaintStyle>[] = [
  { value: 'ink', name: 'Ink wash', content: 'Ink' },
  { value: 'print', name: 'Woodblock print', content: 'Woodblock' },
  { value: 'plain', name: 'As it is', content: 'As it is' },
];

export function PaintChoice({ onChange }: { onChange(style: PaintStyle): void }) {
  const paint = useHud((s) => s.paint);
  return <Choice label="Painted as" className="choice--words" options={PAINT_OPTIONS} value={paint} onChange={onChange} />;
}

const SPAN_OPTIONS: readonly Option<Span>[] = [
  { value: 'all', name: 'All time', content: 'All time' },
  { value: 'week', name: 'This week', content: 'This week' },
  { value: 'day', name: 'Trial of the day', content: 'Trial of the day' },
];

export function SpanChoice({ onChange }: { onChange(span: Span): void }) {
  const span = useHud((s) => s.ladder.span);
  return <Choice label="Period" className="choice--words" options={SPAN_OPTIONS} value={span} onChange={onChange} />;
}

/** Its name, and what that means to whoever does not read Vietnamese. */
function seasonsIn(t: Say, content: (biome: BiomeId, name: string, meaning: string) => ReactNode): readonly Option<BiomeId>[] {
  return BIOME_ORDER.map((biome) => {
    const { name } = BIOME_NAMES[biome];
    const told = t(`glossary.${biome}`);
    const meaning = told === name ? '' : told;
    return { value: biome, name: meaning ? `${name}, ${meaning}` : name, content: content(biome, name, meaning) };
  });
}

interface SeasonProps {
  onChange(biome: BiomeId): void;
}

/** Large, with names, for the title screen. */
export function SeasonChoice({ onChange }: SeasonProps) {
  const t = useT('tower');
  const biome = useHud((s) => s.biome);
  const options = seasonsIn(t, (id, name, meaning) => (
    <>
      <Icon name={id} />
      <span className="season__name display" lang="vi">
        {name}
      </span>
      {meaning && <span className="season__meaning">{meaning}</span>}
    </>
  ));
  return <Choice label={t('glossary.season')} className="choice--season" options={options} value={biome} onChange={onChange} />;
}

/** Icons only, for use during play. */
export function SeasonSwitch({ onChange }: SeasonProps) {
  const t = useT('tower');
  const biome = useHud((s) => s.biome);
  return <Choice label={t('glossary.season')} className="choice--icons" options={seasonsIn(t, (id) => <Icon name={id} />)} value={biome} onChange={onChange} />;
}
