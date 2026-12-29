/** What the region does with the skills of a swordsman: Xuyên Vân, Kiếm Luân, Vạn Kiếm Quy Tông and Nhất Thiểm. Every number is in
 * sword.ts. */
import { MYRIAD, SLASH, WHEEL } from '../../game/config';
import { current } from '../build';
import { frames } from '../frames';
import { blowOf, HZ } from '../protocol';
import { drawIn } from '../reactions';
import { distance, move, offset, toward, type Point } from '../shore';
import type { Skill } from '../skills';
import type { Mob, Zone } from '../zone';
import type { Adept, Rules } from './rules';
import { flash, full, handOf, headed, heat, intent, myriad, opening, pace, pass, past, skills, stages, ways, wheel } from './sword';

const here = ({ x, z }: Point) => ({ x, z });
const upTo = (n: number) => Math.min(full, Math.max(0, n));
const warm = (p: Adept, much: number) => (p.craft.heat = upTo(p.craft.heat + much));
const resolve = (p: Adept, much: number) => (p.craft.intent = upTo(p.craft.intent + much));

/** So many first cuts at once. A breath kept after a dodge makes it stronger, as it does a cut. */
function strike(z: Zone, p: Adept, own: string, m: Mob, cuts: number, heavy = false) {
  const blow = (power: number) => ((SLASH.damage * cuts * power) / 100) * (p.still > z.t ? 1.25 : 1),
    hit = z.hit(m, p, z.weighed(p, blow(p.stats.power), blow(p.stats.plain)), undefined, false, undefined, heavy);
  if (hit) Object.assign(hit, { own, began: (p.craft.way ?? p.craft.rain)?.began });
}
/** He begins, and until `sure` it can still come to nothing. He gets out of it neither by a guard nor by a dash before its time. */
function begin(z: Zone, p: Adept, { id, slot, move: own }: Skill) {
  const { t } = z;
  p.refused = undefined;
  p.truce = 0;
  p.rebated = 0;
  if (own.cooldown) z.rest(p, slot, t + own.cooldown);
  p.doing = { skill: id, slot, began: t, until: t + own.sure! };
  z.animate(p, id, own.total);
  p.free = t + (own.cancelFrom ?? own.total);
}
/** Whoever stands in a strip along the way that he has gone. */
function along(z: Zone, p: Adept, from: Point, to: Point, half: number) {
  const face = toward(from, to),
    far = distance(from, to);
  if (far < 0.01) return [];
  return z.targets(p, far + 2, from).filter((m) => {
    const d = distance(from, m),
      off = toward(from, m) - face,
      ahead = d * Math.cos(off),
      body = m.kind === 'gate' ? 1.6 : m.kind === 'warden' ? 0.8 : 0.35;
    return ahead > -body && ahead < far + body && Math.abs(d * Math.sin(off)) < half + body;
  });
}

function setOff(z: Zone, p: Adept, skill: Skill, id: keyof typeof ways, face: number, metres: number, foe = '') {
  begin(z, p, skill);
  p.face = face;
  p.craft.way = { skill: id, began: z.t, from: here(p), face, speed: pace(id, metres), foe, met: new Set() };
  z.act(p, id, z.t, stages[id].begins, p, offset(p, face, metres));
}
/** One tick of the way he is on. */
function go(z: Zone, p: Adept) {
  const { way } = p.craft;
  if (!way || p.anim !== way.skill) return false;
  const { from, to } = ways[way.skill],
    at = z.t - way.began;
  if (at < from || at > to) return true;
  if (at === from) z.act(p, way.skill, way.began, stages[way.skill].leaves, p, offset(p, way.face, way.speed * (to - from + 1)));
  if (at === from && way.skill === 'issen') p.immune = Math.max(p.immune, way.began + to + 1);
  move(p, Math.sin(way.face), Math.cos(way.face), way.speed, z.area, z.winter, z.iceOpen || p.hero.quests.includes('lake'));
  if (way.skill === 'thrust' && at >= skills.thrust.startup)
    for (const m of along(z, p, way.from, p, pass.half)) {
      if (way.met.has(m.id)) continue;
      way.met.add(m.id);
      strike(z, p, 'thrust', m, pass.power);
      z.act(p, 'thrust', way.began, stages.thrust.meets, m, offset(m, way.face, 1));
    }
  if (at === to) {
    z.act(p, way.skill, way.began, stages[way.skill].arrives, way.from, p);
    if (way.skill === 'thrust') z.spent(p);
  }
  return true;
}

