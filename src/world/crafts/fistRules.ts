/** What the region does with the skills of a fist fighter: Hộ Thể, Địa Chấn and Liên Hoàn. Every number is in fist.ts. */
import { current } from '../build';
import { driveOff } from '../reactions';
import { distance, offset, toward } from '../shore';
import type { Skill } from '../skills';
import type { Mob, Zone } from '../zone';
import { along, begin, here, strike } from './common';
import type { Adept, Rules } from './rules';
import {
  beat, behind, chain, faced, familyOf, full, gains, handOf, isChain, lacks, lastsFor, looks, more, out, quake, skills, spans, stages, ward,
  type Chain,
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
  if (p.anim === 'dash' || p.mounted || at >= lastsFor(raised.notches)) lose(z, p);
  else if (raised.over && mayLetGo(z, p)) letGo(z, p);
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
    if (id === 'ward') return raise(z, p, skill);
    if (id === 'quake') {
      begin(z, p, skill);
      craft.quakes.push({ began: z.t, at: here(p) });
      z.act(p, id, z.t, q.begins, p, undefined, systemOf(p, id));
    } else if (isChain(id)) {
      const { family } = craft.link!;
      begin(z, p, skill);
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
  broken(_z, p, skill) {
    const { craft } = p;
    if (skill === 'ward') craft.ward = undefined;
    if (skill === 'ward_out') craft.out = undefined;
    if (skill === 'quake') {
      craft.quakes.pop();
      craft.blows /= 2;
    }
  },
  down(z, p) {
    const { craft } = p;
    lose(z, p);
    craft.chain = undefined;
    // The ground answers without him, but not for the dead.
    if (!p.dead) return;
    for (const { at, began } of craft.quakes) z.act(p, 'quake', began, q.gone, at);
    craft.quakes = [];
    craft.link = craft.driven = undefined;
    craft.blows = 0;
  },
  left(_z, { craft }) {
    craft.ward = craft.out = craft.chain = craft.driven = undefined;
    craft.quakes = [];
  },
  landed(z, p, _m, { family, own }) {
    const { craft } = p,
      by = own === 'ward_out' || own === 'quake' ? own : !own && family ? 'rush' : undefined;
    if (by) craft.link = { by, until: z.t + chain.window, family: family! };
    // The ground does not feed itself.
    if (own === 'quake') return;
    const much = own || family ? gains.skill : p.combo === 3 ? gains.last : gains.cut;
    craft.blows = Math.min(full, craft.blows + much * (craft.dealt === z.t ? more : 1));
    craft.dealt = z.t;
  },
  seen(z, { craft }) {
    const { blows, link, ward: raised } = craft;
    return {
      blows: Math.floor(blows),
      ...(raised && { ward: [z.t - raised.began + 1, raised.notches] as const }),
      ...(link && link.until > z.t && { link: [link.by, link.until - z.t, link.family] as const }),
    };
  },
  pose(z, p) {
    const raised = p.craft.ward;
    return raised && (p.anim === 'idle' || p.anim === 'run') ? handOf({ ward: [z.t - raised.began + 1, raised.notches] }, z.t) : undefined;
  },
};
