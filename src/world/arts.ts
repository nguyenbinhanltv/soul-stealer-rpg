import type { Hero, Family, Reward } from './build';
import type { Site } from './journey';
import { callingSaid, foreign, prepareTrial, type Calling } from './callings';
import { profile } from './progression';
import { requireRule } from './rules';
import { numbered, say, thing, type PlainCode, type Said, type Saying } from './say';
import { marks, distance, places, type Point } from './shore';
export const paths = ['body', 'breath', 'ward'] as const;
export type Art = (typeof paths)[number];
/** Each art has a switch of its own under 'arts', which is on whenever one of them is. */
export const switches = { body: 'body_art', breath: 'sword_bond', ward: 'formations' } as const;
/** Turned off, an art gives way to the base rule. What was learnt and chosen for it stays in the save. */
export function artOn(h: Hero, a: Art) {
  const on: readonly string[] = h.journey?.active ? h.journey.features : [];
  // A server from before these switches names none of them and means all three.
  return on.includes('arts') && (on.includes(switches[a]) || !Object.values(switches).some((s) => on.includes(s)));
}
/** What each art does, and what its variant does. */
export const forms: Record<Art, [PlainCode, PlainCode]> = {
  body: [
    'craft.bodyRule',
    'study.bodyVariant',
  ],
  breath: ['craft.breathRule', 'craft.breathSplit'],
  ward: [
    'craft.wardRule',
    'study.wardVariant',
  ],
};
/** A question, its two answers, which one is right, and what to say to the wrong one. */
export type Practice = [PlainCode, PlainCode, PlainCode, number, PlainCode];
export const drills: Record<Art, Practice[]> = {
  body: [
    [
      'study.body0',
      'study.body0Right',
      'craft.whileWide',
      0,
      'lessons.body0',
    ],
    [
      'craft.turnRule',
      'study.body1Wrong',
      'study.body1Right',
      1,
      'lessons.body1',
    ],
    [
      'study.body2',
      'study.body2Right',
      'study.body2Wrong',
      0,
      'lessons.body2',
    ],
  ],
  breath: [
    [
      'study.breath0',
      'study.breath0Wrong',
      'study.breath0Right',
      1,
      'lessons.breath0',
    ],
    [
      'study.breath1',
      'craft.atAttacker',
      'study.breath1Wrong',
      0,
      'lessons.breath1',
    ],
    [
      'study.breath2',
      'study.breath2Wrong',
      'craft.gatherBoth',
      1,
      'lessons.breath2',
    ],
    [
      'study.breath3',
      'study.breath3Right',
      'study.breath3Wrong',
      0,
      'lessons.breath3',
    ],
    ['craft.bondQuestion', 'study.breath4Wrong', 'craft.bondAnswer', 1, 'lessons.breath4'],
  ],
  ward: [
    [
      'study.ward0',
      'study.ward0Right',
      'study.ward0Wrong',
      0,
      'lessons.ward0',
    ],
    [
      'study.ward1',
      'craft.waitSecond',
      'study.ward1Right',
      1,
      'lessons.ward1',
    ],
    [
      'study.ward2',
      'craft.nearPost',
      'study.ward2Wrong',
      0,
      'lessons.ward2',
    ],
  ],
};
/** The same lessons done with real blows and a borrowed set. One line for each of the drills. */
export const blows: Record<Art, PlainCode[]> = {
  body: [
    'study.body0Blow',
    'craft.steerTree',
    'study.body2Blow',
  ],
  breath: [
    'study.breath0Blow',
    'craft.chaseAttacker',
    'craft.oneInWay',
    'craft.twoInWay',
    'craft.findBond',
  ],
  ward: [
    'study.ward0Blow',
    'study.ward1Blow',
    'craft.holdTwo',
  ],
};
/** The three variants done again with real blows, on the narrow bridge. */
export const narrow: Record<Art, PlainCode> = {
  body: 'craft.bridgeFixed',
  breath: 'craft.bridgeDodge',
  ward: 'study.wardBridge',
};
export const reverse: Record<Art, Practice> = {
  body: [
    'study.bodyAgain',
    'study.bodyAgainRight',
    'craft.turnThird',
    0,
    'lessons.bodyAgain',
  ],
  breath: [
    'study.breathAgain',
    'study.breathAgainWrong',
    'craft.splitSlammer',
    1,
    'lessons.breathAgain',
  ],
  ward: [
    'study.wardAgain',
    'study.wardAgainRight',
    'study.wardAgainWrong',
    0,
    'lessons.wardAgain',
  ],
};
export type Loadout = { art: Art | 'none'; alternate: boolean; bond?: Family };
/** One way through a whole camp, from the first blow. Older notes have no `kills` and tell of a single enemy. */
export type Study = { ticks: number; hits: number; kills?: number; art: Art | 'none'; camp: number };
/** One walk of the lantern through the bamboo, in ticks. */
export type Walk = { ticks: number; hits: number; home: boolean };
/** The two ways to help the ferryman: take the blow meant for him, or open his way before it falls. */
export type Help = 'aid' | 'lead';
/** What was shown with real blows. All but `used`, the first use on the road, comes from a scene. */
export type Shown = {
  id: string;
  attempt: string;
  art: Art | 'none';
  step?: number;
  walk?: Walk;
  used?: true;
  reverse?: true;
  ferry?: Help;
  /** The place in `roads`. */
  way?: number;
};
export type Arts = {
  lessons: Record<Art, number>;
  alternate: Art[];
  kits: Loadout[];
  vow?: Family;
  met: boolean;
  bonds: Family[];
  studies: Record<string, Study>;
  situations: Partial<Record<Art, number>>;
  mercy?: boolean;
  exercises: number[];
  /** The best walk of the lantern with each art. Missing before the first one. */
  lanterns?: Partial<Record<Loadout['art'], Walk>>;
  /** An art worn in one set to be tried on the road. It is not saved into that set yet. */
  trial?: { art: Art; set: number };
  /** The active trial keeps its old save format. Inactive callings may have one each. */
  pausedTrials?: Partial<Record<Calling, { art: Art; set: number }>>;
  /** The arts used on the road at least once. Missing for whoever learnt before that was asked for. */
  used?: Art[];
  /** The ferryman has been helped and is away with his boat until the next hunt. */
  parted?: true;
  /** He has been helped the other way as well. `mercy` keeps the first answer. */
  both?: true;
  /** The places in `roads` that were solved. The one with the lantern is read from `lanterns`. */
  ways?: number[];
};
export const newArts = (): Arts => ({
  lessons: { body: 0, breath: 0, ward: 0 },
  alternate: [],
  kits: [0, 1, 2].map(() => ({ art: 'none', alternate: false })),
  met: false,
  bonds: [],
  studies: {},
  situations: {},
  exercises: [],
  used: [],
});
type Master = { name: PlainCode; pin: string; way: PlainCode; words?: PlainCode[] };
/** Who teaches an art, and where. The dummy stays open for every art. One of `words` goes with each lesson, and the
 * last is said after them. */
