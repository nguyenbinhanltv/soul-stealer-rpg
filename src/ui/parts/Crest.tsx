/**
 * What a title of the arena looks like: a sign beside a name, and a frame around the portrait. All of it is water, in the
 * cold blue of what is a player's own, and there is more of it the higher the title is.
 */
import type { Title } from '../../world/ranks';

/** Drawn within 28 of the middle. */
const SIGNS: Record<Title, string> = {
  rain: 'M0 -25C9 -9 15 -1 15 9A15 15 0 0 1 -15 9C-15 -1 -9 -9 0 -25Z',
  brook: 'M-27 3Q-13 -13 0 0T27 -3',
  river: 'M-26 -7Q-13 -21 0 -9T26 -11M-26 13Q-13 -1 0 11T26 9',
  falls: 'M-17 -24V11M0 -24V19M17 -24V11M-26 21Q-13 33 0 25T26 21',
  sea: 'M-26 -15Q-13 -29 0 -17T26 -19M-28 3Q-14 -11 0 1T28 -1M-26 21Q-13 7 0 19T26 17',
  clouds: 'M-17 17A12 12 0 0 1 -18 -6A16 16 0 0 1 10 -12A15 15 0 0 1 17 17ZM-22 27H20',
};
const at = (radius: number, turn: number) => [Math.sin(turn), -Math.cos(turn)].map((way) => (radius * way).toFixed(1)).join(' ');
/** So many small waves on a circle, with a gap between every two of them if `apart`. */
function waves(count: number, radius: number, apart = false): string {
  const step = (2 * Math.PI) / count,
    half = step * (apart ? 0.3 : 0.5),
    swell = (radius * half * 1.25).toFixed(1);
  return Array.from({ length: count }, (_, i) => {
    const middle = (i + 0.5) * step;
    return `M${at(radius, middle - half)}A${swell} ${swell} 0 0 1 ${at(radius, middle + half)}`;
  }).join('');
}
/** The part of the frame that grows: four waves apart, then eight, a closed ring of them, and a second one within. */
const FRAMES: Record<Title, string> = {
  rain: '',
  brook: waves(4, 47, true),
  river: waves(8, 47, true),
  falls: waves(12, 47),
  sea: waves(12, 47) + waves(12, 42),
  clouds: waves(12, 48) + waves(24, 43),
};

/** Around a portrait, in a picture that reaches 53 from its middle to each side. */
export const Laurel = ({ title }: { title: Title }) => (
  <g className="laurel" data-title={title} fill="none" stroke="rgb(var(--soul))" strokeLinecap="round">
    <circle r="38" strokeWidth="2.5" />
    {FRAMES[title] && <path d={FRAMES[title]} strokeWidth="2.5" />}
  </g>
);

/** Its name always stands beside it, so it is not read out. */
export const Crest = ({ title, large }: { title: Title; large?: boolean }) => (
  <svg className="crest" data-large={large} viewBox="-53 -53 106 106" aria-hidden="true">
    <path className="crest__sign" d={SIGNS[title]} transform={large ? undefined : 'scale(1.6)'} />
    {large && <Laurel title={title} />}
  </svg>
);
