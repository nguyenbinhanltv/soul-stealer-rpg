/** What the region does with the skills of a master of seals: Di Trận, Đại Trận and Khai Trận. Every number is in seal.ts. */
import { array, burnt } from '../callings';
import { frameData } from '../moves';
import { current } from '../build';
import { driveOff } from '../reactions';
import { distance, toward } from '../shore';
import type { Skill } from '../skills';
import type { Mob, Ring, Zone } from '../zone';
import { along, begin, here, sign, strike } from './common';
import type { Adept, Held, Rules } from './rules';
import { between, chosen, full, gain, glide, grand, joined, lacks, landing, led, more, shines, skills, stages, star, starred, strokesOf, turned, unseal, walkable, words, isWork, type Circle, type Work } from './seal';

const cm = (n: number) => Math.round(n * 100) / 100;
/** Those that have begun to burn. One she is still drawing is none. */
const standing = (z: Zone, p: Adept): Circle[] =>
  z.drawn(p.id).filter((r) => r.beat).map((r) => ({ ...here(r), id: r.id, radius: r.radius, left: strokesOf(r.beats - r.beat, r.beats), of: r.systems.map(({ family }) => family) }));
const ringsOf = (z: Zone, p: Adept, ids: readonly number[]) => z.drawn(p.id).filter(({ id }) => ids.includes(id));
/** Says for each of these circles how far the skill has come. */
function tell(z: Zone, p: Adept, skill: Work, began: number, stage: number, circles: readonly Circle[], from?: { x: number; z: number }, to = here(p)) {
  for (const { family, ring, radius, ...at } of words(skill, circles)) z.act(p, skill, began, stage, from ?? at, to, family, { id: ring!, radius: radius! });
}

/** In a match, whoever stands where a circle has not been before has to see its next beat coming as well. */
const warns = (z: Zone, r: Ring) => void (z.notice && (r.next = Math.max(r.next, z.t + z.notice)));
/** The first frame of her way: the circle lies where she stood, and burns there for as long as it would have here. */
function changePlaces(z: Zone, p: Adept) {
  const swap = p.craft.swap!,
    [ring] = ringsOf(z, p, [swap.ring]);
  if (!ring) return;
  Object.assign(ring, swap.from);
  warns(z, ring);
}
function go(z: Zone, p: Adept) {
  const { swap } = p.craft;
  if (!swap || p.anim !== 'shift') return false;
  const at = z.t - swap.began;
  if (at < glide.from || at > glide.to) return true;
  if (at === glide.from) changePlaces(z, p);
  Object.assign(p, walkable(between(swap.from, swap.to, (at - glide.from + 1) / (glide.to - glide.from + 1)), z.ground(p)));
  const stage = at === glide.from ? stages.shift.leaves : at === glide.to ? stages.shift.arrives : 0;
  if (stage) tell(z, p, 'shift', swap.began, stage, standing(z, p).filter(({ id }) => id === swap.ring), swap.from, swap.to);
  if (at === glide.to) p.craft.swap = undefined;
  return true;
}

