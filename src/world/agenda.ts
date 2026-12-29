import { canSpread, current, families, recipes, type Hero, type Recipe } from './build';
import {
  awaited,
  drills as artDrills,
  equippedArt,
  errands,
  ferryman,
  master,
  openPaths,
  proven,
  reason,
  tier,
  trained,
  tried,
  validBond,
  type Arts,
} from './arts';
import { animals, grade, levels, ticksFor, hint, type Mount, type Pet } from './animals';
import { heritage, lampFrom, lampLimit, lampPrice, scene } from './heritage';
import { enabled } from './journey';
import { dares, focusTask, goalState, marksOf, merits, milestones, trial, trialState } from './merits';
import { marketLock } from './market';
import { joined, listed, numbered, say, spot, thing, type PlainCode, type Said, type Saying } from './say';
import { doors, fought, grounds, nextStage, profile } from './progression';
import { nextRecipe } from './route';
import { allowed, expeditions, hardMedal, stageOf, ticketFor, type Dungeon } from './runs';
import type { Area } from './build';
import { marks as landmarks } from './shore';
import {
  carved,
  carveAt,
  chapterOf,
  journal,
  nextCarving,
  nextWork,
  repeatGoal,
  storyGoal,
  storyPin,
  workReady,
} from './story';
import { school } from './teaching';
import {
  applied,
  canWork,
  decorations,
  deposits,
  jobGrades,
  knownPatterns,
  slotOf,
  techniques,
  total,
  untested,
  upgrade,
  type Bench,
  type Decor,
  type Material,
} from './workshop';

export type Chapter =
  | 'realm'
  | 'story'
  | 'workshop'
  | 'professions'
  | 'arts'
  | 'stable'
  | 'runs'
  | 'memories'
  | 'teaching'
  | 'merits'
  | 'market';
/** One thing to do next. `kind` keeps two suggestions from the same layer out of one short trip. */
export type Step = {
  kind: string;
  title: Said;
  detail: Said;
  /** What the hunt saves up for, when this is a piece of gear. */
  piece?: Saying;
  minutes: number;
  /** Minutes of the same work until it brings something new, when one visit is not enough. */
  far?: number;
  page?: Chapter | 'forge';
  /** The part of the page it is done in, where that is not the first one. */
  tab?: string;
  pin?: string;
  area?: Area;
  /** When what has been reached so far is lost. */
  until?: number;
};
// The two measured solo routes in playtest.md, rounded down. Only used to turn a distance into minutes.
export const pace = { xp: 15, ash: 3.5 };
const hunting = (xp: number, ash = 0) => Math.max(1, Math.ceil(Math.max(xp / pace.xp, ash / pace.ash)));

/** The blows that make a blade familiar, able to split its targets, and mastered. */
export const familyMarks = [48, 240, 960];
/** Tu vi from which the plan offers a form of the door ahead, spread evenly from the door before it. */
export const practiceAt = (door: number, form: number) => {
  const from = doors[door - 1]?.xp ?? 0;
  return from + ((doors[door].xp - from) * (form + 1)) / (doors[door].hints.length + 1);
};
/** A long road in pieces of about 300 tu vi. Only a way to read the same number. */
const leg = 300;
const stretch = (earned: number, span: number) =>
  span >= 2 * leg && say('plan.leg', { leg: Math.floor(earned / leg) + 1, legs: Math.ceil(span / leg) });
/** What is still missing, in one sentence. */
function lacking(xp: number, ash: number) {
  if (xp > 0 && ash > 0) return say('plan.lacksBoth', { xp, ash });
  return xp > 0 ? say('plan.lacksXp', { xp }) : say('plan.lacksAsh', { ash });
}
const forged = (what: Saying) => say('plan.forge', { what });
const raised = (gear: Saying, level: number) => say('plan.gearAt', { gear, level });
/** What a recipe is for, beside its name. */
export const gives: Record<Recipe, PlainCode> = {
  link: 'plan.givesLink',
  sun: 'plan.givesSun',
  mist: 'plan.givesMist',
  coal: 'plan.givesCoal',
  pearl: 'plan.givesPearl',
  anchor: 'plan.givesAnchor',
  form: 'craft.thirdForms',
  ink: 'plan.givesInk',
  dye: 'craft.amberTrail',
  shrine: 'plan.givesShrine',
};
/** Steps that are done wherever enemies stand, so the page leads to the nearest camp that has some. */
export const afield = ['hunt', 'mastery', 'family', 'mark'];

/** Reed and ore still to gather before one piece can be made from what is in the chest. */
function missing(b: Bench, id: Material) {
  const have = new Map(techniques.map((t) => [t.id, total(b, t.id)]));
  const raw = { reed: 0, ore: 0 };
  const cost = (m: Material) => Object.entries(techniques.find((t) => t.id === m)!.cost) as [Material, number][];
  const need = (m: Material, n: number) => {
    const used = Math.min(have.get(m)!, n);
    have.set(m, have.get(m)! - used);
    if (m === 'reed' || m === 'ore') raw[m] += n - used;
    else if (n > used) for (const [part, k] of cost(m)) need(part, k * (n - used));
  };
  for (const [part, n] of cost(id)) need(part, n);
  return raw;
}

