/** What the region does with the skills of a swordsman: Xuyên Vân, Kiếm Luân, Vạn Kiếm Quy Tông and Nhất Thiểm. Every number is in
 * sword.ts. */
import { MYRIAD, WHEEL } from '../../game/config';
import { current } from '../build';
import { frames } from '../frames';
import { isDown } from '../moves';
import { blowOf, HZ } from '../protocol';
import { drawIn } from '../reactions';
import { distance, move, offset, toward, type Point } from '../shore';
import type { Skill } from '../skills';
import type { Mob, Zone } from '../zone';
import { along, begin, here, sign, strike, strip } from './common';
import type { Adept, Rules } from './rules';
import { spot } from './spot';
import { flash, full, handOf, headed, heat, intent, moon, myriad, opening, pace, pass, past, skills, stages, ways, wheel } from './sword';

const upTo = (n: number) => Math.min(full, Math.max(0, n));
const warm = (z: Zone, p: Adept, much: number) => (p.craft.heat = upTo(p.craft.heat + much * z.gathers(p)));
/** In a match R is always the wheel, so nobody comes to his full intent there. */
const resolve = (z: Zone, p: Adept, much: number) => void (z.notice || (p.craft.intent = upTo(p.craft.intent + much)));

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
      strike(z, p, 'thrust', way.began, m, pass.power);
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
  for (const m of struck) strike(z, p, 'issen', way.began, m, flash.power * (m.id === way.foe ? 1 : flash.share), { heavy: m.id === way.foe });
  if (struck.length) resolve(z, p, intent.gains.issen);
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
  if (turning.flies || at >= skills.wheel.holds[1] || ((turning.over || craft.heat <= 0) && at >= skills.wheel.holds[0])) letGo(z, p);
}
/** Every blade flies out, and whoever stands within reach is thrown down. In a match it turns on until everybody has seen that. */
function letGo(z: Zone, p: Adept) {
  const { craft } = p,
    turning = craft.wheel!;
  turning.flies ??= z.t + z.notice;
  if (z.t < turning.flies) return;
  craft.wheel = undefined;
  craft.closed = z.t + skills.wheel.close.takes;
  const struck = z.targets(p, wheel.out);
  blades(z, p, struck, wheel.close, [0, 1]);
  for (const m of struck) z.topple(m);
  if (struck.length) resolve(z, p, intent.gains.wheel * Math.min(3, struck.length));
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
      if ((i + beat) % 2 === 0) strike(z, p, 'myriad', rain.began, m, myriad.drop);
    });
    return;
  }
  for (const m of z.targets(p, myriad.radius, rain.at)) {
    strike(z, p, 'myriad', rain.began, m, myriad.fall, { heavy: true });
    z.topple(m);
  }
  z.spent(p);
  p.craft.rain = undefined;
}

