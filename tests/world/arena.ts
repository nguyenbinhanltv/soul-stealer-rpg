import { expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { features, unlock } from '../../src/world/journey';
import { moves, type Calling } from '../../src/world/callings';
import { freshHero, recipes, type Family, type Hero } from '../../src/world/build';
import type { Fighter } from '../../src/world/hits';
import { full, skills } from '../../src/world/crafts/seal';
import { HZ, key, slotKeys, type Effect, type Kind } from '../../src/world/protocol';
import { camps, distance, nearer, offset, pt, type Point } from '../../src/world/shore';
import { Zone, type Mob } from '../../src/world/zone';
import { Encounter } from '../../server/world/encounter';
import { Interest } from '../../server/world/interest';
import { former } from './former';

/** What the tests of the callings share: open ground, a careful player, and how long one of each takes. `whole`: with all the
 * skills of his calling, and not only the first one. `still`: with the Q that does not carry him. */
export function fighter(calling: Calling, pair?: [Family, Family], grown = false, four = true, whole = false, still = false) {
  const h = freshHero('Lam', calling);
  if (grown) {
    Object.assign(h, { xp: 108000, rootKnown: true, owned: Object.keys(recipes) });
    Object.assign(h.presets[0], { root: 'focus', weapon: 'sun', charm: 'coal' });
  }
  unlock(h, former.filter((f) => (four || f !== 'skills') && (whole || !f.startsWith('skills_'))), 0);
  if (still) unlock(h, [...features], 0);
  // Every calling has a mastery of its own, so it is given once that is told apart.
  if (grown) h.mastery = { slash: 960, pierce: 960, crush: 960 };
  if (pair) h.presets[0].pair = pair;
  return h;
}
/** One fighter on open ground with the enemies put where the test wants them. They only stand there. */
export function field(h: Hero, ...at: [Kind, number, number][]) {
  const z = new Zone('shore', 'fist');
  z.mobs.clear();
  const c = camps[0],
    p = z.join('me', h, pt(c.x, c.z));
  p.auto = false;
  const mobs = at.map(([kind, x, y]) => z.spawn(kind as Mob['kind'], pt(c.x + x, c.z + y)));
  const still = () => mobs.forEach((m, i) => Object.assign(m, pt(c.x + at[i][1], c.z + at[i][2]), { next: z.t + HZ, warn: 0 }));
  const tick = (keys = 0, x = 0, y = 0) => {
    p.input = { x, z: y, keys };
    p.lastInput = z.t;
    still();
    z.step();
  };
  z.activeCamps = [0];
  return { z, p, mobs, tick };
}

export type Spot = [Kind, number, number];
type Told = Pick<Effect, 'type' | 'skill' | 'amount'> & { at: number };
/** Somebody with all of his skills on open ground, and enemies who only stand there. */
export function stand(calling: Calling, pair: [Family, Family], foes: Spot[], still = false) {
  const f = field(fighter(calling, pair, false, true, true, still), ...foes),
    { p, z, mobs } = f;
  p.immune = 0;
  p.face = 0;
  const craft = p.craft!,
    told: Told[] = [],
    eyes = new Interest();
  let began = 0;
  const run = (ticks: number, keys = 0, x = 0, y = 0) => {
    if (keys) began = z.t + 1;
    for (let i = 0; i < ticks; i++) {
      f.tick(i ? 0 : keys, x, y);
      for (const { type, skill, amount } of z.effectsFor(p, undefined, new Map())) told.push({ type, skill, amount, at: z.t - began });
      z.events.length = 0;
    }
  };
  const hurt = (n = 5, by?: Mob) => (z as unknown as { hurt(p: object, n: number, by?: Mob): void }).hurt(p, n, by);
  /** Its stance goes at once. */
  const open = (m = mobs[0]) => z.stances.wear(m, 1e6, false, z.t);
  const frame = () => eyes.frame(z, p, 0);
  /** In which frames it got to which stage. */
  const came = (skill: string) => told.filter((e) => e.type === 'act' && e.skill === skill).map((e) => [e.amount, e.at]);
  const start = { x: p.x, z: p.z };
  return { ...f, craft, run, hurt, open, frame, told, came, start, mob: mobs[0], gone: () => distance(start, p) };
}

/** Which of her skills a careful master of seals uses now, between two blows of theirs: she draws, bursts the circle as soon as
 * somebody stands in it, and before that widens it whenever she can. */
function written(z: Zone, p: Fighter, foe: Point) {
  const { charge, circles } = p.craft!,
    calm = (ticks: number) => [...z.mobs.values()].every((m) => !m.hp || !nearer(m, p, 13) || (!m.warn && m.next > z.t + ticks));
  if (z.t >= p.cast) return calm(skills.inscribe.startup) ? slotKeys.e : 0;
  if (!circles.some((c) => distance(c, foe) < c.radius)) return 0;
  if (charge >= full && calm(skills.grand.cancelFrom)) return slotKeys.r;
  return calm(skills.unseal.cancelFrom) ? slotKeys.f : 0;
}
/** Press what a careful player would: walk up, guard the blow that is due, use the second button when it is ready. */
function fight(z: Zone, p: Fighter, foe: Point | undefined, near = moves[p.calling].hold) {
  const d = foe ? distance(p, foe) : 0,
    walk = foe && d > near ? 1 / d : 0;
  let due = false;
  for (const m of z.mobs.values()) due ||= m.warn > z.t && m.warn - z.t <= 6 && z.visible(m) && nearer(m, p, 13);
  p.input = {
    x: walk * ((foe?.x ?? 0) - p.x),
    z: walk * ((foe?.z ?? 0) - p.z),
    keys: due ? key.slash : !foe ? 0 : p.craft ? written(z, p, foe) : z.t >= p.cast ? key.cast : 0,
  };
  p.lastInput = z.t;
}
/** Seconds to empty a camp, from ten metres outside it. */
export function clear(calling: Calling, pair: [Family, Family], camp: number, from: number, grown: boolean, preview = false, four = true) {
  const z = new Zone('shore', 'clear', preview),
    p = z.join('me', fighter(calling, pair, grown, four), offset(camps[camp], from, 10));
  for (let i = 0; i < 90 * HZ; i++) {
    let foe: Mob | undefined;
    for (const m of z.mobs.values())
      if (m.kind !== 'dummy' && nearer(m.home, camps[camp], 8) && z.visible(m) && (!foe || distance(m, p) < distance(foe, p))) foe = m;
    if (preview && p.dead) return 90;
    if (i > HZ && !foe) {
      // A hidden pair still counts until we enter its clearing and fight it.
      if (!z.grounds || ![...z.mobs.values()].some(m => m.hp && z.grounds?.nests.get(m.id) === camp))
        return i / HZ;
    }
    fight(z, p, foe ?? camps[camp]);
    z.step();
  }
  return 90;
}
export function guardian(calling: Calling, pair: [Family, Family], stage: number, grown: boolean, preview = false, four = true, whole = false) {
  const r = new Encounter(
    {
      id: randomUUID(),
      seed: 4,
      v: 1,
      kind: stage < 2 ? 'kiln' : 'palace',
      step: stage < 2 ? stage : stage - 2,
      hard: false,
      members: ['me'],
      expires: Date.now() + 86400000,
    },
    0,
    [],
    preview,
  );
  const z = r.zone,
    p = z.join('me', fighter(calling, pair, grown, four, whole), { x: 0, z: 33 });
  while (z.t < 240 * HZ && !r.won && !p.dead) {
    const v = r.view(),
      boss = r.enemies.find((e) => e.hp > 0 && v.hint.includes(e.name)) ?? r.enemies.find((e) => e.hp > 0)!;
    const left = v.shield ? v.marks.filter((m) => !m.done) : [];
    if (v.choice) r.choose(p, 'boat');
    const next = left[0];
    fight(z, p, next ?? boss, next ? 0.45 : undefined);
    // The bell only opens to a blow by hand, struck next to the anchor.
    if (v.shield && p.input.keys === key.cast) p.input.keys = 0;
    if (stage === 2 && v.shield && v.marks[0].done && next && distance(p, next) <= 0.45) p.input.keys = key.slash;
    z.step();
  }
  return { won: r.won, seconds: z.t / HZ };
}
export const pairs: [Family, Family][] = [
  ['slash', 'crush'],
  ['slash', 'pierce'],
  ['pierce', 'crush'],
];
export const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;

/** How long somebody of this calling takes for a camp, against a swordsman in the same gear. `four`: under the rules that come
 * with the four slots. */
export function camping(calling: Calling, grown: boolean, four: boolean) {
  const field = (c: Calling) =>
    mean(pairs.flatMap((pair) => [0, 1, 2, 3, 4, 5, 6, 7].flatMap((camp) => [0, 1, 2, 3, 4, 5].map((from) => clear(c, pair, camp, from, grown, false, four)))));
  return field(calling) / field('sword');
}
/** And for each of the guardians. `whole`: with all of his skills, against a swordsman with one. */
export function guarding(calling: Calling, grown: boolean, four: boolean, whole = false) {
  const boss = (c: Calling, whole = false) =>
    [0, 1, 2, 3, 4].map((stage) =>
      mean(
        pairs.map((pair) => {
          const { won, seconds } = guardian(c, pair, stage, grown, false, four, whole);
          expect(won, c + ' ' + stage + ' ' + pair).toBe(true);
          return seconds;
        }),
      ),
    );
  const [mine, theirs] = [boss(calling, whole), boss('sword')];
  return { ratios: mine.map((x, i) => x / theirs[i]), mine, theirs };
}