/** The guard has clicked home, and the cut opens along the whole way. */
function opens(z: Zone, p: Adept) {
  const { way } = p.craft;
  if (way?.skill !== 'issen' || z.t - way.began !== skills.issen.startup) return;
  const struck = along(z, p, way.from, p, flash.half);
  for (const m of struck) strike(z, p, 'issen', m, flash.power * (m.id === way.foe ? 1 : flash.share), m.id === way.foe);
  if (struck.length) resolve(p, intent.gains.issen);
  z.spent(p);
  z.act(p, 'issen', way.began, stages.issen.opens, way.from, p);
}

function openWheel(z: Zone, p: Adept) {
  const { craft } = p;
  craft.wheel = { began: z.t, over: false };
  craft.closed = 0;
  p.refused = undefined;
  p.truce = 0;
  p.castUntil = -1;
  z.act(p, 'wheel', z.t, stages.wheel.begins, p);
}
/** What the two blades that turn in it do together, `share` of one throw of each. */
function blades(z: Zone, p: Adept, foes: Mob[], share: number, each: readonly number[]) {
  const pair = current(p.hero).pair;
  for (const m of foes)
    for (const i of each) {
      const hit = z.land(m, p, { family: pair[i], power: z.charge(p, pair[i], i).power * share }, false);
      // Letting go of it is a blow of its own.
      if (hit) Object.assign(hit, { own: 'wheel', began: p.craft.wheel?.began });
    }
}
function turnWheel(z: Zone, p: Adept) {
  const { craft } = p,
    turning = craft.wheel;
  if (!turning) return;
  const at = z.t - turning.began;
  craft.heat = upTo(craft.heat - heat.burns);
  for (const m of z.targets(p, WHEEL.draw))
    if (distance(p, m) > wheel.reach * 0.7) drawIn(m, p, WHEEL.pull / HZ, z.area, z.winter, z.iceOpen);
  if (at && at % wheel.beat === 0) {
    // Each of the two has every second beat, with the strength of both.
    const foes = z.targets(p, wheel.reach).filter((m) => m.kind !== 'gate' || at % (wheel.beat * 5) === 0);
    blades(z, p, foes, wheel.power * 2, [(at / wheel.beat) % 2]);
    // Whoever comes near later has to see it as well.
    if (at % (wheel.beat * 3) === 0) z.act(p, 'wheel', turning.began, stages.wheel.turns, p);
  }
  if (at >= skills.wheel.holds[1] || ((turning.over || craft.heat <= 0) && at >= skills.wheel.holds[0])) letGo(z, p);
}
/** Every blade flies out, and whoever stands within reach is thrown down. */
function letGo(z: Zone, p: Adept) {
  const { craft } = p,
    turning = craft.wheel!;
  craft.wheel = undefined;
  craft.closed = z.t + skills.wheel.close.takes;
  const struck = z.targets(p, wheel.out);
  blades(z, p, struck, wheel.close, [0, 1]);
  for (const m of struck) z.topple(m);
  if (struck.length) resolve(p, intent.gains.wheel * Math.min(3, struck.length));
  z.act(p, 'wheel', turning.began, stages.wheel.flies, p);
}

/** Where the swords come down: on the greatest of those he can see, and with him if that one is gone. */
function callAll(z: Zone, p: Adept, skill: Skill) {
  const foes = z.targets(p, myriad.aims),
    foe = foes.reduce<Mob | undefined>((best, m) => (!best || m.max > best.max ? m : best), undefined);
  begin(z, p, skill);
  if (foe) p.face = toward(p, foe);
  const at = here(foe ?? offset(p, p.face, myriad.ahead));
  p.craft.rain = { began: z.t, at, foe: foe?.id ?? '' };
  z.act(p, 'myriad', z.t, stages.myriad.begins, p, at);
}
const { hits: beats } = skills.myriad.marks,
  falls = beats.at(-1)!;
const { rises, gathers, hangs } = stages.myriad;
/** In which frame it gets to which stage. */
const turns = new Map<number, number>([[skills.myriad.sure, rises], [frames(MYRIAD.gathers), gathers], [myriad.settles, hangs], [falls, stages.myriad.falls]]);
function rainDown(z: Zone, p: Adept) {
  const { rain } = p.craft;
  if (!rain) return;
  const at = z.t - rain.began,
    foe = z.mobs.get(rain.foe);
  // His intent is spent as soon as nothing can take this from him any more.
  if (at === skills.myriad.sure) p.craft.intent = 0;
  if (at <= myriad.settles && foe && z.plain(foe) && distance(p, foe) < 15) rain.at = here(foe);
  const stage = turns.get(at);
  if (stage) z.act(p, 'myriad', rain.began, stage, p, rain.at);
  const beat = beats.indexOf(at);
  if (beat < 0) return;
  if (at < falls) {
    // Every sword needs its time to come round again, so everybody is struck on every second beat.
    z.targets(p, myriad.reach, rain.at).forEach((m, i) => {
      if ((i + beat) % 2 === 0) strike(z, p, 'myriad', m, myriad.drop);
    });
    return;
  }
  for (const m of z.targets(p, myriad.radius, rain.at)) {
    strike(z, p, 'myriad', m, myriad.fall, true);
    z.topple(m);
  }
  z.spent(p);
  p.craft.rain = undefined;
}