/** Says how far the moon has come: where it hangs, and which way he looked when he cut it. */
function tellMoon(z: Zone, p: Adept, stage: number) {
  const { began, at, face } = p.craft.moon!;
  z.act(p, 'moon', began, stage, at, offset(at, face, 1));
}
function drawMoon(z: Zone, p: Adept, skill: Skill, wish: number, steers: boolean) {
  const { at, face, foe } = spot(p, wish, steers, z.targets(p, moon.far), moon);
  begin(z, p, skill);
  p.face = face;
  p.craft.moon = { began: z.t, at, face, foe: foe?.id ?? '', over: false };
  z.act(p, 'moon', z.t, stages.moon.begins, p, at);
}
/** It takes a moment to shut, in a match as long as everybody has to see that, and nothing takes it back. */
function callMoon(z: Zone, p: Adept) {
  const hung = p.craft.moon!,
    { startup, total } = skills.moon_shut;
  hung.shuts = z.t + Math.max(startup, z.notice);
  p.craft.shut = hung.shuts + total - startup;
  tellMoon(z, p, stages.moon.called);
}
/** From where to where it cuts, across the way he looks. */
const horns = (at: Point, face: number) => [-1, 1].map((side) => offset(at, face + (side * Math.PI) / 2, moon.wide));
function hangMoon(z: Zone, p: Adept) {
  const { craft } = p,
    hung = craft.moon;
  if (!hung) return;
  const at = z.t - hung.began,
    { startup } = skills.moon;
  if (at < startup) {
    // Whoever it is for may still come nearer, and then it opens where he is.
    const foe = z.notice && at > startup - moon.settles ? undefined : z.marked(p, hung.foe);
    if (!foe || distance(p, foe) > moon.far + 1) return;
    hung.at = here(foe);
    if (distance(p, foe) > 0.3) p.face = hung.face = toward(p, foe);
  } else if (at === startup) {
    const [left, right] = horns(hung.at, hung.face);
    for (const m of along(z, p, left, right, moon.deep)) strike(z, p, 'moon', hung.began, m, moon.power, { from: p });
    z.spent(p);
    tellMoon(z, p, stages.moon.opens);
    if (hung.over) callMoon(z, p);
  } else if (z.t === hung.shuts) {
    for (const m of z.targets(p, moon.shut, hung.at)) {
      strike(z, p, 'moon', hung.began, m, moon.close);
      // Nobody in a match has a stance, only his posture.
      if (!z.notice) z.stances.wear(m, moon.wears, z.lord(m), z.t);
    }
    tellMoon(z, p, stages.moon.shuts);
    craft.moon = undefined;
  } else if (!hung.shuts && (at >= startup + moon.lasts || distance(p, hung.at) > moon.holds)) {
    tellMoon(z, p, stages.moon.fades);
    craft.moon = undefined;
  }
}

/** What his hand does for the wheel, or for a moon. It has begun in a tick that counts, so there is always at least one. */
const hand = (z: Zone, { craft: { wheel: turning, closed, shut } }: Adept) => ({
  ...(turning && { wheel: z.t - turning.began + 1 }),
  ...(!turning && closed > z.t && { closing: closed - z.t }),
  // While it only waits to be seen his hand stays as it is on the first frame.
  ...(!turning && shut > z.t && { shutting: Math.min(shut - z.t, skills.moon_shut.total) }),
});

/** Where one of his skills will strike that begins, or has begun, on that tick. */
function told(z: Zone, p: Adept, id: string, began: number) {
  const { way } = p.craft,
    from = way?.from ?? p,
    face = way?.face ?? p.face,
    lane = (metres: number, half: number) => strip(from, face, metres, half);
  if (id === 'wheel') return sign(z, 0, { shape: 'fan', ...here(from), face, reach: wheel.reach }, began + wheel.beat);
  if (id === 'moon') {
    const { at, face: across } = p.craft.moon ?? spot(p, p.face, false, z.targets(p, moon.far), moon),
      [left, right] = horns(at, across);
    return sign(z, 4, strip(left, toward(left, right), 2 * moon.wide, moon.deep), began + skills.moon.startup);
  }
  if (id === 'thrust') return sign(z, 2, lane(pass.length, pass.half), began + skills.thrust.startup, { ends: began + pass.to, run: 'on' });
  // While he winds up, whoever is open may step back out of reach and in again. The lane stays: he strikes if the other one is there
  // when he sets off.
  const foe = way ? undefined : z.targets(p, Infinity).find((m) => z.openFor(m) > 0),
    metres = way ? way.speed * (flash.to - flash.from + 1) : foe && Math.min(past(p, foe), flash.reach + flash.beyond);
  return id === 'issen' && metres ? sign(z, 3, lane(metres, flash.half), began + skills.issen.startup, { from: began + skills.issen.startup - flash.notice }) : [];
}