/** Whether these hands can make it, down to its last part. */
const makes = (b: Bench, id: Material): boolean => {
  const i = techniques.findIndex((t) => t.id === id);
  const parts = Object.keys(techniques[i].cost) as Material[];
  return b.grades[Math.floor(i / 4)] >= i % 4 && parts.every((m) => makes(b, m));
};
/** The next piece to be looked at that this swordsman can make and would see. */
function ornament(h: Hero, b: Bench): Step | undefined {
  const mount = animals(h)?.owned.some((k) => k === 'horse' || k === 'deer');
  const seen = (d: Decor) => (d === 'seat' ? !!mount : d !== 'mold' || applied(h).weapon === 9);
  const d = (Object.keys(decorations) as Decor[]).find(
    (d) => b.decor?.[d] === undefined && seen(d) && (total(b, d) > 0 || makes(b, d)),
  );
  if (!d) return;
  const { reed, ore } = total(b, d) ? { reed: 0, ore: 0 } : missing(b, d),
    lack =
      reed && ore
        ? say('plan.lacksReedOre', { reed, ore })
        : reed
          ? say('plan.lacksReed', { reed })
          : ore
            ? say('plan.lacksOre', { ore })
            : undefined,
    place = deposits.find((x) => x.area === 'shore' && x.job === (reed ? 0 : 1))!,
    have = total(b, d)
      ? say('plan.pieceThere')
      : say('plan.goodsAtForge');
  return {
    kind: 'decor',
    title: say('plan.decorate', { good: thing(d) }),
    detail: lack ?? have,
    minutes: lack ? 5 : 2,
    far: 2 + 1.5 * (reed + ore),
    page: 'professions',
    tab: total(b, d) ? 'materials' : 'trade' + Math.floor(techniques.findIndex((t) => t.id === d) / 4),
    pin: lack ? place.id : 'forge',
  };
}

export const chapterTitle = (n: number) => say(`plan.chapter${n}` as 'plan.chapter0');
export const bellTitle = (i: number) => say(`plan.bell${i}` as 'plan.bell0');
/** What somebody at the dock asks for again and again. */
export const work = (i: number) => (i === 3 ? say('craft.trying') : say(`plan.work${i}` as 'plan.work0'));
/** The lord who holds a stage of a dungeon. */
export const lordOf = (dungeon: Dungeon, step: number) => numbered('lord', stageOf(dungeon, step));
/** How far a goal of the merit book has come. */
const tallied = {
  hunt: 'plan.goalHunt',
  craft: 'plan.goalCraft',
  dock: 'plan.goalDock',
} as const;

