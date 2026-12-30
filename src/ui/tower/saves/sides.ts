/** Both sides of a save and what they come to, line by line, in the words of the player. Nothing here is drawn. */
import { marksIn } from '../../../engine/arms';
import { paths } from '../../../engine/manual';
import { KINDS } from '../../../engine/souls';
import { BLADES, MAX_TIER } from '../../../game/config';
import type { Say } from '../../../i18n';
import type { TowerState } from '../../../net/tower';
import { blankProfile, farther, OTHERS, ROOM, type Climb, type Lists, type Reach, type RushMode, type TowerProfile } from '../../../tower/profile';
import { clock, countIn } from '../../format';

/** What stands in one place, and in small letters what else there is to say of it. Null where there is nothing. */
export type Cell = readonly [value: string, note?: string] | null;
export interface Line {
  id: string;
  name: string;
  cells: readonly Cell[];
}

const RUSHES: readonly RushMode[] = ['expedition', 'classic', 'attrition', 'glass'];
const sum = (all: readonly number[]) => all.reduce((a, b) => a + b, 0);
const forged = ({ blades }: TowerProfile) => sum(Object.values(blades));
/** Everybody sets out with some, and those are nothing that he has won. */
const FIRST = forged(blankProfile());

/** What there is to compare. Whatever only grows with the days stands last. */
function table(t: Say): [id: string, name: string, of: (profile: TowerProfile) => Cell][] {
  const floor = (n: number) => t('run.reached', { floor: n });
  const reach = (run: Reach | null): Cell => run && [floor(run.wave), t('saves.reach', { points: run.points, time: clock(run.time) })];
  const count = (n: number): Cell => (n > 0 ? [countIn(t, n)] : null);
  const share = (now: number, all: number): Cell => (now > 0 ? [t('pages.share', { now, all })] : null);
  const rush = (mode: RushMode): ReturnType<typeof table>[number] => [
    mode,
    t(`saves.${mode}`),
    ({ rushes }) => {
      const best = rushes[mode];
      return best ? [clock(best.time), best.flawless ? t('run.flawless') : undefined] : null;
    },
  ];
  return [
    ['record', t('pages.bestRun'), ({ record }) => reach(record)],
    ['proven', t('saves.proven'), ({ proven }) => reach(proven)],
    ...OTHERS.flatMap((id): ReturnType<typeof table> => {
      const named = (what: string) => t('saves.ofCalling', { what, name: t(`glossary.${id}`) });
      return [
        ['record-' + id, named(t('pages.bestRun')), ({ callings }) => reach(callings[id]?.record ?? null)],
        ['proven-' + id, named(t('saves.proven')), ({ callings }) => reach(callings[id]?.proven ?? null)],
      ];
    }),
    ['souls', t('pages.souls'), ({ foes }) => share(Object.keys(foes).length, KINDS.length)],
    ['kills', t('run.kills'), ({ foes }) => count(sum(Object.values(foes)))],
    ['forged', t('pages.forged'), (profile) => (forged(profile) > FIRST ? share(forged(profile), Object.keys(BLADES).length * MAX_TIER) : null)],
    ['marks', t('pages.marks'), ({ duels }) => share(marksIn(duels), 3 * KINDS.length)],
    ...RUSHES.map(rush),
    ['school', t('saves.school'), ({ school }) => count(school.xp)],
    ['schoolFloor', t('saves.schoolFloor'), ({ school }) => (school.bestWave ? [floor(school.bestWave)] : null)],
    ['presets', t('saves.presets'), ({ school }) => count(school.presets.length)],
    ['builds', t('saves.builds'), ({ builds }) => count(builds.length)],
    ['manual', t('journal.sealsShort'), ({ manual }) => share(sum(manual), sum(paths))],
    ['days', t('saves.daysPlayed'), ({ days }) => count(days.length)],
    ['medals', t('saves.medals'), ({ medals }) => count(medals.length)],
  ];
}

/** A line for whatever any of them has. */
export const linesOf = (t: Say, sides: readonly TowerProfile[]): Line[] =>
  table(t)
    .map(([id, name, of]) => ({ id, name, cells: sides.map(of) }))
    .filter(({ cells }) => cells.some(Boolean));

/** Whether the farthest run, as whomever, is one that only his devices tell of. It stands on no board. */
export const unproven = (profile: TowerProfile): boolean =>
  [profile, ...Object.values(profile.callings)].some(({ record, proven }: Climb) => !!record && (!proven || farther(record, proven)));

/** The builds that have got a number, because another one has the same name. */
export const renamed = (both: TowerProfile, ...sides: TowerProfile[]): string[] => {
  const known = new Set(sides.flatMap(({ builds }) => builds.map(({ name }) => name)));
  return both.builds.map(({ name }) => name).filter((name) => !known.has(name));
};

/** The lists of which he has to say what stays, and those of them that are only here. */
export function toChoose(tower: TowerState): { all: Lists; waiting: Lists | null; builds: boolean; presets: boolean } | null {
  if (tower.state !== 'kept' || !tower.crowded) return null;
  const { crowded: all, waiting } = tower;
  const [builds, presets] = (['builds', 'presets'] as const).map((kind) => all[kind].length > ROOM[kind]);
  return builds || presets ? { all, waiting, builds, presets } : null;
}

/** What waits for a word from him. */
export function wants(tower: TowerState): 'offer' | 'choose' | 'full' | null {
  if (tower.state === 'offer' || tower.state === 'full') return tower.state;
  return toChoose(tower) && 'choose';
}