export const sword: Rules = {
  press(z, p, { id }) {
    const { craft } = p;
    if (id === 'moon_shut') {
      // Too early, it shuts as soon as it is there. Whoever lies on the ground has no hand free for it.
      if (craft.moon && !craft.moon.shuts && !isDown(p.anim)) {
        if (z.t - craft.moon.began < skills.moon.startup) craft.moon.over = true;
        else callMoon(z, p);
      }
      return true;
    }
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
    if (skill.id === 'moon') {
      const steers = Math.hypot(x, ahead) > 0.1;
      return drawMoon(z, p, skill, steers ? Math.atan2(x, ahead) : p.face, steers);
    }
    if (skill.id === 'thrust') {
      const steers = Math.hypot(x, ahead) > 0.1,
        face = headed(p, steers ? Math.atan2(x, ahead) : p.face, steers, z.targets(p, pass.length + 1));
      return setOff(z, p, skill, 'thrust', face, pass.length);
    }
    const foe = skill.id === 'issen' ? opening(p, z.targets(p, flash.reach), (m) => z.openFor(m) > 0) : undefined;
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
    hangMoon(z, p);
    rainDown(z, p);
    if (p.combat <= z.t && !craft.wheel) craft.heat = upTo(craft.heat - heat.cools);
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
    if (skill === 'moon') craft.moon = undefined;
    craft.way = craft.rain = undefined;
  },
  down(z, p) {
    const { craft } = p;
    if (craft.wheel) z.act(p, 'wheel', craft.wheel.began, stages.wheel.gone, p);
    if (craft.rain) z.of(p, 'myriad', craft.rain.began, z.emit('broken', p));
    craft.way = craft.rain = craft.wheel = undefined;
    // It hangs there without him, but not for the dead.
    if (!p.dead) return;
    if (craft.moon) tellMoon(z, p, stages.moon.fades);
    craft.moon = undefined;
    craft.heat = craft.intent = 0;
  },
  left(_z, { craft }) {
    craft.way = craft.rain = craft.wheel = craft.moon = undefined;
    craft.closed = craft.shut = 0;
  },
  landed(z, p, _m, hit) {
    const { craft } = p,
      { gains } = heat,
      { family } = hit;
    // A wheel does not feed itself.
    if (hit.own === 'wheel') return;
    const much = hit.own ? gains.skill : family ? gains.blade : p.combo === 3 ? gains.last : gains.cut;
    warm(z, p, much * (craft.warmed === z.t ? heat.more : 1));
    craft.warmed = z.t;
  },
  answered(z, p, how) {
    warm(z, p, heat.gains.answer);
    resolve(z, p, intent.gains[how]);
  },
  felled: (z, p, lord) => resolve(z, p, lord ? intent.gains.lord : intent.gains.kill),
  signs(z, p, held) {
    const { way, wheel: turning, moon: hung } = p.craft,
      id = way?.skill ?? held?.skill,
      began = way?.began ?? held?.began ?? 0,
      moons = !hung ? [] : hung.shuts ? sign(z, 5, { shape: 'fan', ...hung.at, face: hung.face, reach: moon.shut }, hung.shuts) : told(z, p, 'moon', hung.began);
    if (turning) {
      const { began: opened, flies } = turning,
        first = opened + wheel.beat;
      return [
        ...(z.t < first ? sign(z, 0, { shape: 'fan', ...here(p), face: p.face, reach: wheel.reach }, first) : []),
        ...(flies ? sign(z, 1, { shape: 'fan', ...here(p), face: p.face, reach: wheel.out }, flies) : []),
        ...(id && id !== 'wheel' ? told(z, p, id, began) : []),
        ...moons,
      ];
    }
    return [...(id ? told(z, p, id, began) : []), ...moons];
  },
  seen(z, p) {
    const { craft } = p,
      open = z.opened(p);
    return {
      heat: Math.floor(craft.heat),
      intent: Math.floor(craft.intent),
      ...hand(z, p),
      ...(open.length && { open }),
      ...(craft.moon && { moon: Math.max(1, craft.moon.began + skills.moon.startup + moon.lasts - z.t) }),
    };
  },
  pose(z, p) {
    return p.anim === 'idle' || p.anim === 'run' ? handOf(hand(z, p), z.t) : undefined;
  },
};
