/** What the region does with the skills of a fist fighter: Hộ Thể, Địa Chấn and Liên Hoàn. Every number is in fist.ts. */
import { current } from '../build';
import { driveOff } from '../reactions';
import { HZ } from '../protocol';
import { distance, offset, toward } from '../shore';
import type { Skill } from '../skills';
import type { Mob, Zone } from '../zone';
import { along, begin, here, sign, strike, strip } from './common';
import { shown, type Stroke } from '../lords';
import type { Adept, Rules } from './rules';
import {
  beat, behind, thunder, chain, faced, familyOf, full, gains, handOf, isChain, lacks, lastsFor, looks, more, out, quake, skills, spans, stages, ward,
  type Chain, type Seen,
} from './fist';

const systemOf = (p: Adept, skill: string) => familyOf(skill, current(p.hero).pair);
/** Turns him to whoever this skill is for, unless he steers away from there. */
function turnTo(z: Zone, p: Adept, id: string) {
  const { x, z: ahead } = p.input,
    steers = Math.hypot(x, ahead) > 0.1,
    far = looks(id);
  return (p.face = faced(p, steers ? Math.atan2(x, ahead) : p.face, steers, z.targets(p, far), far));
}
/** Whoever stands so far in front of him, and so wide to either side. */
const before = (z: Zone, p: Adept, reach: number, half: number) =>
  z.targets(p, reach).filter((m) => distance(p, m) < 0.3 || Math.cos(toward(p, m) - p.face) > Math.cos(half));

/** What the region says of a ward: how it stands, by the blows it has taken. */
function tell(z: Zone, p: Adept, stage: number) {
  z.act(p, 'ward', p.craft.ward!.began, stage, p, undefined, systemOf(p, 'ward'));
}
function raise(z: Zone, p: Adept, skill: Skill) {
  begin(z, p, skill);
  turnTo(z, p, 'ward');
  p.craft.ward = { began: z.t, notches: 0, over: false };
  tell(z, p, stages.ward.begins);
}
/** For how many ticks it has stood, what it has taken, and in a match how long it does in all. */
function standing(z: Zone, { began, notches }: NonNullable<Adept['craft']['ward']>): NonNullable<Seen['ward']> {
  const since = z.t - began + 1;
  return z.notice ? [since, notches, lastsFor(notches, true)] : [since, notches];
}
/** It is gone, with all it has taken. */
function lose(z: Zone, p: Adept) {
  if (!p.craft.ward) return;
  tell(z, p, stages.ward.gone);
  p.craft.ward = undefined;
}
/** He is not on his way to the ground, and stands behind it already. */
const mayLetGo = (z: Zone, p: Adept) =>
  z.t - p.craft.ward!.began >= skills.ward.startup && (p.until <= z.t || behind(p.anim));
function letGo(z: Zone, p: Adept) {
  const { notches } = p.craft.ward!;
  p.craft.ward = undefined;
  begin(z, p, { id: 'ward_out', slot: 'e', move: skills.ward_out });
  turnTo(z, p, 'ward_out');
  p.craft.out = { began: z.t, notches, asked: notches < ward.most };
  z.act(p, 'ward_out', z.t, stages.ward_out.begins, p, offset(p, p.face, out.reach[notches]), systemOf(p, 'ward_out'));
}
function hold(z: Zone, p: Adept) {
  const raised = p.craft.ward;
  if (!raised) return;
  const at = z.t - raised.began,
    stands = at - skills.ward.startup;
  // In a match he has to wind up for letting go of it, and it stands until then.
  if (p.anim === 'dash' || p.mounted || (at >= lastsFor(raised.notches, !!z.notice) && !(z.notice && raised.over))) lose(z, p);
  else if (raised.over && !z.notice && mayLetGo(z, p)) letGo(z, p);
  else if (stands >= 0 && stands % beat === 0) tell(z, p, stands ? stages.ward.still + raised.notches : stages.ward.stands);
}
/** All that the ward has taken goes out in front of him. */
function burstOut(z: Zone, p: Adept) {
  const { out: going } = p.craft;
  if (!going || z.t - going.began !== skills.ward_out.startup) return;
  const { began, notches, asked } = going,
    family = systemOf(p, 'ward_out');
  p.craft.out = undefined;
  // One that goes off by itself goes for nobody.
  for (const m of before(z, p, out.reach[notches], out.half[notches])) strike(z, p, 'ward_out', asked ? began : 0, m, out.power[notches], { family });
  z.spent(p);
  z.act(p, 'ward_out', began, stages.ward_out.opens, p, offset(p, p.face, out.reach[notches]), family);
}