/** Every landmark a road passes, so a mount can carry its rider there. Eighteen of them are its last grade. */
export const rideable: [Area, string][] = [
  ...Object.keys(landmarks('shore'))
    .filter((id) => id !== 'bridge')
    .map((id): [Area, string] => ['shore', id]),
  ['lake', 'dock'],
  ['lake', 'shrine'],
];
/** The next grade of one companion. The one at your side first, then the ones left in the stable. */
function companion(h: Hero, now: number): Step | undefined {
  const b = animals(h)!;
  const growing = b.owned.filter((k) => grade(b, k) < 3);
  const riding = (k: Pet | Mount): k is Mount => k === 'horse' || k === 'deer';
  const active = (k: Pet | Mount) => k === b.pet || k === b.mount;
  // A bird or fox earns its trips on the ordinary hunt. A mount wants a road of its own, so the two take turns.
  const turn = Math.floor(now / 86400000) % 2 === 0;
  const k = growing.sort(
    (x, y) => Number(active(y)) - Number(active(x)) || Number(riding(y) === turn) - Number(riding(x) === turn),
  )[0];
  if (!k) return;
  const step = {
    kind: 'pet',
    title: [thing(k), say('plan.grade', { n: grade(b, k) + 1 })],
    far: 5 * (levels(k)[grade(b, k)] - ticksFor(b, k)),
    page: 'stable' as const,
  };
  const count = { done: ticksFor(b, k), all: levels(k)[grade(b, k)] };
  if (!active(k)) return { ...step, detail: say('plan.changePet', count), minutes: 2, pin: 'dock' };
  if (!riding(k)) return { ...step, detail: say('plan.petTrips', count), minutes: 10 };
  const [area, pin] = rideable.find(([area, id]) => !b.visits[k].includes(area + '/' + id))!;
  return {
    ...step,
    detail: say('plan.petRides', { ...count, place: spot(area, pin) }),
    minutes: 5,
    pin,
    area,
  };
}
/** Two tries at one camp, with an art and without. */
const compared = (b: Arts) => {
  const tries = Object.values(b.studies);
  return tries.some((s) => s.art !== 'none' && tries.some((o) => o.art === 'none' && o.camp === s.camp));
};
/** Everything a swordsman can do now, best first. Reads the hero only, so the panel, the HUD and the tests agree. */
export function agenda(h: Hero, now: number): Step[] {
  const j = h.journey,
    rank = profile(h);
  if (!j?.active || !rank) return [];
  const out: Step[] = [];
  const add = (step: Step) => out.push(step);
  const b = j.bench,
    book = merits(h);

  // Finished work that only waits for a visit.
  if (rank.waiting) {
    const gate = rank.door,
      steps = j.book.trials[gate.id].steps.length;
    if (steps === gate.hints.length)
      add({
        kind: 'realm',
        title: say('glossary.breakthrough'),
        detail: [thing(gate.id), say('plan.doorReady')],
        minutes: 2,
        page: 'realm',
        pin: 'shrine',
      });
    else
      add({
        kind: 'realm',
        title: say('plan.passDoor', { door: thing(gate.id) }),
        detail: say('plan.doorForms', { n: gate.hints.length - steps }),
        minutes: 5,
        page: 'realm',
        pin: 'dummy',
      });
  }
  const goal = goalState(h);
  if (goal?.ready)
    add({
      kind: 'goal',
      title: say('plan.takeVerse'),
      detail: say('plan.goalReached', { step: goal.index + 1 }),
      minutes: 1,
      page: 'merits',
    });
  const marks = marksOf(h);
  if (book && marks > 0 && !book.pages.some((p) => p.mark === marks))
    add({
      kind: 'page',
      title: say('plan.writeMark', { mark: marks }),
      detail: say('craft.keepSet'),
      minutes: 1,
      page: 'merits',
    });

  if (!h.rootKnown)
    add(
      h.xp < 40
        ? {
            kind: 'recipe',
            title: say('plan.first40'),
            detail: say('craft.openRoots'),
            minutes: hunting(40 - h.xp),
            pin: 'camp0',
          }
        : {
            kind: 'recipe',
            title: say('craft.chooseRoot'),
            detail: say('craft.freeRoots'),
            minutes: 2,
            page: 'forge',
            pin: 'forge',
          },
    );
  else {
    const recipe = nextRecipe(h);
    if (recipe) {
      const [xp, ash] = recipes[recipe];
      const lack = h.xp < xp || h.ash < ash;
      add({
        kind: 'recipe',
        title:
          recipe === 'sun'
            ? say('plan.forgeWeapon')
            : recipe === 'coal' || recipe === 'pearl'
              ? say('plan.forgeCharm')
              : forged(thing(recipe)),
        detail: lack ? lacking(xp - h.xp, ash - h.ash) : [say('plan.goodsReady'), say(gives[recipe])],
        minutes: lack ? hunting(Math.max(0, xp - h.xp), Math.max(0, ash - h.ash)) + 2 : 2,
        page: 'forge',
        pin: lack ? undefined : 'forge',
      });
    }
  }

  if (enabled(h, 'story')) {
    const pinned = storyPin(h),
      next = storyGoal(h),
      n = chapterOf(j.story);
    // Two chapters wait behind a dungeon. Send the reader to its door, one guardian at a time.
    const hall: Dungeon | undefined = n === 4 && h.quests.includes('warden') ? 'kiln' : n === 5 ? 'palace' : undefined;
    if (next && hall && !h.quests.includes(hall) && enabled(h, 'runs')) {
      const at = ticketFor(h, hall, now)?.step ?? 0,
        bosses = expeditions[hall].bosses;
      add({
        kind: 'story',
        title: chapterTitle(n),
        detail: [
          thing(hall),
          say('plan.stageOf', { step: at + 1, all: bosses.length }),
          lordOf(hall, at),
        ],
        minutes: 5,
        page: 'runs',
        pin: 'dock',
      });
    } else if (next)
      add({
        kind: 'story',
        title: chapterTitle(n),
        detail: next.said,
        minutes: 10,
        page: 'story',
        pin: next.id,
        area: next.area,
      });
    const side = j.story.choices.findIndex((_, i) => !j.story.side.includes(i));
    if (side >= 0)
      add({
        kind: 'side',
        title: say('plan.sideLeft'),
        detail: journal[side].side.said,
        minutes: 5,
        page: 'story',
        pin: journal[side].side.id,
        area: journal[side].side.area,
      });
    if (pinned && pinned !== next && j.story.pinned.startsWith('work'))
      add({
        kind: 'work',
        title: say('plan.pinnedJob'),
        detail: pinned.said,
        minutes: 5,
        page: 'story',
        pin: pinned.id,
        area: pinned.area,
      });
  }

  if (b && enabled(h, 'gear') && canWork(h)) {
    // The set in use first, then the other two, then the pieces in the chest.
    const order = [h.active, 0, 1, 2].map((i) => b.refs[i]);
    const rank = (it: (typeof b.items)[number]) => {
      const i = order.findIndex((r) => r[slotOf(it.model)]?.id === it.id);
      return i < 0 ? order.length : i;
    };
    const it = b.items
      .filter((it) => it.level < 9 && (it.id === it.model || rank(it) < order.length))
      .sort((x, y) => rank(x) - rank(y) || x.level - y.level)[0];
    if (it) {
      const q = upgrade(h, it);
      const crystals = Math.max(0, q.crystals - (b.issued - b.spent)) * 100,
        xp = Math.max(crystals, q.xp - h.xp, 0),
        ash = Math.max(0, q.ash - h.ash) + Math.max(0, q.blanks - total(b, 'blank')) * 15;
      add({
        kind: 'forge',
        title: raised(thing(it.model), q.n),
        detail: q.missing.length ? q.missing : say('plan.raiseReady'),
        piece: raised(thing(it.model), q.n),
        minutes: q.missing.length ? hunting(xp, ash) + 2 : 2,
        page: 'workshop',
        pin: q.missing.length ? undefined : 'forge',
      });
    }
  }
  const finished = !!b && b.items.length > 0 && b.items.every((it) => it.level === 9 || it.id !== it.model);
  if (finished && h.owned.includes('form')) {
    // Both pieces are done. The other way to fight wants its own pair, and ash keeps coming.
    const other = (['mist', 'pearl', 'sun', 'coal'] as const).find((k) => !h.owned.includes(k));
    if (other) {
      const lack = Math.max(0, recipes[other][1] - h.ash);
      add({
        kind: 'forge',
        title: forged(thing(other)),
        detail: lack
          ? lacking(0, lack)
          : say('plan.secondPair', { ash: recipes[other][1] }),
        piece: thing(other),
        minutes: lack ? hunting(0, lack) + 2 : 2,
        page: 'forge',
        pin: lack ? undefined : 'forge',
      });
    }
    const lamps = heritage(h)?.lamps ?? 0;
    if (enabled(h, 'home') && heritage(h) && h.xp >= lampFrom && lamps < lampLimit && h.ash >= lampPrice(lamps))
      add({
        kind: 'home',
        title: say('plan.floatLamp'),
        detail: say('plan.lamps', { done: lamps, all: lampLimit, ash: lampPrice(lamps) }),
        minutes: 2,
        page: 'memories',
        pin: 'dock',
      });
  }
  if (b && enabled(h, 'jobs') && canWork(h)) {
    const k = b.pin ?? b.grades.indexOf(Math.min(...b.grades)),
      g = b.grades[k] + 1;
    if (g <= 3) {
      const proof = techniques[k * 4 + g - 1].id,
        left = Math.max(0, jobGrades[g] - b.skill[k]);
      const ready = !left && total(b, proof) > 0;
      // A smith learns only at the anvil, and every craft proves its grade there. Gather only what that piece still lacks.
      const made = left ? (k === 2 ? 'blank' : undefined) : proof;
      const lacks = made && missing(b, made);
      const stocked = !!lacks && made !== 'reed' && made !== 'ore' && !lacks.reed && !lacks.ore;
      const wanted = k < 2 ? k : lacks?.ore ? 1 : 0;
      const node = deposits.findIndex((d, i) => d.area === 'shore' && d.job === wanted && !((b.due[i] ?? 0) > now));
      add({
        kind: 'job',
        title: [numbered('trade', k), say('plan.grade', { n: g + 1 })],
        detail: ready
          ? say('plan.learn', { good: thing(techniques[k * 4 + g].id) })
          : left
            ? say('plan.workLeft', { n: left })
            : say('plan.needsPiece', { good: thing(proof) }),
        minutes: ready ? 2 : 10,
        far: left ? left * (k < 2 ? 1.5 : 3) : ready ? 2 : 2 + 1.5 * (lacks!.reed + lacks!.ore),
        page: 'professions',
        tab: 'trade' + k,
        pin: ready || stocked ? 'forge' : node >= 0 ? deposits[node].id : undefined,
      });
    }
  }

  const arts = j.arts;
  if (arts && enabled(h, 'arts') && tier(h) >= 4) {
    const open = openPaths(h),
      turned = open.filter((p) => arts.alternate.includes(p)).length,
      a = open.find((p) => !trained(arts, p)),
      // A family can be pledged only while it is worn, so this follows the pair in use.
      vow = open.includes('breath') && current(h).pair.find((f) => !arts.bonds.includes(f) && validBond(h, f)),
      bond = current(h).pair.find((f) => arts.bonds.includes(f) && validBond(h, f)),
      // Nothing to compare with yet for a swordsman without a bond, so his vow comes first.
      wearable = open.some((p) => !reason(h, p, bond)),
      unsaved = open.find((p) => arts.situations[p] === undefined);
    if (a)
      add({
        kind: 'art',
        title: say('plan.study', { school: thing(`${a}School`) }),
        detail: [thing(a), say('plan.lessons', { done: arts.lessons[a], all: artDrills[a].length })],
        minutes: 4,
        far: 4 * (artDrills[a].length - arts.lessons[a]),
        page: 'arts',
        pin: master(a).pin,
      });
    else if (arts.trial && open.includes(arts.trial.art)) {
      const { art, set } = arts.trial,
        used = proven(arts, art),
        why = reason(h, art),
        // It works only in the set it was taken along with, and only while the pair of that set can bear it.
        idle = used
          ? undefined
          : tried(h) === art
            ? why
            : say('plan.triedElsewhere', { set: set + 1 });
      add({
        kind: 'art',
        title: used ? say('plan.saveArt', { art: thing(art) }) : say('plan.try', { what: thing(art) }),
        detail: used ? say('plan.artUsed') : (idle ?? say(errands[art]!)),
        minutes: used || idle ? 2 : 5,
        page: 'arts',
        pin: used || idle ? 'forge' : 'camp0',
      });
    } else if (wearable && tier(h) >= 5 && !compared(arts)) {
      const using = !!equippedArt(h),
        tries = Object.values(arts.studies),
        bare = tries.find((s) => s.art === 'none'),
        camp = (bare ?? tries[0])?.camp ?? 5,
        // The first try is the one without an art unless that one has been written down already.
        change = using === !bare;
      const place = spot('shore', 'camp' + camp),
        clear = say('plan.clearCamp', { place });
      add({
        kind: 'art',
        title: say('plan.compareTries'),
        detail: change
          ? [bare ? say('plan.wearArt') : say('plan.bareArt'), clear]
          : bare
            ? say('plan.clearWith', { place })
            : say('plan.clearWithout', { place }),
        minutes: 5,
        page: 'arts',
        pin: change ? 'forge' : 'camp' + camp,
      });
    } else if (vow)
      add({
        kind: 'art',
        title: say('plan.bond', { family: thing(vow) }),
        detail:
          arts.vow !== vow
            ? say('craft.meetFamily')
            : arts.met
              ? say('plan.bondWaits')
              : say('plan.bondHunt', { family: thing(vow) }),
        minutes: arts.vow === vow && !arts.met ? 5 : 2,
        page: 'arts',
        pin: arts.vow === vow && !arts.met ? undefined : 'forge',
      });
    else if (tier(h) >= 6 && unsaved)
      add({
        kind: 'art',
        title: say('plan.saveForm', { school: thing(`${unsaved}School`) }),
        detail: say('plan.saveFormHow'),
        minutes: 2,
        page: 'arts',
        pin: 'dummy',
      });
    else if (tier(h) >= 7 && arts.mercy === undefined)
      add({
        kind: 'art',
        title: say('plan.answerFerryman'),
        detail: say('plan.answerFerrymanHow'),
        minutes: 2,
        page: 'arts',
        pin: 'dummy',
      });
    else if (tier(h) >= 7 && awaited(arts))
      add({
        kind: 'art',
        title: say('plan.ferrymanBack'),
        detail: ferryman(arts),
        minutes: 2,
        page: 'arts',
        pin: 'dummy',
      });
    else if (tier(h) >= 8 && turned < open.length)
      add({
        kind: 'art',
        title: say('plan.variants'),
        detail: say('plan.variantsOpen', { done: turned, all: open.length }),
        minutes: 4,
        page: 'arts',
        pin: 'dummy',
      });
  }
  const forms_ = school(h);
  if (forms_ && h.owned.includes('link')) {
    const i = forms_.best.findIndex((t) => !t);
    if (i >= 0)
      add({
        kind: 'dojo',
        title: say('plan.solve', { form: numbered('form', i) }),
        detail: say('plan.solveHow'),
        minutes: 4,
        page: 'teaching',
        pin: 'dummy',
      });
  }

  if (enabled(h, 'runs')) {
    // Both halls told once, the same guardians wait in their hard form. One medal each, and never more power.
    const hard = (['kiln', 'palace'] as Dungeon[]).find(
      (k) => tier(h) >= 6 && !allowed(h, k) && !j.runs!.medals.includes(hardMedal(k)),
    );
    const kind = (['palace', 'kiln'] as Dungeon[]).find((k) => !allowed(h, k) && !h.quests.includes(k)) ?? hard;
    const saved = (['kiln', 'palace'] as Dungeon[]).find((k) => ticketFor(h, k, now));
    const pick = saved ?? kind;
    // The chapter above already leads there.
    if (pick && !out.some((s) => s.kind === 'story' && s.page === 'runs')) {
      const ticket = ticketFor(h, pick, now),
        step = ticket?.step ?? 0;
      add({
        kind: 'run',
        title: joined(thing(pick), (ticket ? ticket.hard : h.quests.includes(pick)) && say('plan.hard')),
        detail: [
          saved ? say('plan.fromStage', { step: step + 1 }) : say('plan.stage', { step: step + 1 }),
          lordOf(pick, step),
          say('plan.stagesSave'),
        ],
        minutes: 5,
        far: 5 * (expeditions[pick].bosses.length - step),
        page: 'runs',
        pin: 'dock',
        until: ticket?.expires,
      });
    }
  }
  const pets = animals(h);
  if (pets) {
    const want = (['fox', 'horse', 'bird', 'deer'] as const).find(
      (k) => !pets.owned.includes(k) && j.story.choices.length >= { fox: 2, horse: 3, bird: 4, deer: 4 }[k],
    );
    const next = companion(h, now);
    if (want) add({ kind: 'pet', title: thing(want), detail: hint(want), minutes: 8, page: 'stable' });
    else if (next) add(next);
  }
  const memories = heritage(h);
  if (memories && j.story.choices.length) {
    const i = [0, 1, 2, 3].find(
      (k) => !memories.keeps.includes(k) && (k < 1 || h.quests.includes(['', 'lake', 'warden', 'kiln'][k])),
    );
    if (i !== undefined)
      add({
        kind: 'memory',
        title: bellTitle(i),
        detail: say('plan.keepsakeMissing'),
        minutes: 10,
        page: 'memories',
      });
    else if (enabled(h, 'echoes') && enabled(h, 'home') && forms_?.best[3] && !memories.echo && scene(h)) {
      const shown = memories.display !== undefined;
      add({
        kind: 'memory',
        title: shown ? numbered('memory', 4) : say('plan.setKeepsake'),
        detail: shown
          ? say('plan.fourMemories')
          : say('plan.setKeepsakeHow'),
        minutes: 2,
        page: 'memories',
        pin: 'dock',
      });
    }
  }

  const focus = focusTask(h);
  if (focus)
    add({
      kind: 'mastery',
      title: say('craft.familyPinned'),
      detail: focus[1],
      minutes: 10,
      page: 'merits',
      pin: focus[0] || undefined,
    });
  else {
    const f =
      families.find((k) => h.mastery[k] >= 48 && !h.quests.includes('test-' + k)) ??
      families.find((k) => h.mastery[k] >= 960 && !h.quests.includes('master-' + k));
    if (f)
      add({
        kind: 'mastery',
        title: say('plan.try', { what: thing(f) }),
        detail: current(h).pair.includes(f)
          ? say('plan.masteryReady')
          : say('plan.intoSet'),
        minutes: 3,
        pin: 'dummy',
      });
    else if (!canSpread(h) && h.rootKnown) {
      const best = [...current(h).pair].sort((x, y) => h.mastery[y] - h.mastery[x])[0];
      add({
        kind: 'mastery',
        title: say('plan.train', { family: thing(best) }),
        detail: say('plan.trainFor', { done: h.mastery[best] }),
        minutes: 15,
        far: (240 - h.mastery[best]) / 4,
      });
    }
  }
  if (goal?.current && !goal.ready)
    add({
      kind: 'goal',
      title: thing(goal.current.path),
      detail: say(tallied[goal.current.path], { done: goal.done!, all: goal.need! }),
      minutes: 10,
      far: (goal.need! - goal.done!) * { hunt: 0.2, craft: 1.5, dock: 5 }[goal.current.path],
      page: 'merits',
    });
  else if (goal?.open)
    add({
      kind: 'goal',
      title: say('plan.chooseGoal', { step: goal.index + 1 }),
      detail: say('plan.chooseGoalHow'),
      minutes: 1,
      page: 'merits',
    });
  // Bà Tầm and the others remember the work once the first chapter is told.
  const told = enabled(h, 'story') && j.story.choices.length > 0,
    chore = told && !j.story.pinned.startsWith('work') ? nextWork(h) : undefined;
  if (chore !== undefined) {
    const target = repeatGoal(h, chore);
    add({
      kind: 'work',
      title: [work(chore), say('plan.carving', { step: carved(j.story, chore) + 1, all: carveAt.length })],
      detail: target.said,
      minutes: workReady(h, chore) ? 2 : 5,
      far: 5 * nextCarving(j.story, chore)!.left,
      page: 'story',
      pin: target.id,
      area: target.area,
    });
  }
  // The least practised blade, usually the one nobody wears. It waits until both worn ones have had their first lesson.
  const least = [...families].sort((x, y) => h.mastery[x] - h.mastery[y])[0],
    mark = familyMarks.find((n) => h.mastery[least] < n);
  if (mark && !focus && current(h).pair.every((k) => h.quests.includes('test-' + k))) {
    const worn = current(h).pair.includes(least);
    add({
      kind: 'family',
      title: say('plan.practise', { family: thing(least) }),
      detail: [
        say('plan.count', { done: h.mastery[least], all: mark }),
        worn ? say('craft.withThese') : say('plan.changeAtForge'),
      ],
      minutes: 10,
      far: (mark - h.mastery[least]) / 4,
      page: 'forge',
      pin: worn ? undefined : 'forge',
    });
  }
  if (book?.dare)
    add({
      kind: 'dare',
      title: numbered('dare', book.dare.kind),
      detail: say('plan.dareNow', { done: book.dare.count, all: dares[book.dare.kind][1] }),
      minutes: 10,
      // Nobody can say when a guardian falls without a scratch, so that one is never called nearly done.
      far: [0.25, 60, 20][book.dare.kind] * (dares[book.dare.kind][1] - book.dare.count),
      page: 'merits',
    });
  else if (book && h.xp >= milestones.dare && book.won.includes(0))
    add({
      kind: 'dare',
      title: say('plan.chooseDare'),
      detail: say('plan.chooseDareHow', { done: book.won.filter(Boolean).length, all: dares.length }),
      minutes: 1,
      // Only an offer, so it never counts as nearly done.
      far: 60,
      page: 'merits',
    });

  const road = trialState(h);
  if (road)
    add({
      kind: 'trial',
      title: road.ready ? say('plan.writeStretch', { step: road.step }) : say('plan.otherSet'),
      detail: road.ready
        ? say('craft.keepTried')
        : road.fresh
          ? say('plan.trialCount', { done: road.done, all: trial.kills })
          : say('plan.trialHunt', { n: trial.kills }),
      minutes: road.ready ? 1 : 5,
      page: 'merits',
    });

  const locked = marketLock(h, 0, now);
  if (!locked && j.wallet?.job)
    add({
      kind: 'order',
      title: say('plan.order'),
      detail: say('plan.orderGoods', { done: j.wallet.job.nodes.length }),
      minutes: 8,
      page: 'market',
    });

  // A door ahead can be practised long before its tu vi has been gathered. The plan spreads its forms over the road.
  const ahead = doors[j.book.passed],
    solved = ahead ? j.book.trials[ahead.id].steps.length : 0;
  if (!rank.waiting && ahead && solved < ahead.hints.length && h.xp >= practiceAt(j.book.passed, solved))
    add({
      // Beside the road, not on it: whoever leaves it for later still gets the other layers.
      kind: 'practice',
      title: say('plan.doorAhead', { door: thing(ahead.id), step: solved + 1, all: ahead.hints.length }),
      detail: say('plan.doorAheadHow', { xp: ahead.xp }),
      minutes: 5,
      page: 'realm',
      pin: 'dummy',
    });
  if (arts && enabled(h, 'arts') && tier(h) >= 4) {
    const open = openPaths(h),
      kit = [...open.filter((p) => trained(arts, p)), ...(open.length ? (['none'] as const) : [])].find(
        (p) => !arts.lanterns?.[p]?.home,
      );
    if (kit)
      add({
        kind: 'lantern',
        title: say('plan.lamp'),
        detail: [
          kit === 'none' ? say('plan.noArt') : say('plan.withArt', { art: thing(kit) }),
          say('plan.lampOnce'),
        ],
        minutes: 4,
        // Nobody can say on which try the lantern arrives, so it is never called nearly done.
        far: 60,
        page: 'arts',
        pin: kit === 'none' ? 'dummy' : master(kit).pin,
      });
  }
  if (b && enabled(h, 'gear')) {
    const [piece] = untested(h);
    if (piece)
      add({
        kind: 'pure',
        title: say('plan.try', { what: raised(thing(piece.model), 9) }),
        detail: say('plan.pure'),
        minutes: 4,
        page: 'workshop',
        pin: 'dummy',
      });
    if (b.pattern === undefined && knownPatterns(h).length)
      add({
        kind: 'pattern',
        title: say('plan.mould'),
        detail: say('plan.mouldHow'),
        minutes: 1,
        // Free, and open for as long as it is left alone.
        far: 60,
        page: 'workshop',
      });
  }
  const next = b && enabled(h, 'jobs') && canWork(h) && ornament(h, b);
  if (next) add(next);
  // What the dummy has passed still wants an enemy that hits back.
  const open = doors.slice(0, j.book.passed + 1).flatMap((d) => d.hints.map((hint, form) => ({ d, hint, form })));
  const bare = open.find(({ d, form }) => j.book.trials[d.id].steps[form] === 'lesson' && !fought(j.book, d.id, form));
  if (bare) {
    const ground = grounds[bare.d.id][bare.form];
    if (ground !== 'light' || h.quests.includes('ferry'))
      add({
        kind: 'mark',
        title: [say('plan.realFight'), thing(bare.d.id)],
        detail: say(bare.hint),
        minutes: 5,
        page: 'realm',
        pin: ground === 'lure' ? 'camp5' : ground === 'light' ? 'shrine' : undefined,
        area: ground === 'light' ? 'lake' : undefined,
      });
  }
  if (!rank.waiting)
    add({
      kind: 'hunt',
      title: rank.final
        ? say('plan.mark', { mark: rank.marks + 1 })
        : joined(say('plan.reach', { realm: rank.phase < 2 ? numbered('realm', rank.rank + 1) : nextStage(rank) }), rank.phase < 2 && nextStage(rank)),
      detail: joined(stretch(rank.earned, rank.span), lacking(rank.remaining, 0), say('plan.huntOrGate')),
      minutes: hunting(rank.remaining),
    });
  else
    add({
      kind: 'hunt',
      title: say('plan.more'),
      detail: say('plan.held', { xp: rank.held }),
      minutes: 10,
    });
  return out;
}