export const master = (a: Art): Master =>
  a === 'ward'
    ? {
        ...{ name: 'study.lam', pin: 'forge', way: 'relics.pin' },
        words: [
          'study.ward0Says',
          'craft.markLimit',
          'study.ward2Says',
          'study.ward3Says',
        ],
      }
    : { name: 'things.giang', pin: 'dummy', way: 'field.pinDummy' };
export const tier = (h: Hero) => (profile(h)?.rank ?? -1) + 1;
/** The specialties this fighter can use without changing the calling. */
export const ownPaths = (h: Hero) => paths.filter((a) => !foreign(h, a));
/** Why it can be neither learnt nor worn for now: its switch is off, or it belongs to another calling. */
export function denied(h: Hero, a: Art): Saying | undefined {
  if (!artOn(h, a)) return say('refusals.artResting');
  const owner = foreign(h, a);
  return owner && say('refusals.artOfOther', { calling: callingSaid(owner) });
}
/** Those that can be learnt and worn now. */
export const openPaths = (h: Hero) => paths.filter((a) => !denied(h, a));
export const trained = (b: Arts, a: Art) => b.lessons[a] === drills[a].length;
export const validBond = (h: Hero, f: Family) => h.mastery[f] >= 240 && h.quests.includes('test-' + f);
const untaught = (a: Art) => say(a === 'ward' ? 'refusals.artLearnForge' : 'refusals.artLearnDummy');
export function reason(h: Hero, a: Art, bond?: Family): Saying | undefined {
  const b = h.journey!.arts!,
    why = denied(h, a);
  if (why) return why;
  if (tier(h) < 4) return say('refusals.artAfterDoor');
  if (!trained(b, a)) return untaught(a);
  if (a === 'breath') {
    if (!bond || !b.bonds.includes(bond) || !validBond(h, bond)) return say('refusals.artNeedsBond');
    if (!h.presets[h.active].pair.includes(bond)) return say('refusals.artBondUnworn');
  }
  if (a === 'ward' && !h.presets[h.active].pair.some((f) => h.mastery[f] >= 240)) return say('refusals.artNeedsMastery');
}
/** Used once on the road or through a whole camp, so it may be saved into a set. For the breath the hunt before the
 * bond is that road. */
