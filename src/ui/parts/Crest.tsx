/**
 * What a title looks like: a sign beside a name, and a frame around the portrait. Those of the arena are water, or stone where
 * both fight with equal numbers, and those of the Tower the moon and the watches of a night. All of it is in the cold blue of
 * what is a player's own, and there is more of it the higher the title is.
 */
import type { Title } from '../../world/ranks';
import type { Watch } from '../../world/terms';

/** Drawn within 28 of the middle. The moon fills from one watch to the next, and at the last it stands over the land. */
const SIGNS: Record<Title | Watch, string> = {
  rain: 'M0 -25C9 -9 15 -1 15 9A15 15 0 0 1 -15 9C-15 -1 -9 -9 0 -25Z',
  brook: 'M-27 3Q-13 -13 0 0T27 -3',
  river: 'M-26 -7Q-13 -21 0 -9T26 -11M-26 13Q-13 -1 0 11T26 9',
  falls: 'M-17 -24V11M0 -24V19M17 -24V11M-26 21Q-13 33 0 25T26 21',
  sea: 'M-26 -15Q-13 -29 0 -17T26 -19M-28 3Q-14 -11 0 1T28 -1M-26 21Q-13 7 0 19T26 17',
  clouds: 'M-17 17A12 12 0 0 1 -18 -6A16 16 0 0 1 10 -12A15 15 0 0 1 17 17ZM-22 27H20',
  pebble: 'M-23 6C-23 -7 -10 -15 3 -14C16 -13 24 -4 23 6C22 15 11 18 0 18C-12 18 -23 16 -23 6Z',
  step: 'M-27 21H-10V7H7V-7H24V-21M-27 21V21M24 -7V21H-10',
  boulder: 'M-26 19L-20 -7L-5 -21L13 -17L25 1L23 19ZM-5 -21L1 -3L-9 19M1 -3L25 1',
  cliff: 'M-27 24V-22H7L3 -9L11 1L5 12L13 24M-27 -8H-9M-27 8H-4',
  range: 'M-28 20L-13 -9L-5 3L8 -20L28 20ZM-5 3L4 20',
  peak: 'M-26 23L0 -26L26 23ZM-12 -3L-5 4L0 -4L5 4L12 -3',
  watch1: 'M-6 -23A23 23 0 0 1 -6 23A28 28 0 0 0 -6 -23Z',
  watch2: 'M-9 -23A23 23 0 0 1 -9 23Z',
  watch3: 'M-3 -23A23 23 0 0 1 -3 23A28 28 0 0 1 -3 -23Z',
  watch4: 'M0 -23A23 23 0 0 1 0 23A23 23 0 0 1 0 -23Z',
  watch5: 'M0 -27A17 17 0 0 1 0 7A17 17 0 0 1 0 -27ZM-27 17H27M-15 27H15',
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
/** The same of stone: so many edges on a circle, each broken once in its middle. */
function edges(count: number, radius: number, apart = false): string {
  const step = (2 * Math.PI) / count,
    half = step * (apart ? 0.3 : 0.5);
  return Array.from({ length: count }, (_, i) => {
    const middle = (i + 0.5) * step;
    return `M${at(radius, middle - half)}L${at(radius + 4, middle)}L${at(radius, middle + half)}`;
  }).join('');
}
/** The night is a ring in five parts, of which so many are lit, the first of them from the top on. Each is two lines wide, and
 * the outer one the longer. */
const night = (lit: number) =>
  Array.from({ length: lit }, (_, i) =>
    [[51, 0.06], [46.5, 0.16]].map(([radius, gap]) => {
      const [from, to] = [i + gap, i + 1 - gap].map((part) => (part * 2 * Math.PI) / 5);
      return `M${at(radius, from)}A${radius} ${radius} 0 0 1 ${at(radius, to)}`;
    }),
  )
    .flat()
    .join('');
/** The part of the frame that grows: four waves or edges apart, then eight, a closed ring of them, and a second one within. */
const FRAMES: Record<Title | Watch, string> = {
  rain: '',
  brook: waves(4, 47, true),
  river: waves(8, 47, true),
  falls: waves(12, 47),
  sea: waves(12, 47) + waves(12, 42),
  clouds: waves(12, 48) + waves(24, 43),
  pebble: '',
  step: edges(4, 46, true),
  boulder: edges(8, 46, true),
  cliff: edges(12, 46),
  range: edges(12, 47) + edges(12, 42),
  peak: edges(12, 48) + edges(24, 42),
  watch1: night(1),
  watch2: night(2),
  watch3: night(3),
  watch4: night(4),
  watch5: night(5),
};

/** Around a portrait, in a picture that reaches 53 from its middle to each side. */
export const Laurel = ({ title }: { title: Title | Watch }) => (
  <g className="laurel" data-title={title} fill="none" stroke="rgb(var(--soul))" strokeLinecap="round">
    <circle r="38" strokeWidth="2.5" />
    {FRAMES[title] && <path d={FRAMES[title]} strokeWidth="2.5" />}
  </g>
);

/** Its name always stands beside it, so it is not read out. */
export const Crest = ({ title, large }: { title: Title | Watch; large?: boolean }) => (
  <svg className="crest" data-large={large} viewBox="-53 -53 106 106" aria-hidden="true">
    <path className="crest__sign" d={SIGNS[title]} transform={large ? undefined : 'scale(1.6)'} />
    {large && <Laurel title={title} />}
  </svg>
);