function dab(z: Zone, p: Adept, skill: Skill, wish: number, steers: boolean) {
  const { at, face, foe } = starred(p, wish, steers, z.targets(p, star.far), z.drawn(p.id));
  begin(z, p, skill);
  p.face = face;
  p.craft.dab = { began: z.t, at, foe: foe?.id ?? '' };
  z.act(p, 'star', z.t, shines.begins, p, at, current(p.hero).pair[0]);
}
/** It falls where he stands by then whom it is for, or at her feet if he has come that close. */
function shine(z: Zone, p: Adept) {
  const { craft } = p,
    { dab: due, driven } = craft;
  if (driven) {
    for (const id of driven.ids) {
      const m = z.mobs.get(id);
      if (m) driveOff(m, driven.from, star.push.metres / star.push.over, z.area, z.winter, z.iceOpen);
    }
    if (z.t >= driven.until) craft.driven = undefined;
  }
  if (craft.star && z.t - craft.star.began >= skills.star.startup + star.lasts) putOut(z, p);
  if (!due) return;
  const foe = z.mobs.get(due.foe);
  if (foe && z.plain(foe) && distance(p, foe) <= star.far + 1) {
    due.at = here(foe);
    if (distance(p, foe) > 0.3) p.face = toward(p, foe);
  }
  if (z.t - due.began < skills.star.startup) return;
  const close = !!foe && distance(p, foe) <= star.radius,
    at = close ? here(p) : due.at,
    family = current(p.hero).pair[0],
    struck = z.targets(p, star.radius, at);
  for (const m of struck) strike(z, p, 'star', due.began, m, star.power, { family });
  if (close) craft.driven = { ids: struck.map(({ id }) => id), from: at, until: z.t + star.push.over - 1 };
  z.spent(p);
  craft.dab = undefined;
  craft.star = { began: due.began, at, family };
  z.act(p, 'star', due.began, shines.falls, p, at, family);
}
function putOut(z: Zone, p: Adept) {
  const { star: lit } = p.craft;
  if (!lit) return;
  z.act(p, 'star', lit.began, shines.fades, lit.at, undefined, lit.family);
  p.craft.star = undefined;
}
/** Whom this circle meets on the way to the star it is joined with, besides those who stand in it. */
function onLine(z: Zone, p: Adept, r: Ring, inside: readonly Mob[]): Mob[] {
  const { star: lit } = p.craft;
  if (!lit || joined(lit.at, z.drawn(p.id)) !== r) return [];
  z.act(p, 'star', lit.began, shines.beats, r, lit.at, r.systems[0].family, r);
  return along(z, p, r, lit.at, star.half).filter((m) => !inside.includes(m));
}
/** Everybody whom it strikes at once. */
function met(z: Zone, p: Adept, r: Ring) {
  const inside = z.targets(p, r.radius, r);
  return [...inside, ...onLine(z, p, r, inside)];
}

/** Everybody in the wide circle is struck once, and from then on it beats harder. */
function widen(z: Zone, p: Adept, r: Ring, began: number) {
  r.radius = grand.radius;
  r.grown = true;
  if (r.beat === r.beats && r.next <= z.t) r.next = z.t + frameData.seal.inscribe.echo;
  r.beat = Math.min(r.beat, r.beats - grand.least);
  warns(z, r);
  const struck = met(z, p, r);
  for (const { family, power } of r.systems)
    for (const m of struck) {
      const hit = z.land(m, p, { automatic: r.automatic, family: m.kind === 'gate' ? undefined : family, power: power * grand.power }, false);
      if (hit) Object.assign(hit, { own: 'grand', began });
    }
}
/** What the beats that are left would have done, all at once, and nothing is left of the circle. */
function burst(z: Zone, p: Adept, r: Ring, began: number) {
  const from = Math.min(r.beat, r.beats - 1),
    worth = (burnt(r.beats, r.beats) - burnt(from, r.beats)) * unseal.power * (r.grown ? grand.beats : 1);
  // It cracks a locked gate if one of them would have.
  let cracks = false;
  for (let beat = from; beat < r.beats; beat++) cracks ||= beat % array.cracks === 0;
  const struck = met(z, p, r);
  for (const { family, power } of r.systems)
    for (const m of struck) {
      const hit = z.land(m, p, { automatic: r.automatic, family: m.kind === 'gate' && !cracks ? undefined : family, power: power * worth }, false);
      if (hit) Object.assign(hit, { own: 'unseal', began });
    }
  z.lift(r);
}

/** It goes on with what she has begun, if nothing has come in between. */
function workOn(z: Zone, p: Adept) {
  const { craft } = p,
    { work } = craft;
  if (!work) return;
  const at = z.t - work.began,
    stage = led(work.skill)!.find(([, frame]) => frame === at)?.[0];
  if (stage === undefined) return;
  const rings = ringsOf(z, p, work.rings),
    takes = at === skills[work.skill].startup;
  if (takes && work.skill === 'grand') {
    craft.charge = 0;
    for (const r of rings) widen(z, p, r, work.began);
  }
  tell(z, p, work.skill, work.began, stage, standing(z, p).filter(({ id }) => work.rings.includes(id)));
  if (!takes) return;
  if (work.skill === 'unseal') for (const r of rings) burst(z, p, r, work.began);
  craft.work = undefined;
}

/** Where her circles will strike: what she has begun, or winds up, with them, and every beat, even one that this would forestall. She
 * may be stopped, and then it comes after all. */
