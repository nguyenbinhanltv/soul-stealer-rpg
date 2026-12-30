/** One-of-many choices, as a labelled row of toggle buttons. */
import type { ReactNode } from 'react';
import { isOfTerms, isOfVows, type Span } from '../../../server/protocol';
import { ALLOWED } from '../../engine/settings';
import { flags } from '../../flags';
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

const PAINTED = [
  { value: 'ink', name: 'picture.inkLong', content: 'picture.ink' },
  { value: 'print', name: 'picture.printLong', content: 'picture.print' },
  { value: 'plain', name: 'picture.plain', content: 'picture.plain' },
] as const satisfies readonly Option<PaintStyle>[];

export function PaintChoice({ onChange }: { onChange(style: PaintStyle): void }) {
  const t = useT('tower');
  const paint = useHud((s) => s.paint);
  const options = PAINTED.map(({ value, name, content }) => ({ value, name: t(name), content: t(content) }));
  return <Choice label={t('picture.paintedAs')} className="choice--words" options={options} value={paint} onChange={onChange} />;
}

const SPANS = [
  ['all', 'board.all'],
  ['week', 'board.thisWeek'],
  ['day', 'glossary.daily'],
  ['term', 'seasons.span'],
  ['sworn-1', 'glossary.vowed'],
] as const;

/** `runs` leaves out the trial of the day, where that has a place of its own. There is only a season to choose where the board
 * knows when they are, and only those of Tầng Kiếp where it has them. That opens with as many rules as he has sworn. */
export function SpanChoice({ runs = false, onChange }: { runs?: boolean; onChange(span: Span): void }) {
  const t = useT('tower');
  const span = useHud((s) => s.ladder.span);
  const seasons = useHud((s) => s.seasons);
  const vowed = useHud((s) => flags.ordeal && !!s.takesSworn);
  const rules = useHud((s) => (s.vowsOpen && s.vows.length) || 1);
  const fits = (value: Span) => (value === 'day' ? !runs : isOfVows(value) ? vowed : value !== 'term' || seasons);
  const options: Option<Span>[] = SPANS.filter(([value]) => fits(value)).map(([value, name]) => ({ value, name: t(name), content: t(name) }));
  return <Choice label={t('board.period')} className="choice--words" options={options} value={isOfTerms(span) ? 'term' : isOfVows(span) ? 'sworn-1' : span} onChange={(to) => onChange(isOfVows(to) ? `sworn-${rules}` : to)} />;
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