export const proven = (b: Arts, a: Art) =>
  a === 'breath'
    ? !!b.bonds.length
    : !b.used ||
      b.used.includes(a) ||
      b.kits.some((k) => k.art === a) ||
      Object.values(b.studies).some((s) => s.art === a);
/** What counts as using it, told while it is being tried. */
export const errands: Partial<Record<Art, PlainCode>> = { body: 'craft.errandBody', ward: 'craft.errandWard' };
/** The art that is being tried in the set in use. One of another calling waits for that calling to come back. */
export const tried = (h: Hero) => {
  const t = h.journey?.arts?.trial;
  return t?.set === h.active && !foreign(h, t.art) ? t.art : undefined;
};
export function equippedArt(h: Hero): Loadout | undefined {
  const b = h.journey?.arts;
  if (!b) return;
  const saved = b.kits[h.active],
    art = tried(h),
    k = art && saved ? { ...saved, art, alternate: false } : saved;
  if (!k || k.art === 'none' || reason(h, k.art, k.bond)) return;
  return k;
}
export function artLoot(h: Hero, r: Reward) {
  const b = h.journey?.arts;
  if (!b || r.kind === 'late' || r.kind === 'lesson') return;
  if (b.vow && r.family === b.vow && !denied(h, 'breath')) b.met = true;
  delete b.parted;
  if (!r.study || tier(h) < 5) return;
  const id = r.study.camp + '/' + r.study.art,
    best = b.studies[id];
  if (!best?.kills || r.study.ticks < best.ticks) b.studies[id] = r.study;
}
/** Why a scene cannot be entered. A lesson can be repeated, but not taken before its turn. */
export function closed(h: Hero, a: Art | 'none', step?: number): Saying | undefined {
  const b = h.journey?.arts,
    rest = say('refusals.artResting'),
    why = a === 'none' ? !paths.some((p) => artOn(h, p)) && rest : denied(h, a);
  if (!b || why) return why || rest;
  if (tier(h) < 4) return needsRealm(4);
  if (step !== undefined && (a === 'none' || step > b.lessons[a] || !drills[a][step])) return say('refusals.lessonBefore');
}
/** `rank` counts from one, like `tier`. */
export const needsRealm = (rank: number) => say('refusals.needsRealm', { realm: numbered('realm', rank) });
const later = { saved: 6, ferry: 7, reverse: 8, way: 10 };
/** Why one of the scenes of the later realms cannot be entered. */
export function barred(h: Hero, kind: keyof typeof later, a: Art | 'none' = 'none'): Saying | undefined {
  const why = closed(h, a);
  if (why) return why;
  if (tier(h) < later[kind]) return needsRealm(later[kind]);
  if (a !== 'none' && !trained(h.journey!.arts!, a)) return untaught(a);
}
/** The third chapter ends at the ferry. From then on its ferryman joins the lessons of every art. */
export const befriended = (h: Hero) => (h.journey?.story.choices.length ?? 0) > 2;
/** The help the ferryman has come back for, which is the one he did not get the first time. */
export const awaited = (b: Arts): Help | undefined =>
  b.mercy === undefined || b.parted || b.both ? undefined : b.mercy ? 'lead' : 'aid';
