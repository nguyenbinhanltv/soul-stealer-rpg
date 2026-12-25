/** One-of-many choices, as a labelled row of toggle buttons. */
import type { ReactNode } from 'react';
import type { Span } from '../../../server/protocol';
import type { SoundLevel } from '../../audio/Soundscape';
import { BIOME_NAMES, BIOME_ORDER } from '../../game/config';
import type { BiomeId } from '../../game/types';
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

function Choice<T extends string>({ label, className, options, value, onChange }: ChoiceProps<T>) {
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

const QUALITY_OPTIONS: readonly Option<QualityLevel>[] = [
  { value: 'low', name: 'Low', content: 'Low' },
  { value: 'medium', name: 'Medium', content: 'Medium' },
  { value: 'high', name: 'High', content: 'High' },
];

export function QualityChoice({ onChange }: { onChange(level: QualityLevel): void }) {
  const quality = useHud((s) => s.quality);
  return <Choice label="Quality" className="choice--words" options={QUALITY_OPTIONS} value={quality} onChange={onChange} />;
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

const SOUND_OPTIONS: readonly Option<SoundLevel>[] = [
  { value: 'off', name: 'Off', content: 'Off' },
  { value: 'soft', name: 'Soft', content: 'Soft' },
  { value: 'full', name: 'Full', content: 'Full' },
];

export function SoundChoice({ onChange }: { onChange(level: SoundLevel): void }) {
  const sound = useHud((s) => s.sound);
  return <Choice label="Sound" className="choice--words" options={SOUND_OPTIONS} value={sound} onChange={onChange} />;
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

const seasonName = (biome: BiomeId) => `${BIOME_NAMES[biome].name}, ${BIOME_NAMES[biome].meaning}`;

const SEASON_NAMES: readonly Option<BiomeId>[] = BIOME_ORDER.map((biome) => ({
  value: biome,
  name: seasonName(biome),
  content: (
    <>
      <Icon name={biome} />
      <span className="season__name display" lang="vi">
        {BIOME_NAMES[biome].name}
      </span>
      <span className="season__meaning">{BIOME_NAMES[biome].meaning}</span>
    </>
  ),
}));

const SEASON_ICONS: readonly Option<BiomeId>[] = BIOME_ORDER.map((biome) => ({
  value: biome,
  name: seasonName(biome),
  content: <Icon name={biome} />,
}));

interface SeasonProps {
  onChange(biome: BiomeId): void;
}

/** Large, with names, for the title screen. */
export function SeasonChoice({ onChange }: SeasonProps) {
  const biome = useHud((s) => s.biome);
  return <Choice label="Season" className="choice--season" options={SEASON_NAMES} value={biome} onChange={onChange} />;
}

/** Icons only, for use during play. */
export function SeasonSwitch({ onChange }: SeasonProps) {
  const biome = useHud((s) => s.biome);
  return <Choice label="Season" className="choice--icons" options={SEASON_ICONS} value={biome} onChange={onChange} />;
}
