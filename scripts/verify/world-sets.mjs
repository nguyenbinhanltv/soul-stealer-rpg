/** The switches in WORLD_FEATURES as they open, each group on top of all those before it, and what to run for each. The order is
 * that of docs/mmorpg/operations.md, "Mở nhóm", and `tests/world/opening.test.ts` holds one against the other. */
const steps = {
  ground: [
    'realm,classes,account,tower,gear,jobs,stature,relics,arena,skills,skills_sword,skills_fist,skills_seal,skills_still,falls,arena_skills',
    ['journey', 'path', 'guide', 'calling', 'loadout', 'wardrobe'],
  ],
  story: ['story,routes', ['visit', 'boarding', 'gate', 'switch']],
  people: ['teaching,home,echoes', ['teaching', 'heritage']],
  runs: ['runs', ['runs', 'fights', 'recovery', 'dungeons']],
  arts: ['arts,body_art,sword_bond,formations', ['arts', 'depth', 'builds']],
  pets: ['pets,auto', ['pets', 'hunt']],
  hunts: ['hunts,lords,rift,boards,daily_tasks,tower_gate', ['hunt-rooms', 'lords', 'rift', 'boards', 'ladders', 'tower-gate', 'hunts', 'dungeons', 'years']],
};
export const groups = Object.keys(steps);
/** What the public server has once this group is open. */
export const setOf = (group) => {
  const n = groups.indexOf(group);
  if (n < 0) throw Error('No such group: ' + group + '. There are ' + groups.join(', '));
  return groups
    .slice(0, n + 1)
    .map((name) => steps[name][0])
    .join(',');
};
export const checksOf = (group) => steps[group][1];
/** Nobody opens these with the rest: a guild and a market want somebody on duty, `pvp` is not in the plan, `arena_even`
 * comes before the two kinds of `ranked`, which open together (docs/mmorpg/vo-dai-hai-luong.md), and the first season waits
 * for thirty real matches. */
export const closed = ['guild', 'market', 'pvp', 'ranked', 'season', 'arena_even', 'ranked_even'];

const outside = process.env.HK_FEATURES;
/** For the checks that play the rules without a server: the switches of HK_FEATURES, or every one there is. */
export const given = ({ features, requested }) => (outside === undefined ? [...features] : requested(outside));
/** Whether a check of a server started with `own` may expect this feature. */
export const has = (feature, own = 'all') => {
  const names = (outside ?? own).split(',').map((name) => name.trim());
  return names.includes(feature) || (names.includes('all') && !['account', 'tower', 'season'].includes(feature));
};