export function ferryman(b: Arts): Saying {
  if (b.mercy === undefined) return say('lessons.ferrymanAsks');
  if (b.both) return say('lessons.ferrymanFriend');
  if (b.parted) return say(b.mercy ? 'lessons.ferrymanParry' : 'lessons.ferrymanLead');
  return say(b.mercy ? 'lessons.ferrymanNowLead' : 'lessons.ferrymanNowParry');
}
/** A line of his with his name before it. */
export const bySaid = (line: Saying) => [thing('ferryman'), line];
/** The first answer stays. The other one is written beside it once he has come back for it. */
function helped(b: Arts, kind: Help): Saying[] {
  if (b.mercy === undefined) {
    b.mercy = kind === 'aid';
    b.parted = true;
  } else b.both = true;
  return bySaid(ferryman(b));
}
/** One old road, walked in three circumstances at Quy Chân. */
export const roads: readonly (readonly [PlainCode, PlainCode])[] = [
  ['lessons.road0', 'study.road0'],
  ['lessons.road1', 'study.road1'],
  ['lessons.road2', 'study.road2'],
];
export const walked = (b: Arts, way: number) =>
  !!b.ways?.includes(way) || (way === 1 && Object.values(b.lanterns ?? {}).some((w) => w.home));
const onTurn = (b: Arts, s: Shown) => s.art !== 'none' && s.step === b.lessons[s.art] && !!drills[s.art][s.step];
/** Whoever learnt an art before a use on the road was asked for keeps the right to save it. */
function learn(b: Arts, a: Art) {
  b.used ??= paths.filter((p) => trained(b, p));
  b.lessons[a]++;
  return lessonText(b, a);
}
/** Home counts before the time. Of the walks that did not get there the last one stays. */
const further = (now: Walk, old?: Walk) => (old?.home ? now.home && now.ticks < old.ticks : true);
/** Whether there is anything to write down. A lesson seen again changes nothing. */
export function wantsShown(h: Hero, s: Shown) {
  const b = h.journey?.arts,
    { art: a, walk, ferry, way } = s;
  if (!b || closed(h, a)) return false;
  return (
    onTurn(b, s) ||
    !!(walk && further(walk, b.lanterns?.[a])) ||
    !!(s.used && a !== 'none' && b.trial?.art === a && !proven(b, a)) ||
    !!(s.reverse && a !== 'none' && !b.alternate.includes(a) && !barred(h, 'reverse', a)) ||
    !!(ferry && (b.mercy === undefined || awaited(b) === ferry) && !barred(h, 'ferry')) ||
    (way !== undefined && !walked(b, way) && !barred(h, 'way'))
  );
}
export const walkText = (w: Walk) =>
  say(w.home ? 'receipts.walkHome' : 'receipts.walkDark', { seconds: (w.ticks / 60).toFixed(1), n: w.hits });
/** With the art and without it, side by side: each camp that was cleared, and the walk with the lantern. */
export function compare(b: Arts, a: Art) {
  const done = Object.values(b.studies).filter((s) => s.kills);
  const told = done.filter((s) => s.art === a || s.art === 'none').map((s) => s.camp);
  const camps = [...new Set(told)].sort((x, y) => x - y);
  return {
    camps: camps.map((camp) => ({
      camp,
      tries: ([a, 'none'] as const).map((art) => done.find((s) => s.camp === camp && s.art === art)),
    })),
    lantern: ([a, 'none'] as const).map((art) => b.lanterns?.[art]),
  };
}
export const lessonText = (b: Arts, a: Art) =>
  say('receipts.artLesson', { art: thing(a), done: b.lessons[a], all: drills[a].length });