/** Thốn Lôi. What its two blows are worth is settled when he begins, like the two of Song Kình. */
function gather(z: Zone, p: Adept, skill: Skill) {
  const powers = current(p.hero).pair.map((family, i) => z.charge(p, family, i).power),
    reply = z.t - p.riposteAt <= 4 * HZ ? p.riposteId : '';
  p.riposteId = '';
  begin(z, p, skill);
  turnTo(z, p, 'thunder');
  const aims = z.targets(p, looks('thunder')).find((m) => toward(p, m) === p.face)?.id;
  p.craft.bolts.push({ began: z.t, aims, powers, reply });
  z.act(p, 'thunder', z.t, stages.thunder.begins, p, offset(p, p.face, thunder.reach), systemOf(p, 'thunder'));
}
/** Ticks from the blow to the thunder. In a match everybody has to see that one coming as well. */
const rolls = (z: Zone) => Math.max(skills.thunder.echo, z.notice);
function roll(z: Zone, p: Adept) {
  const { craft } = p,
    { startup } = skills.thunder,
    echo = rolls(z),
    { pair } = current(p.hero);
  if (!craft.bolts.length) return;
  const hits = (foes: Mob[], nth: number, { began, powers, reply }: (typeof craft.bolts)[number]) => {
    for (const m of foes) {
      const hit = z.land(m, p, { family: pair[nth], power: powers[nth], ...(!nth && { reply, replyAt: p.riposteAt }) }, !nth);
      if (hit) Object.assign(hit, { own: 'thunder', began });
    }
  };
  for (const b of craft.bolts) {
    const at = z.t - b.began,
      marked = z.notice && at > startup + echo - thunder.match.lies ? undefined : z.marked(p, b.foe);
    // Whoever comes nearer brings it along, and where he falls it stays.
    if (marked) b.at = here(marked);
    if (at <= startup - (z.notice && thunder.match.turns)) {
      const foe = z.marked(p, b.aims);
      // He keeps turning to whom he has chosen until it strikes.
      if (foe && distance(p, foe) > 0.3 && distance(p, foe) < looks('thunder') + 1) p.face = toward(p, foe);
    }
    if (at === startup) {
      const end = offset(p, p.face, thunder.reach),
        struck = along(z, p, p, end, thunder.half);
      b.at = here(struck[0] ?? end);
      b.foe = struck[0]?.id;
      hits(struck, 0, b);
      z.spent(p);
      z.act(p, 'thunder', b.began, stages.thunder.strikes, p, b.at, pair[0]);
    } else if (at === startup + echo) {
      hits(z.targets(p, thunder.radius, b.at), 1, b);
      z.act(p, 'thunder', b.began, stages.thunder.answers, b.at!, undefined, pair[1]);
    }
  }
  craft.bolts = craft.bolts.filter(({ began }) => z.t - began < startup + echo);
}

const { quake: q } = stages,
  { startup: falls, echo, after } = skills.quake;
/** In which frame the ground gets to which stage. */
const answers = new Map<number, number>([[falls, q.strikes], ...after.map(({ at }, i): [number, number] => [at, q.first + i])]);
function shake(z: Zone, p: Adept) {
  const { craft } = p;
  if (!craft.quakes.length) return;
  const family = systemOf(p, 'quake');
  for (const { at, began } of craft.quakes) {
    const stage = answers.get(z.t - began);
    if (stage === undefined) continue;
    const first = stage === q.strikes;
    if (first || stage === q.answers) {
      if (first) craft.blows = 0;
      for (const m of z.targets(p, first ? quake.reach : quake.again, at)) {
        strike(z, p, 'quake', began, m, first ? quake.power : quake.after, { family });
        z.topple(m);
      }
      if (first) z.spent(p);
    }
    z.act(p, 'quake', began, stage, at, undefined, family);
  }
  craft.quakes = craft.quakes.filter(({ began }) => z.t - began < falls + echo);
}

