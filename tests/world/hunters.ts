import { beginHunt, directHunt, watchHands } from '../../server/world/autoHunt';
import { freshHero, grant } from '../../src/world/build';
import { huntCredit, recordHunt } from '../../src/world/expedition';
import type { Fighter } from '../../src/world/hits';
import { features, unlock } from '../../src/world/journey';
import { HZ, key } from '../../src/world/protocol';
import { camps, distance, nearer, offset, origin } from '../../src/world/shore';
import { Zone, type Mob } from '../../src/world/zone';

/** Somebody who may send his sword out by itself, on a shore of his own. */
export function setup() {
  const h = freshHero('Lan');
  unlock(h, [...features], 0);
  h.linked = true;
  h.journey!.story.choices.push(0);
  const log = h.journey!.hunt!;
  log.known.push(0, 1, 5, 6);
  const z = new Zone('shore', 'a'),
    p = z.join('a', h);
  return { h, z, p, log };
}
const campOf = (m: Mob) => camps.findIndex((c) => nearer(m.home, c, 8));
/** The nearest of these that can be fought. */
function nearest(z: Zone, foes: Mob[], p: Fighter) {
  let best: Mob | undefined,
    least = Infinity;
  for (const m of foes) {
    if (!z.visible(m)) continue;
    const d = distance(m, p);
    if (d >= least) continue;
    best = m;
    least = d;
  }
  return best;
}
/** Twenty minutes on these camps with the live rules: so many hands, then so many trips, each with a hero of its own.
 * Nothing here is random, so the same people always bring home the same. A seed gives everybody another place to start
 * from, the trips another minute, and the hands up to ten seconds to look around before each camp. */
export function shift(route: number[], hands: number, trips: number, seed = 0, theirs = route) {
  let state = seed;
  const roll = (n: number) => (seed ? ((state = (1664525 * state + 1013904223) >>> 0) / 2 ** 32) * n : 0);
  const z = new Zone('shore', 'shift');
  const people = Array.from({ length: hands + trips }, (_, i) => {
    const { h } = setup();
    h.journey!.hunt!.known = [0, 1, 3, 4, 6, 7, 8];
    return z.join(String(i), h, offset(origin, roll(Math.PI * 2), roll(6)));
  });
  const from = people.map((_, i) => (i < hands ? 0 : Math.floor(roll(60 * HZ)))),
    going = people.map(() => -1),
    walked = people.map(() => 0);
  const kills = people.map(() => 0),
    ends: string[] = [];
  // So few people open no reserves, so these are the same enemies from the first tick to the last.
  const regular = [...z.mobs.values()].filter(
      (m) => ['husk', 'wisp'].includes(m.kind) && !m.child && route.includes(campOf(m)),
    ),
    homes = new Map(regular.map((m) => [m, campOf(m)]));
  const trip = 'trip:20:40:12:1:1:none:0:' + theirs.join(',');
  while (z.t < 20 * 60 * HZ) {
    for (const [i, p] of people.entries()) {
      p.lastInput = z.t;
      if (i >= hands) {
        if (z.t < from[i]) continue;
        // Whoever has come home sets out again at once.
        if (!p.trip && p.combat <= z.t) beginHunt(z, p, trip);
        directHunt(z, p);
        if (p.input.x || p.input.z) walked[i]++;
        continue;
      }
      // The map shows which camps are awake and which comes back first. A careful player goes there and guards.
      const foe = nearest(z, regular, p),
        camp = homes.get(foe ?? regular.reduce((a, m) => (m.respawn < a.respawn ? m : a)))!;
      if (going[i] !== camp) from[i] = z.t + Math.floor(roll(10 * HZ));
      going[i] = camp;
      const to = foe ?? camps[camp],
        d = distance(p, to),
        run = z.t >= from[i] && d > (foe ? 1.8 : 0.5);
      let blow = false;
      for (const m of z.mobs.values()) blow ||= m.warn > z.t && m.warn - z.t <= 6 && distance(m, p) < 6;
      p.input = {
        x: run ? (to.x - p.x) / d : 0,
        z: run ? (to.z - p.z) / d : 0,
        keys: blow ? key.slash : foe && d < 13 && p.cast <= z.t ? key.cast : 0,
      };
    }
    z.step();
    // The region looks once a second, also while nobody is on a trip.
    if (z.t % HZ === 0) watchHands(z);
    z.events.length = 0;
    if (!z.settlements.length) continue;
    const now = (z.t * 1000) / HZ;
    for (const e of z.settlements.splice(0)) {
      if (e.hunt) recordHunt(people[+e.hunt.id].hero, e.hunt, now);
      if (e.hunt?.reason) ends.push(e.hunt.reason);
      for (const [id, r] of Object.entries(e.grants)) {
        kills[+id]++;
        if (r.automatic) huntCredit(people[+id].hero, r, now, () => 1);
        else grant(people[+id].hero, r, () => 1);
      }
    }
  }
  return { kills, xp: people.map((p) => p.hero.xp), walked: walked.map((n) => n / HZ), ends };
}
/** What a hand keeps of its kills beside one trip and beside two, on the mean of three starts, and how long the trips walk. */
export function beside(route: number[]) {
  const kept = [0, 0],
    walks: number[] = [],
    ends: string[] = [],
    seeds = [1, 2, 3];
  for (const seed of seeds) {
    const [alone] = shift(route, 1, 0, seed).kills;
    for (const trips of [1, 2]) {
      const w = shift(route, 1, trips, seed);
      kept[trips - 1] += w.kills[0] / alone / seeds.length;
      walks.push(...w.walked);
      ends.push(...w.ends);
    }
  }
  return { kept, walks, ends };
}