/** The tu vi shown in the hunting part of a ten-minute plan. A threshold
 * closer than the estimated pace ends the step as soon as it is reached. */
export function huntTarget(h: Hero, steps: Step[]) {
  const rank = profile(h), hunt = steps.find((s) => s.kind === 'hunt');
  if (!rank || !hunt) return 0;
  const target = Math.round(hunt.minutes * pace.xp);
  return rank.waiting ? target : Math.min(rank.remaining, target);
}

/** Fill one sitting: what is ready, then one piece from each layer. A long hunt closes the list, marked as part of the way. */
export function sitting(h: Hero, minutes: number, now: number) {
  const all = agenda(h, now),
    chosen: Step[] = [],
    used = new Set<string>();
  let left = minutes;
  const take = (s: Step) => {
    if (chosen.length >= 5 || used.has(s.kind) || s.minutes > left) return false;
    chosen.push(s);
    used.add(s.kind);
    left -= s.minutes;
    return true;
  };
  // An optional dare or a pattern is only an offer. It waits its turn, or ignoring it would shut out a layer every
  // evening.
  for (const s of all) if (!['hunt', 'dare', 'pattern'].includes(s.kind) && s.minutes <= 2) take(s);
  // The road first. Everything beside it takes turns by the day, or a short sitting would always end before the last layers.
  // They also leave half of the sitting for the hunt itself.
  const main = ['realm', 'recipe', 'story'];
  for (const s of all) if (main.includes(s.kind)) take(s);
  // Saving up for a piece is the hunt itself. With time for a hunt it carries the name of the piece, and work that
  // needs a visit gets the place.
  const saving = left >= 10 ? all.find((s) => s.kind === 'forge' && !s.pin) : undefined;
  const beside = all.filter((s) => s.kind !== 'hunt' && s !== saving && !main.includes(s.kind)),
    day = Math.floor(now / 86400000),
    turn = beside.length ? Math.floor(day / 2) % beside.length : 0;
  // Work that adds up can be cut to size. A lesson cannot.
  const divisible = ['goal', 'job', 'pet', 'memory', 'mastery', 'family', 'dare', 'order', 'work', 'forge', 'decor'];
  let spare = Math.max(5, minutes / 2);
  // Taking turns keeps every layer alive but leaves all of them half done together. Every other day the work closest to
  // its next mark goes first, so a short sitting finishes something more often.
  const order = [...beside.slice(turn), ...beside.slice(0, turn)];
  if (day % 2) order.sort((x, y) => (x.far ?? x.minutes) - (y.far ?? y.minutes));
  // What is lost in the next two days goes before what can wait.
  const hurry = (s: Step) => Number(!!s.until && s.until - now <= 2 * 86400000);
  order.sort((x, y) => hurry(y) - hurry(x));
  for (const s of order) {
    // Ten minutes have room for one thing beside the hunt. If it can be finished today it is, and the hunt waits.
    const end = minutes <= 10 && divisible.includes(s.kind) && s.far ? Math.ceil(s.far) : 0;
    if (spare >= 5 && end > spare && end <= left && take({ ...s, minutes: end })) {
      spare = 0;
      continue;
    }
    const part =
      divisible.includes(s.kind) && spare >= 5 ? { ...s, minutes: Math.min(s.minutes, spare, Math.max(5, left)) } : s;
    if (part.minutes <= spare && take(part)) spare -= part.minutes;
  }
  const last = all.find((s) => s.kind === 'hunt'),
    piece = saving?.piece;
  const road = last && {
    ...last,
    page: saving?.page,
    detail: listed(last.detail).map((line) =>
      piece && line.code === 'plan.huntOrGate' ? say('plan.saveUp', { piece }) : line,
    ),
  };
  if (road && left >= 5)
    chosen.push(
      road.minutes <= left
        ? road
        : {
            ...road,
            minutes: left,
            detail: joined(say('plan.about', { xp: Math.round(left * pace.xp) }), road.detail),
          },
    );
  return chosen;
}