/** What his hand does for the wheel. It has begun in a tick that counts, so there is always at least one. */
const hand = (z: Zone, { craft: { wheel: turning, closed } }: Adept) => ({
  ...(turning && { wheel: z.t - turning.began + 1 }),
  ...(!turning && closed > z.t && { closing: closed - z.t }),
});

export const sword: Rules = {
  press(z, p, { id }) {
    const { craft } = p;
    if (id !== 'wheel') return false;
    if (craft.wheel) {
      // Too early, it waits for the first moment in which he can let go.
      if (z.t - craft.wheel.began < skills.wheel.holds[0]) craft.wheel.over = true;
      else letGo(z, p);
      return true;
    }
    // He can begin it in the middle of a cut, but not while anything else holds him.
    if (craft.heat < heat.ready || (p.until > z.t && !blowOf(p.anim))) return false;
    openWheel(z, p);
    return true;
  },
  use(z, p, skill) {
    const { craft } = p,
      { x, z: ahead } = p.input;
    if (skill.id === 'thrust') {
      const steers = Math.hypot(x, ahead) > 0.1,
        face = headed(p, steers ? Math.atan2(x, ahead) : p.face, steers, z.targets(p, pass.length + 1));
      return setOff(z, p, skill, 'thrust', face, pass.length);
    }
    const foe = skill.id === 'issen' ? opening(p, z.targets(p, flash.reach), (m) => z.plain(m) && z.stances.open(m, z.t) > 0) : undefined;
    if (foe) return setOff(z, p, skill, 'issen', toward(p, foe), past(p, foe), foe.id);
    if (skill.id === 'wheel' && craft.heat >= heat.ready) return openWheel(z, p);
    if (skill.id === 'myriad') return callAll(z, p, skill);
    z.refuse(p, skill, true);
  },
  step(z, p) {
    const { craft } = p;
    if (craft.way && p.until <= z.t) craft.way = undefined;
    turnWheel(z, p);
    opens(z, p);
    rainDown(z, p);
    if (p.combat <= z.t && !craft.wheel) warm(p, -heat.cools);
  },
  carry: go,
  taken: (z, p, damage) => {
    const { rain } = p.craft;
    return rain && z.t - rain.began >= skills.myriad.sure ? Math.max(1, Math.round(damage * myriad.shelter)) : damage;
  },
  firm(z, p) {
    const { way, rain } = p.craft;
    if (rain) return z.t - rain.began >= skills.myriad.sure;
    if (!way) return false;
    const at = z.t - way.began;
    return way.skill === 'issen' || (at >= skills.thrust.sure && at <= pass.to);
  },
  broken(_z, p, skill) {
    const { craft } = p;
    if (skill === 'myriad') craft.intent /= 2;
    craft.way = craft.rain = undefined;
  },
  down(z, p) {
    const { craft } = p;
    if (craft.wheel) z.act(p, 'wheel', craft.wheel.began, stages.wheel.gone, p);
    if (craft.rain) z.of(p, 'myriad', craft.rain.began, z.emit('broken', p));
    craft.way = craft.rain = craft.wheel = undefined;
    if (p.dead) craft.heat = craft.intent = 0;
  },
  landed(z, p, _m, hit) {
    const { craft } = p,
      { gains } = heat,
      { family } = hit;
    // A wheel does not feed itself.
    if (hit.own === 'wheel') return;
    const much = hit.own ? gains.skill : family ? gains.blade : p.combo === 3 ? gains.last : gains.cut;
    warm(p, much * (craft.warmed === z.t ? heat.more : 1));
    craft.warmed = z.t;
  },
  answered(_z, p, how) {
    warm(p, heat.gains.answer);
    resolve(p, intent.gains[how]);
  },
  felled: (_z, p, lord) => void resolve(p, lord ? intent.gains.lord : intent.gains.kill),
  seen(z, p) {
    const { craft } = p,
      open: [string, number][] = [];
    for (const m of z.mobs.values()) {
      const left = z.stances.open(m, z.t);
      if (left && z.plain(m) && distance(p, m) < 24) open.push([m.id, left]);
    }
    return {
      heat: Math.floor(craft.heat),
      intent: Math.floor(craft.intent),
      ...hand(z, p),
      ...(open.length && { open }),
    };
  },
  pose(z, p) {
    return p.anim === 'idle' || p.anim === 'run' ? handOf(hand(z, p), z.t) : undefined;
  },
};