const { hits } = skills.chain_thrust.marks;
/** Whom the last of the three blows meets. */
function ended(z: Zone, p: Adept, skill: Chain): Mob[] {
  if (skill === 'chain_thrust') return along(z, p, p, offset(p, p.face, chain.thrust.reach), chain.thrust.half);
  if (skill === 'chain_push') return before(z, p, chain.push.reach, chain.push.half);
  return z.targets(p, chain.whirl.reach);
}
const powers: Record<Chain, number> = { chain_thrust: chain.thrust.power, chain_push: chain.push.power, chain_whirl: chain.whirl.power };
function follow(z: Zone, p: Adept) {
  const { craft } = p,
    going = craft.chain;
  if (!going) return;
  const { began, family, skill } = going;
  // Whatever stopped him, the blows that were still to come are lost.
  if (p.anim !== skill) return void (craft.chain = undefined);
  const nth = hits.indexOf(z.t - began);
  if (nth < 0) return;
  const last = nth === hits.length - 1,
    { blow } = chain,
    struck = last ? ended(z, p, skill) : before(z, p, blow.reach, blow.half);
  // Only the one that ends it has the system of what he hit with before.
  for (const m of struck) strike(z, p, skill, began, m, last ? powers[skill] : blow.power, last ? { family } : {});
  if (last) {
    z.spent(p);
    craft.chain = undefined;
  }
  if (last && skill === 'chain_push') craft.driven = { ids: struck.map(({ id }) => id), from: here(p), until: z.t + chain.push.over - 1 };
  z.act(p, skill, began, nth + 1, p, offset(p, p.face, last ? spans[skill] : blow.reach), family);
}
function drive(z: Zone, { craft }: Adept) {
  const { driven } = craft;
  if (!driven) return;
  for (const id of driven.ids) {
    const m = z.mobs.get(id);
    if (m) driveOff(m, driven.from, chain.push.metres / chain.push.over, z.area, z.winter, z.iceOpen);
  }
  if (z.t >= driven.until) craft.driven = undefined;
}

/** Where the ward, a chain or the ground will strike that begins, or has begun, on that tick. */
function told(z: Zone, p: Adept, id: string, began: number, notches = 0): Stroke[] {
  const from = { ...here(p), face: p.face },
    fan = (reach: number, half: number) => ({ shape: 'fan' as const, ...from, reach, half });
  if (id === 'ward_out') return sign(z, 0, fan(out.reach[notches], out.half[notches]), began + skills.ward_out.startup);
  if (id === 'quake') return sign(z, 1, fan(quake.reach, Math.PI), began + falls);
  if (id === 'thunder') return sign(z, 5, strip(p, p.face, thunder.reach, thunder.half), began + skills.thunder.startup);
  if (!isChain(id)) return [];
  const [first, second, last] = hits.map((at) => began + at),
    pressed = first - z.notice,
    end = id === 'chain_thrust' ? strip(p, p.face, chain.thrust.reach, chain.thrust.half)
      : id === 'chain_push' ? fan(chain.push.reach, chain.push.half) : fan(chain.whirl.reach, Math.PI);
  return [...sign(z, 2, fan(chain.blow.reach, chain.blow.half), z.t <= first ? first : second, { from: pressed }), ...sign(z, 3, end, last, { from: pressed })];
}

