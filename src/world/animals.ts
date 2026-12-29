import type { Hero, Area } from './build';
import type { Site } from './journey';
import { distance, marks, trails, places, camps, type Point } from './shore';
import { requireRule } from './rules';
import { type Saying, say, spot, takes, thing } from './say';
import { deposits, total, use } from './workshop';
import type { Signal } from './protocol';
export const stable = { horse: 'Ngựa đường trúc', deer: 'Hươu tuyết', bird: 'Chim đèn', fox: 'Cáo trúc' } as const;
export type Mount = 'horse' | 'deer';
export type Pet = 'bird' | 'fox';
export type Stable = {
  owned: (Mount | Pet)[];
  mount?: Mount;
  pet?: Pet;
  footsteps: boolean;
  visits: Record<Mount, string[]>;
  trips: Record<Pet, number>;
  hideOthers: boolean;
  rare: boolean;
};
export const newStable = (): Stable => ({
  owned: [],
  visits: { horse: [], deer: [] },
  trips: { bird: 0, fox: 0 },
  hideOthers: false,
  rare: false,
  footsteps: false,
});
export function animals(h: Hero) {
  const j = h.journey;
  return j?.active && j.features.includes('pets') ? j.stable : undefined;
}
export const levels = (kind: Mount | Pet) => (kind === 'bird' || kind === 'fox' ? [5, 20, 60] : [3, 9, 18]);
export const ticksFor = (b: Stable, k: Mount | Pet) => (k === 'bird' || k === 'fox' ? b.trips[k] : b.visits[k].length);
export const grade = (b: Stable, k: Mount | Pet) => levels(k).filter((n) => ticksFor(b, k) >= n).length;
/** How far a pet notices things. Practice widens it a little. It only tells what the map or the owner's book shows. */
export const tipRange = (b: Stable, k: Pet) => (k === 'bird' ? 18 + 3 * grade(b, k) : 50 + 4 * grade(b, k));
const wanting = { horse: 'refusals.petHorse', deer: 'refusals.petDeer', bird: 'refusals.petBird', fox: 'refusals.petFox' } as const;
/** What has to be done before it comes along. */
export const hint = (kind: Mount | Pet) => say(wanting[kind]);
const roads = { shore: trails('shore', false), lake: trails('lake', false), winter: trails('lake', true) };
export function onRoad(p: Point, area: Area, winter: boolean) {
  if ((area === 'lake' && Math.abs(p.z + 15) < 10) || (area === 'shore' && distance(p, places.bridge) < 6)) return false;
  const paths = roads[area === 'shore' ? 'shore' : winter ? 'winter' : 'lake'];
  return paths.some((path) =>
    path.some((a, i) => {
      if (!i) return false;
      const b = path[i - 1],
        x = b.x - a.x,
        z = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z || 1)));
      return Math.hypot(p.x - a.x - x * t, p.z - a.z - z * t) <= 5;
    }),
  );
}
export function waypoint(p: Point, area: Area) {
  const list = marks(area);
  return Object.keys(list).find((id) => distance(p, list[id]) <= 5);
}
/** Whether the first half of its hint is done. The other half is to be where it waits. */
export function tame(h: Hero, kind: Mount | Pet) {
  const { story: s, bench } = h.journey!;
  if (kind === 'horse') return s.choices.length >= 3;
  if (kind === 'deer') return s.side.includes(3) && !!bench && total(bench, 'reins') > 0;
  return kind === 'bird' ? s.choices.length >= 4 : s.side.includes(1);
}
export function keep(h: Hero, p: Site, arg: string): Saying {
  const j = h.journey!,
    b = j.stable!;
  const near = (area: Area, id: string) => area === p.area && distance(p, marks(area)[id]) <= 6;
  if (arg === 'hide') {
    b.hideOthers = !b.hideOthers;
    return say(b.hideOthers ? 'receipts.othersHidden' : 'receipts.othersShown');
  }
  if (arg === 'trail') {
    requireRule(tame(h, 'horse') && near('shore', 'bridge') && !b.footsteps, 'refusals.petsTrail');
    b.footsteps = true;
    return say('receipts.hoofprints');
  }
  if (arg === 'rare') {
    requireRule(grade(b, 'bird') >= 2, 'refusals.petsTravel');
    b.rare = !b.rare;
    return say(b.rare ? 'receipts.rareFirst' : 'receipts.nearFirst');
  }
  if (arg === 'dismiss' || arg === 'rest') {
    requireRule(near('shore', 'dock'), 'refusals.petsAtDock');
    if (arg === 'dismiss') delete b.pet;
    else delete b.mount;
    return say('receipts.stabled');
  }
  requireRule(Object.hasOwn(stable, arg), 'refusals.petUnknown');
  const kind = arg as Mount | Pet,
    won = !b.owned.includes(kind);
  if (!b.owned.includes(kind)) {
    if (kind === 'horse') requireRule(b.footsteps && tame(h, kind) && near('shore', 'ferry'), wanting.horse);
    if (kind === 'deer') {
      requireRule(tame(h, kind) && near('lake', 'shrine'), wanting.deer);
      use(j.bench!, 'reins', 1);
    }
    if (kind === 'bird') requireRule(tame(h, kind) && near('lake', 'shrine'), wanting.bird);
    if (kind === 'fox') requireRule(tame(h, kind) && near('shore', 'bridge'), wanting.fox);
    b.owned.push(kind);
  } else requireRule(near('shore', 'dock'), 'refusals.petsAtDock');
  if (kind === 'horse' || kind === 'deer') b.mount = kind;
  else b.pet = kind;
  const note = say('receipts.companion', { companion: thing(kind) });
  return won && kind === 'deer' ? takes(note, { reins: 1 }) : note;
}
export type AnimalRow = [id: string, mount: Mount | null, pet: Pet | null, rank: number, color: number];
/** How long the fox remembers a call from the party, in seconds. */
export const callFor = 30;
/** `call` is the last signal of the hero's own party, and it alone. Nothing here may name anybody else. */
export function companionTip(h: Hero, p: Point, area: Area, active: number[], now: number, call?: Signal): Saying | undefined {
  const b = animals(h);
  if (!b?.pet) return;
  const far = tipRange(b, b.pet);
  if (b.pet === 'bird' && h.journey?.bench && h.journey.features.includes('jobs')) {
    const due = h.journey.bench.due;
    const candidates = deposits.flatMap((d, i) =>
      d.area === area && !(due[i] > now) && distance(p, marks(area)[d.id]) <= far ? [{ ...d, found: !!due[i] }] : [],
    );
    const first = candidates.sort(
      (a, b1) =>
        Number(b.rare) * (Number(b1.found) - Number(a.found)) ||
        distance(p, marks(area)[a.id]) - distance(p, marks(area)[b1.id]),
    )[0];
    if (first) return say(first.job ? 'tidings.birdOre' : 'tidings.birdReed', { place: spot(area, first.id) });
  }
  if (b.pet === 'fox' && call) {
    const heard = { call: call.said ?? call.text };
    if (call.area === area) return say('tidings.foxCall', { ...heard, n: Math.ceil(distance(p, call)) });
    return say(call.area === 'lake' ? 'tidings.foxCallLake' : 'tidings.foxCallShore', heard);
  }
  if (b.pet === 'fox' && area === 'shore') {
    const id = active
      .filter((i) => camps[i] && distance(p, camps[i]) < far)
      .sort((i, j) => distance(p, camps[i]) - distance(p, camps[j]))[0];
    if (id !== undefined) return say('tidings.foxCamp', { place: spot(area, 'camp' + id) });
  }
}