function told(z: Zone, p: Adept, held?: Held) {
  const doing = p.craft.work ?? held,
    lands = doing && isWork(doing.skill) && doing.skill !== 'shift' ? doing.began + skills[doing.skill].startup : Infinity;
  return z.drawn(p.id).flatMap((r) => {
    const i = r.turn ?? 0,
      disc = { shape: 'fan' as const, ...here(r), face: 0, reach: r.radius };
    return [
      ...(r.beat < r.beats ? sign(z, i, disc, r.next, { from: r.next - (r.beat ? frameData.seal.inscribe.echo : z.notice) }) : []),
      ...(lands < Infinity ? sign(z, 2 + i, disc, lands) : []),
      ...(doing?.skill === 'grand' ? sign(z, 4 + i, { ...disc, shape: 'band', reach: (grand.radius + r.radius) / 2, width: grand.radius - r.radius }, lands) : []),
    ];
  });
}

export const seal: Rules = {
  use(z, p, skill) {
    const { craft } = p,
      { id } = skill,
      { x, z: ahead } = p.input,
      ground = z.ground(p);
    if (id === 'star') {
      const steers = Math.hypot(x, ahead) > 0.1;
      return dab(z, p, skill, steers ? Math.atan2(x, ahead) : p.face, steers);
    }
    if (!isWork(id) || lacks(id, { craft, place: { at: p, ground } })) return z.refuse(p, skill, true);
    const wish = Math.hypot(x, ahead) > 0.1 ? Math.atan2(x, ahead) : p.face,
      circles = chosen(id, p, wish, craft.circles, ground),
      ids = circles.map((c) => c.id);
    begin(z, p, skill);
    p.face = turned(p, wish, circles);
    // None of them goes out before it has had its effect.
    for (const r of ringsOf(z, p, ids)) r.held = z.t + skill.move.startup;
    if (id === 'shift') craft.swap = { began: z.t, ring: ids[0], from: here(p), to: landing(p, circles[0], ground)! };
    else craft.work = { skill: id, began: z.t, rings: ids };
    tell(z, p, id, z.t, 0, circles, craft.swap?.from, craft.swap?.to);
  },
  step(z, p) {
    const { craft } = p;
    craft.circles = standing(z, p);
    workOn(z, p);
    shine(z, p);
  },
  beats: onLine,
  carry: go,
  // She does not come to a halt half way.
  busy: (z, p) => gliding(z, p),
  firm: (z, p) => gliding(z, p),
  broken(z, p, skill) {
    const { craft } = p;
    if (skill === 'grand') craft.charge /= 2;
    if (skill === 'star') craft.dab = undefined;
    letBe(z, p);
  },
  down(z, p) {
    letBe(z, p);
    p.craft.dab = undefined;
    if (!p.dead) return;
    putOut(z, p);
    p.craft.charge = 0;
  },
  left(z, p) {
    letBe(z, p);
    p.craft.dab = p.craft.star = p.craft.driven = undefined;
  },
  landed(z, p, _m, { family, own }) {
    const { craft } = p;
    // What it has charged does not charge it again.
    if (own || !family) return;
    craft.charge = Math.min(full, craft.charge + gain * z.gathers(p) * (craft.fed === z.t ? more : 1));
    craft.fed = z.t;
  },
  signs: told,
  seen(z, p) {
    const circles = standing(z, p).map((c) => ({ ...c, x: cm(c.x), z: cm(c.z) }));
    const { star: lit } = p.craft;
    return {
      charge: Math.floor(p.craft.charge),
      ...(circles.length && { circles }),
      ...(lit && { star: { x: cm(lit.at.x), z: cm(lit.at.z), left: lit.began + skills.star.startup + star.lasts - z.t } }),
    };
  },
};
function gliding(z: Zone, { craft: { swap } }: Adept) {
  return !!swap && z.t - swap.began >= glide.from && z.t - swap.began <= glide.to;
}
/** Nothing comes of it any more, and her circles go on as if she had not begun. */
function letBe(z: Zone, p: Adept) {
  p.craft.swap = p.craft.work = undefined;
  for (const r of z.drawn(p.id)) r.held = undefined;
}