export const fist: Rules = {
  press(z, p, skill) {
    const raised = p.craft.ward;
    if (!raised) return false;
    // Too early, it waits for the first moment in which he can let go.
    if (skill.id !== 'ward_out') z.refuse(p, skill, true);
    else if (mayLetGo(z, p)) letGo(z, p);
    else raised.over = true;
    return true;
  },
  use(z, p, skill) {
    const { craft } = p,
      { id } = skill;
    if (lacks(id, p)) return z.refuse(p, skill, true);
    if (id === 'thunder') return gather(z, p, skill);
    if (id === 'ward') return raise(z, p, skill);
    if (id === 'quake') {
      begin(z, p, skill);
      craft.quakes.push({ began: z.t, at: here(p) });
      z.act(p, id, z.t, q.begins, p, undefined, systemOf(p, id));
    } else if (isChain(id)) {
      const { family } = craft.link!;
      begin(z, p, skill);
      if (!z.notice) p.free = z.t + chain.guards;
      turnTo(z, p, id);
      // Broken off or not, it takes another hit to open it again.
      craft.link = undefined;
      craft.chain = { skill: id, began: z.t, family };
      z.act(p, id, z.t, stages[id].begins, p, offset(p, p.face, spans[id]), family);
    }
  },
  step(z, p) {
    const { craft } = p;
    if (craft.link && craft.link.until <= z.t) craft.link = undefined;
    hold(z, p);
    burstOut(z, p);
    roll(z, p);
    shake(z, p);
    follow(z, p);
    drive(z, p);
  },
  busy: (_z, p) => !!p.craft.ward,
  wards(z, p, m) {
    const raised = p.craft.ward;
    if (!raised || raised.over || m.kind === 'gate' || z.t - raised.began < skills.ward.startup) return false;
    // Whoever comes down right on top of him has no side.
    if (distance(p, m) > 0.3 && Math.cos(toward(p, m) - p.face) < -0.02) return false;
    raised.notches++;
    raised.over = raised.notches >= ward.most;
    if (p.until <= z.t || behind(p.anim)) z.animate(p, 'ward_hit', skills.ward_hit.total);
    tell(z, p, stages.ward.stands + raised.notches);
    return true;
  },
  broken(z, p, skill) {
    const { craft } = p;
    if (skill === 'ward') craft.ward = undefined;
    if (skill === 'ward_out') craft.out = undefined;
    if (skill === 'thunder') craft.bolts = craft.bolts.filter(({ at }) => at);
    if (skill === 'quake') {
      // One that he only winds up is not there yet, and an older one still answers.
      if (craft.quakes.some(({ began }) => z.t - began < falls)) craft.quakes.pop();
      craft.blows /= 2;
    }
    if (z.notice && isChain(skill)) craft.link = undefined;
  },
  down(z, p) {
    const { craft } = p;
    lose(z, p);
    craft.chain = undefined;
    // The ground answers without him, but not for the dead.
    if (!p.dead) return;
    for (const { at, began } of craft.quakes) z.act(p, 'quake', began, q.gone, at);
    for (const { at, began } of craft.bolts) if (at) z.act(p, 'thunder', began, stages.thunder.gone, at);
    craft.quakes = [];
    craft.bolts = [];
    craft.link = craft.driven = undefined;
    craft.blows = 0;
  },
  left(_z, { craft }) {
    craft.ward = craft.out = craft.chain = craft.driven = undefined;
    craft.quakes = [];
    craft.bolts = [];
  },
  landed(z, p, _m, { family, own }) {
    const { craft } = p,
      by = own === 'ward_out' || own === 'quake' ? own : (!own || own === 'thunder') && family ? 'rush' : undefined;
    if (by) craft.link = { by, until: z.t + chain.window, family: family! };
    // The ground does not feed itself.
    if (own === 'quake') return;
    const much = (own || family ? gains.skill : p.combo === 3 ? gains.last : gains.cut) * z.gathers(p);
    craft.blows = Math.min(full, craft.blows + much * (craft.dealt === z.t ? more : 1));
    craft.dealt = z.t;
  },
  signs(z, p, held) {
    const { ward: raised, out: going, chain: linked, quakes, bolts } = p.craft,
      doing = going ? { skill: 'ward_out', ...going } : (linked ?? held);
    return [
      ...(doing ? told(z, p, doing.skill, doing.began, going?.notches ?? raised?.notches) : []),
      ...bolts.flatMap(({ began, at }) =>
        at ? sign(z, 5, { shape: 'fan', ...at, face: 0, reach: thunder.radius }, began + skills.thunder.startup + rolls(z)) : told(z, p, 'thunder', began),
      ),
      ...quakes.flatMap(({ began, at }) => {
        const circle = (reach: number) => ({ shape: 'fan' as const, ...at, face: 0, reach });
        return z.t <= began + falls ? sign(z, 1, circle(quake.reach), began + falls) : sign(z, 4, circle(quake.again), began + falls + echo, { from: began + falls + echo - shown.ground });
      }),
    ];
  },
  seen(z, { craft }) {
    const { blows, link, ward: raised } = craft;
    return {
      blows: Math.floor(blows),
      ...(raised && { ward: standing(z, raised) }),
      ...(link && link.until > z.t && { link: [link.by, link.until - z.t, link.family] as const }),
    };
  },
  pose(z, p) {
    const raised = p.craft.ward;
    return raised && (p.anim === 'idle' || p.anim === 'run') ? handOf({ ward: standing(z, raised) }, z.t) : undefined;
  },
};