export function applyShown(h: Hero, s: Shown): Saying[] {
  const b = h.journey!.arts!,
    a = s.art as Art,
    said: Saying[] = [];
  if (onTurn(b, s)) said.push(learn(b, a));
  if (s.walk) {
    if (further(s.walk, b.lanterns?.[s.art])) (b.lanterns ??= {})[s.art] = s.walk;
    said.push(walkText(s.walk));
  }
  if (s.used) {
    (b.used ??= []).push(a);
    said.push(say('receipts.artUsed', { art: thing(a) }));
  }
  if (s.reverse) {
    b.alternate.push(a);
    said.push(say('receipts.artVariant', { art: thing(a) }));
  }
  if (s.ferry) said.push(...helped(b, s.ferry));
  if (s.way !== undefined) {
    (b.ways ??= []).push(s.way);
    said.push(say('receipts.roadDone', { road: say(`lessons.road${s.way}` as PlainCode) }));
  }
  return said;
}
export function walkArt(h: Hero, p: Site, arg: string): Said {
  const b = h.journey!.arts!,
    k = b.kits[h.active],
    level = tier(h);
  const at = (id: 'dummy' | 'forge') => p.area === 'shore' && distance(p, places[id]) <= (id === 'forge' ? 12 : 3);
  const taught = (a: Art) => at('dummy') || (a === 'ward' && at('forge'));
  const allow = (a: Art) => {
    const why = denied(h, a);
    requireRule(!why, why);
  };
  const exercise = /^(study|reverse):(body|breath|ward):(\d):([01])$/.exec(arg);
  requireRule(level >= 4, needsRealm(4));
  if (exercise) {
    const [, kind, id, step, choice] = exercise,
      a = id as Art;
    requireRule(taught(a), a === 'ward' ? 'refusals.artPlaceForge' : 'refusals.artPlaceDummy');
    allow(a);
    const advanced = kind === 'reverse';
    requireRule(b.lessons[a] === +step, 'refusals.lessonMoved');
    if (advanced) requireRule(level >= 8 && trained(b, a) && !b.alternate.includes(a), 'refusals.artVariantClosed');
    const drill = advanced ? reverse[a] : drills[a][+step];
    requireRule(drill, 'refusals.lessonsAll');
    if (drill[3] !== +choice) return say(`lessons.${a}${advanced ? 'Again' : step}` as PlainCode);
    if (!advanced) return learn(b, a);
    b.alternate.push(a);
    return say('receipts.artVariant', { art: thing(a) });
  }
  const personal = /^save:(body|breath|ward):(\d)$/.exec(arg);
  if (personal) {
    const a = personal[1] as Art,
      step = +personal[2];
    allow(a);
    requireRule(taught(a) && level >= 6 && trained(b, a) && drills[a][step], 'refusals.artNeedsAll');
    b.situations[a] = step;
    return say('receipts.artForm', { school: thing(`${a}School`) });
  }
  if (arg === 'aid' || arg === 'lead') {
    requireRule(level >= 7 && at('dummy'), 'refusals.laterRealm');
    if (b.mercy === undefined || awaited(b) === arg) return helped(b, arg);
    requireRule(!b.parted || b.mercy === (arg === 'aid'), 'refusals.ferrymanAway');
    return bySaid(ferryman(b));
  }
  requireRule(at('forge'), 'refusals.chooseAtForge');
  const pledge = /^(vow|bind|bond):(slash|pierce|crush)$/.exec(arg);
  if (pledge) {
    const f = pledge[2] as Family;
    allow('breath');
    requireRule(
      trained(b, 'breath') && validBond(h, f) && h.presets[h.active].pair.includes(f),
      'refusals.bondNeeds',
    );
    if (pledge[1] === 'vow') {
      requireRule(!b.bonds.includes(f), 'refusals.bonded');
      if (b.vow !== f) b.met = false;
      b.vow = f;
      return say('receipts.artVow');
    }
    if (pledge[1] === 'bind') {
      requireRule(b.vow === f && b.met && !b.bonds.includes(f), 'refusals.bondHunt');
      b.bonds.push(f);
      delete b.vow;
      b.met = false;
    }
    requireRule(b.bonds.includes(f), 'refusals.notBonded');
    k.bond = f;
    return say('receipts.artBond', { n: h.active + 1 });
  }
  const choose = /^set:(none|body|breath|ward):([01])$/.exec(arg);
  requireRule(choose, 'refusals.artUnknown');
  const a = choose[1] as Loadout['art'],
    alternate = choose[2] === '1';
  if (a !== 'none') {
    const unmet = reason(h, a, k.bond);
    requireRule(!unmet, unmet);
    if (!proven(b, a)) {
      requireRule(!alternate && tried(h) !== a, say('refusals.artTryFirst', { art: thing(a) }));
      prepareTrial(h, true);
      b.trial = { art: a, set: h.active };
      return say('receipts.artTried', { art: thing(a), n: h.active + 1 });
    }
    if (alternate) requireRule(level >= 8 && b.alternate.includes(a), 'refusals.variantUnlearnt');
  }
  if (tried(h) || b.trial?.art === a) delete b.trial;
  k.art = a;
  k.alternate = alternate && a !== 'none';
  return say('receipts.artSet', { art: thing(a), n: h.active + 1 });
}
export type Ward = Point & { until: number; post: string };
/** Metres around a mark in which it counts. */
export const wardReach = 6;
/** The view and the map both look north, so these are the far and the near end of the path on the screen. */
const wardEnds = { north: { name: 'lessons.northEnd', z: -4 }, south: { name: 'lessons.southEnd', z: 4 } } as const;
/** The nearby actions at a post. Only the variant leaves the post, and then the player picks the end. */
export function wardActions(h: Hero, post: string): [string, Saying][] {
  const kit = equippedArt(h);
  if (kit?.art !== 'ward') return [];
  if (!kit.alternate) return [['ward:' + post, say('lessons.setWard')]];
  return Object.entries(wardEnds).map(([end, { name }]) => ['ward:' + post + ':' + end, say('lessons.wardEnd', { end: say(name) })]);
}
export function placeWard(h: Hero, p: Site, id: string, t: number, hz: number, end?: string): Ward {
  const kit = equippedArt(h),
    all = marks(p.area);
  requireRule(kit?.art === 'ward' && Object.hasOwn(all, id) && distance(all[id], p) <= wardReach, 'refusals.wardPost');
  const point = all[id];
  requireRule(
    end === undefined || (kit.alternate && Object.hasOwn(wardEnds, end)),
    'refusals.wardVariant',
  );
  // A page from before the choice names no end and gets the one it always had.
  const side = (end ?? (point.z > 0 ? 'north' : 'south')) as keyof typeof wardEnds;
  return { x: point.x, z: point.z + (kit.alternate ? wardEnds[side].z : 0), until: t + 30 * hz, post: id };
}
export function aim<T extends Point & { id: string }>(
  targets: T[],
  split: boolean,
  k: Loadout | undefined,
  actor: Point,
  foe: string,
  ward?: Ward,
): [T, T] {
  const a = targets[0];
  if (k?.art === 'breath' && foe) {
    const enemy = targets.find((m) => m.id === foe);
    if (enemy) return [k.alternate && split ? a : enemy, enemy];
  }
  if (k?.art === 'ward' && ward && split && distance(actor, ward) <= wardReach) {
    const next = targets.slice(1).sort((x, y) => distance(x, ward) - distance(y, ward))[0];
    if (next) return [a, next];
  }
  return [a, split && targets[1] ? targets[1] : a];
}
