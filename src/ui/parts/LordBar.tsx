/** Who has to be beaten, at the top of the screen: one lord or two, what to do about them, and a warning to the party. One bar for every mode. */
import type { ReactNode } from 'react';
import { percent, roman } from '../format';
import { Brush } from './Brush';
import { Meter } from './Meter';

export interface Foe {
  id: string;
  name: string;
  label?: string;
  /** 0..1 */
  hp: number;
  /** The health in words, for screen readers. */
  text: string;
  /** Which part of the fight with him this is. The brush writes his name for it. */
  phase?: number;
  /** How far the bar has cracked, like the stone it stands for. */
  cracks?: number;
  /** What else there is to know of him, right under his health. */
  below?: ReactNode;
}

/** Where the bar splits, one crack after another, in the units of `.boss__cracks`. The later ones branch off those before. */
const CRACKS = [
  'M181 0L190 3L186 4.500L201 8',
  'M392 0L380 3.500L385 5L369 8',
  'M58 0L70 4L66 5L78 8',
  'M288 0L279 2.500L284 4.500L268 8',
  'M190 3L211 4L225 1.500L238 0',
  'M471 0L460 4L464 5.500L449 8',
  'M380 3.500L357 4L346 6L331 8',
  'M66 5L41 4L27 6L17 8',
  'M279 2.500L257 5L246 4L243 8',
  'M464 5.500L487 4L494 6L509 8',
];

export function Cracks({ count }: { count: number }) {
  if (!count) return null;
  return (
    <svg className="boss__cracks" viewBox="0 0 520 8" preserveAspectRatio="none" aria-hidden="true">
      {CRACKS.slice(0, count).map((path) => (
        <path key={path} d={path} />
      ))}
    </svg>
  );
}

interface LordBarProps {
  foes: readonly Foe[];
  label?: string;
  /** A lesser foe has a shorter bar. */
  short?: boolean;
  /** He is beaten, and the bar fades with what is left on it. */
  leaving?: boolean;
  /** How many times he changes, how far he has come, and that in words. The bar is marked where he does, and `near` lights the next mark. */
  stages?: { now: number; of: number; says: string; near?: boolean };
  /** One line about him, or about what to do. */
  line: ReactNode;
  /** Stands under the bar and moves with it. */
  children?: ReactNode;
}

/** What is drawn over his health stays on it, wherever the bar is put: on a phone a note takes the place of his name. */
function Marked({ cracks, stages, children }: Pick<LordBarProps, 'stages'> & { cracks: number; children: ReactNode }) {
  if (!cracks && !stages) return children;
  return (
    <div className="boss__bar">
      {children}
      <Cracks count={cracks} />
      {stages &&
        Array.from({ length: stages.of - 1 }, (_, i) => (
          <i key={i} className="boss__stage" data-state={i + 1 < stages.now ? 'past' : stages.near && i + 1 === stages.now ? 'near' : 'ahead'} style={{ left: percent((i + 1) / stages.of) }} />
        ))}
    </div>
  );
}

export function LordBar({ foes, label, short, leaving, stages, line, children }: LordBarProps) {
  return (
    <section className="boss" aria-label={label} data-short={short} data-leaving={leaving}>
      {foes.map(({ id, name, label: health = name, hp, text, phase, cracks = 0, below }) => (
        <div key={id} className="hub-foe" data-id={id}>
          <h2 className="boss__name" data-phase={phase}>
            {phase ? (
              <>
                <Brush />
                {name} · {roman(phase)}
              </>
            ) : (
              name
            )}
          </h2>
          <Marked cracks={cracks} stages={stages}>
            <Meter label={health} className="meter--boss" value={hp} text={text} trail />
          </Marked>
          {below}
        </div>
      ))}
      <p className="boss__line">
        {stages && (
          <span className="boss__phase">
            <span className="sr-only">{stages.says}</span>
            {Array.from({ length: stages.of }, (_, i) => (
              <i key={i} className="lozenge" data-on={i < stages.now} />
            ))}
          </span>
        )}
        {line}
      </p>
      {children}
    </section>
  );
}
