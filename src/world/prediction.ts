import { onRoad } from './animals';
import { arena, bouts, guardTicks, palm, settles, skilled, stilled, terms } from './bouts';
import { PARRY, PLAYER } from '../game/config';
import type { Family } from './build';
import type { Form } from './feel';
import { leap, lunge, moves, rush, stride } from './callings';
import { gaitOf, groundOf, lackOf, type Needs } from './crafts/craft';
import { behind, faced, guardsOut, isChain, looks, out, skills as fists, spans, thunder } from './crafts/fist';
import { between, chosen, glide, isWork, landing, starred, turned, words, type Work } from './crafts/seal';
import { spot } from './crafts/spot';
import { headed, isWay, moon, myriad, opening, pace, pass, past, ways } from './crafts/sword';
import { combos, frameData, isDown, moveOf, outOf, second, secondsOf, warning } from './moves';
import { blowOf, HZ, key, type Effect, type Frame, type Input, type Pose } from './protocol';
import { heldFor, letsGo, pressed, refusal, refusedFor, restOf, skillIn, strikesAt, type Skill } from './skills';
import { constrain, distance, move, offset, origin, ringCenter, ringRadius, toward, type Point } from './shore';
import { nextBlow, strokesIn } from './lords';
import { threatened } from './telegraph';
import { onFoot, WalkReplay } from './walkReplay';

/** `away`: it gets him out of a fall or a stagger. `warn`: when it strikes, if he has to wind up for it in a match. */
type Action = { seq: number; until: number; anim: string; face: number; expires: number; away: boolean; warn?: number };
/** One use of a skill that his own page has begun before the region said a word. */
export type Lead = {
  skill: string;
  total: number;
  /** Number of the press. */
  seq: number;
  /** The tick in which it begins in the region: as well as his page can tell, or once it is `sure` as the region has it. */
  began: number;
  sure: boolean;
  /** What is seen of him is still that use. Otherwise the region has not begun it, or something has come in between. */
  ahead: boolean;
  /** From where to where it takes him. */
  from: Point;
  to: Point;
  /** The system it is seen in, if that is not one of his two that never changes. */
  family?: Family;
  /** What each of its events says besides its stage, where there is one for every circle. Otherwise there is one, about the way. */
  words?: readonly Partial<Effect>[];
};
/** Milliseconds after which a move that the region does not confirm was none. */
const ANSWER = 220;
/** From which frame to which a skill carries him all the way. */
const wayOf = (anim: string) => (anim === 'shift' ? glide : isWay(anim) ? ways[anim] : undefined);
/** Poses in which he is carried along, not by his feet. */
const leads = (anim = '') => anim === 'dash' || anim === 'rush' || !!wayOf(anim);
const dashOf = ({ calling = 'sword' }: Pose) => frameData[calling].dash;
/** What he fights with in a match. */
const rowOf = ({ duel, craft }: Frame, { calling = 'sword' }: Pose) => duel && (duel.strokes ? (craft?.still ? stilled : skilled) : duel.arena ? arena : bouts)[calling];
/** One of the skills beside the first one of his calling, and how many ticks it is from its beginning in a match, which it has
 * behind it if they are less than none. Until then he is only seen to wind up for it. */
function ahead(f: Frame, a: Pose, tick: number) {
  const move = moveOf(a),
    { calling = 'sword', anim: id } = a;
  if (!f.duel?.strokes || !move?.button || move === second[calling] || a.warn <= tick) return;
  return a.warn - tick - strikesAt({ id, move });
}
/** The region takes a stick that is pushed less than this for one that is let go. */
const turns = ({ x, z }: Point) => Math.hypot(x, z) > 0.1;

/**
 * Lead the local pose between network frames. It owns no combat state. Even a perfect-looking
 * guard still needs an authoritative parry event before it heals or gives feedback.
 */
export class LocalMotion {
  readonly position: Point = { ...origin };
  private readonly walk = new WalkReplay();
  private action?: Action;
  private received = -Infinity;
  private previousSlash = 0;
  private comboEnd = 0;
  /** From when and until when a dash or a skill carries the fighter, and how fast. */
  private dashStart = 0;
  private dashEnd = 0;
  private pace: number = PLAYER.dashSpeed;
  /** When the skill began that has carried him last in a match. */
  private gone = 0;
  /** Where she changes places with a circle: she ends there to the point, whatever lies on her way. */
  private through?: Lead;
  /** The last skill that his page has begun by itself. One that waited in the region for the end of a cut is none of these. */
  lead?: Lead;
  /** Number of the last command that took him off the animal. */
  private dismount = 0;
  /** The form of his third cut, see `formOf`. While it is not said the region is waited for, which shows him in another cut then. */
  form: Form = '';
  /** He turns as soon as he is told to. Otherwise he waits until the region has turned him. */
  turnsAtOnce = false;
  /** The last command that turned him, by the stick or by a blow, which way, and the tick in which the region is to hear of it. */
  private turn?: { seq: number; face: number; at: number };
  /** The command that let go of the stick, or 0 while it is held. */
  private halt = 0;
  /** What the region will say about the last press of a slot, until it has said it. */
  private refused?: { seq: number; until: number; why: Frame['refused'] };

  /** Whether to draw him on the animal. Any command but a step takes him off, and his own page need not wait for the
   * region to say so. His way still counts as ridden until then, because the region carries him on as far. */
  riding(f: Frame) {
    return !!f.riding && this.dismount <= f.ack;
  }

  /** Which way the region has him face, or will as soon as it hears what he was told last. It does not turn anybody in the middle
   * of a move, and in a match everybody faces his rival. */
  private heading(f: Frame, self: Pose) {
    const { turn } = this;
    return this.turnsAtOnce && turn && !f.duel && turn.seq > f.ack && turn.at >= self.until ? turn.face : self.face;
  }
  /** Which way to draw him. */
  facing(f: Frame, pose: Pose, stick: Point) {
    const free = pose.hp && (pose.anim === 'idle' || pose.anim === 'run') && !f.dead && !f.duel;
    if (!this.turnsAtOnce || !free) return pose.face;
    return turns(stick) ? Math.atan2(stick.x, stick.z) : this.heading(f, pose);
  }

  /** Whether he is on his way, or undefined if that is up to the region. It hears a while later that the stick was let go. */
  goes(f: Frame, stick: Point) {
    return turns(stick) || (this.halt > f.ack ? false : undefined);
  }

  /** Manual steering has its own correction in receive(), including the release in flight. */
  get steering() {
    return this.walk.pending;
  }

  /** Why the last press of a slot did nothing. His own page knows before the region does, and the region has the last word. */
  refusal(f: Frame, now: number): Frame['refused'] {
    const { refused } = this;
    return refused && refused.seq > f.ack && now < refused.until ? refused.why : f.refused;
  }

  stopWalking() {
    this.walk.reset();
  }

  reset() {
    this.stopWalking();
    this.action = this.refused = this.lead = this.through = undefined;
    this.dismount = 0;
    this.turn = undefined;
    this.halt = 0;
    this.received = -Infinity;
    this.dashStart = this.dashEnd = this.comboEnd = this.previousSlash = 0;
  }

  /** The server's tick by now, as well as the page can tell. */
  private tick = (f: Frame, now: number) => f.tick + (f.transit ?? 0) + ((now - this.received) * HZ) / 1000;
  /**
   * How many ticks of a rush are left, in a match. There it sets off some time after the button. The page has been told when it
   * lands and where, so it does not wait to hear that it began.
   */
  private rushing(f: Frame, self: Pose, now: number) {
    if (!f.duel || self.calling !== 'fist' || !self.warn || (self.anim !== 'cast' && self.anim !== 'rush') || this.action)
      return 0;
    const left = self.warn - this.tick(f, now);
    return left <= settles.fist ? Math.max(0, left) : 0;
  }

  receive(f: Frame, self: Pose, now: number) {
    const fresh = now - this.received > 500;
    const pending = this.action;
    if (fresh || f.dead || !self.hp) {
      this.reset();
      this.position.x = self.x;
      this.position.z = self.z;
    } else {
      this.received = now;
      if (pending && (pending.seq <= f.ack || pending.expires <= now)) {
        if (leads(pending.anim) && self.anim !== pending.anim) this.dashEnd = 0;
        this.action = undefined;
      } else if (isDown(self.anim) && !(pending && pending.away)) {
        // Whatever he had begun, he is down. Only a dash that he began to get away goes on.
        this.action = undefined;
        this.dashEnd = 0;
      }
      this.confirm(f, self);
      this.goesWith(f, self, now);
      const ahead = this.rushing(f, self, now) > 0 || (!!f.duel && self.anim === 'rush' && self.warn > 0),
        leading = ahead || (now < this.dashEnd && (leads(this.action?.anim) || leads(self.anim))) || this.follows(f, self, now);
      const target = this.walk.target(f, self);
      const gap = distance(target, this.position);
      const weight = ahead
        ? 0
        : gap > (leading ? Math.max(PLAYER.dashSpeed * secondsOf(dashOf(self).total), this.lead?.ahead ? distance(this.lead.from, this.lead.to) : 0) + 0.5 : 1.25)
          ? 1
          : leading
            ? 0
            : 0.45;
      this.position.x += (target.x - this.position.x) * weight;
      this.position.z += (target.z - this.position.z) * weight;
    }
    this.received = now;
    if (self.anim.startsWith('slash_')) {
      this.previousSlash = blowOf(self.anim);
      this.comboEnd = self.until + combos[self.calling ?? 'sword'][0].chain;
    }
  }

  /** Whether the region does what his page has begun, and since when. */
  private confirm(f: Frame, self: Pose) {
    const { lead } = this;
    if (!lead) return;
    const { total } = lead,
      began = self.anim === lead.skill ? self.until - total : -Infinity;
    // One that begins much sooner or later belongs to another press.
    if (!lead.sure && lead.seq <= f.ack && Math.abs(began - lead.began) < total / 2) Object.assign(lead, { began, sure: true });
    if (!this.action && began !== lead.began) lead.ahead = false;
  }
  /** In a match the region has long said when a skill will take him along, so his page goes with it in the same tick. */
  private goesWith(f: Frame, self: Pose, now: number) {
    const { anim, until, radius } = self;
    if (!f.duel?.strokes || this.action || !isWay(anim)) return;
    const began = until - moveOf(self)!.total,
      passed = this.tick(f, now) - began,
      { from, to } = ways[anim];
    if (passed < 0 || passed > to || this.gone === began) return;
    this.gone = began;
    this.carried({ from: from - passed, to: to - passed }, now);
    this.pace = pace(anim, anim === 'issen' ? radius : pass.length) * HZ;
  }
  /** Whether he can be hit by this one, and hit it. */
  private minds(f: Frame, a: Pose) {
    if (a.kind === 'ronin') return a.hp > 0 && !!f.duel?.strokes && f.duel.opponents.includes(a.id);
    if (!a.hp || (a.kind === 'dummy' && !f.held)) return false;
    return !(a.kind === 'warden' && f.warden && 'joined' in f.warden && !f.warden.joined);
  }
  /** Somebody whose stance is broken, near enough for Nhất Thiểm by the time the region hears of it. */
  private opened(f: Frame, self: Pose, actors: readonly Pose[], late: number) {
    const open = new Map(f.craft?.open);
    return opening(self, actors, (a) => (open.get(a.id) ?? 0) > late);
  }
  /** He has arrived already, and the region has him still on the same way. It would only pull him back. */
  private follows(f: Frame, self: Pose, now: number) {
    const way = wayOf(self.anim);
    if (!this.dashEnd || now > this.dashEnd + 500 || !way) return false;
    const began = self.until - moveOf(self)!.total;
    return (!!this.lead?.ahead || this.gone === began) && f.tick < began + way.to;
  }
  /** Whether a fist fighter begins this one as soon as the region hears of it, on tick `at`. */
  private ready(f: Frame, self: Pose, { id }: Skill, tick: number, at: number) {
    if (lackOf('fist', id, { craft: f.craft })) return false;
    if (id !== 'ward_out') return self.until <= tick;
    // He lets go of a ward also in the middle of raising it, once it stands.
    const stands = f.craft!.ward![0] + at - f.tick > fists.ward.startup;
    return stands && (self.until <= tick || behind(self.anim));
  }
  /** One of the skills that carry him. */
  private carried({ from, to }: { from: number; to: number }, now: number) {
    // Between two frames, so that the first and the last one count however the pictures fall.
    this.dashStart = now + secondsOf(from - 0.5) * 1000;
    this.dashEnd = now + secondsOf(to + 0.5) * 1000;
  }
  /** One step of her way through the ink. */
  private goThrough(now: number, f: Frame) {
    const { through, dashStart, dashEnd } = this,
      part = Math.min(1, (now - dashStart) / (dashEnd - dashStart));
    if (!through?.ahead || part === 1) this.through = undefined;
    if (!through?.ahead || part <= 0) return;
    Object.assign(this.position, between(through.from, through.to, part));
    constrain(this.position, f.area, f.winter, f.iceOpen);
  }
  /** Whom a skill goes to, if anybody is within its reach. */
  private nearest(f: Frame, self: Pose, actors: readonly Pose[]) {
    let near: Pose | undefined,
      r = Infinity;
    for (const a of actors) {
      const d = distance(self, a);
      if (this.minds(f, a) && d < r && d <= moves[self.calling ?? 'sword'].cast + (a.kind === 'gate' ? 1.6 : 0)) {
        near = a;
        r = d;
      }
    }
    return near;
  }

  press(seq: number, data: Input, now: number, f: Frame, self: Pose, actors: Iterable<Pose>) {
    const { keys, x, z } = data;
    if (onFoot(f) && self.hp && now - this.received <= 150) this.walk.sent(seq, data);
    else this.walk.reset();
    if (seq && keys && f.riding) this.dismount = seq;
    const at = this.tick(f, now) + (f.transit ?? 0);
    if (seq && turns(data)) {
      this.turn = { seq, face: Math.atan2(x, z), at };
      this.halt = 0;
    } else this.halt ||= seq;
    const slot = pressed(keys, self.calling, f.craft);
    if (!seq || !self.hp || f.dead || now - this.received > 150 || !(slot || keys & (key.slash | key.dash))) return;
    const tick = Math.round(this.tick(f, now));
    const begin = (anim: string, ticks: number, face = this.heading(f, self), held?: number) => {
      this.turn = { seq, face, at };
      this.action = {
        seq,
        anim,
        face,
        until: (held ? Math.round(at) : tick) + ticks,
        away: isDown(self.anim),
        expires: now + Math.min(waits, secondsOf(ticks) * 1000),
        ...(held && { warn: Math.round(at) + held }),
      };
    };
    const all = [...actors],
      near = this.nearest(f, self, all),
      skill = slot && skillIn(self.calling, slot, f.craft),
      // A skill lasts longer than anything else, and over a bad line also longer than the region is waited for.
      waits = skill && f.craft ? Math.min(500, Math.max(ANSWER, 120 + secondsOf(2 * (f.transit ?? 0)) * 1000)) : ANSWER,
      open = skill?.id === 'issen' ? this.opened(f, self, all, at - f.tick) : undefined,
      place: Needs['place'] = { at: this.position, ground: groundOf(f) },
      // In a match with all skills.
      row = f.duel?.strokes && rowOf(f, self),
      winds = !!row && (ahead(f, self, tick) ?? 0) > 0;
    // Letting go of something has no rest of its own.
    let rest = slot && !letsGo(skill?.id) ? restOf(f, self, slot) : 0;
    if (skill && f.rests) {
      // What will be left of it when the region hears of the press.
      rest = Math.max(0, rest - Math.round(at - f.tick));
      const foe = !!near && (!row || distance(self, near) <= row.far),
        lacks = f.duel && !row ? undefined : refusal(skill, { rest, foe, circle: !!f.rings, craft: f.craft, open: !!open, place }, self.calling),
        // There the first skill of a calling goes for nobody else either.
        why = lacks ?? (row && !rest && !foe && skill.move === second[self.calling ?? 'sword'] ? 'far' : undefined);
      this.refused = { seq, until: now + (refusedFor * 1000) / HZ, why: why && [skill.slot, why] };
      if (row && why) return;
    }
    const stuck = !winds && tick < outOf(self);
    const guards = !f.duel && !skill && !!(keys & key.slash) && guardsOut(self, tick);
    if (stuck && skill?.id !== 'ward_out' && !(row && keys & key.slash) && !guards) return;
    if (keys & key.dash && !((row || guards) && stuck) && !f.dash && self.anim !== 'dash' && now >= this.dashEnd) {
      const { total } = dashOf(self);
      begin('dash', total, turns(data) ? Math.atan2(x, z) : undefined);
      this.dashStart = now;
      this.dashEnd = now + secondsOf(total) * 1000;
      this.pace = PLAYER.dashSpeed;
      return;
    }
    // Behind a ward his arms are busy.
    if (f.craft?.ward && skill?.id !== 'ward_out') return;
    if (now < this.dashEnd || self.anim === 'dash' || this.action || (isDown(self.anim) && tick < self.until)) return;
    /** His page goes ahead with it. */
    const goesAhead = ({ id, move: { total } }: Skill, face: number, metres: number, family?: Family) => {
      begin(id, total, face);
      const from = { x: this.position.x, z: this.position.z };
      return (this.lead = { skill: id, total, seq, began: Math.round(at), sure: false, ahead: true, from, to: offset(from, face, metres), family });
    };
    const calling = self.calling ?? 'sword',
      own = moves[calling],
      r = near ? distance(self, near) : Infinity;
    // The region says when it shuts, whatever else he does meanwhile.
    if (skill?.id === 'moon_shut') return;
    if (row) {
      const next = keys & key.slash ? nextBlow(strokesIn(f), self, at) : undefined;
      if (next && next.warn - at <= guardTicks) return begin('guard', guardTicks + 3);
      const held = skill ? heldFor(skill) : warning(combos[calling][0]);
      if (held) {
        // He is seen to wind up at once, and strikes when the region says so.
        const may = skill && skill.id in fists ? this.ready(f, self, skill, tick, at) : self.until <= tick;
        if (!near || rest || !may || (f.craft!.wheel && skill && skill.id !== 'thrust')) return;
        if (!skill && !(keys & key.slash && r <= row.near)) return;
        const { id, move } = skill ?? { id: 'slash_1', move: combos[calling][0] },
          first = !skill || move === second[calling] ? undefined : strikesAt({ id, move: skill.move });
        const after = first === undefined ? terms.recovery : id === 'wheel' ? 0 : move.total - first;
        // The first skill of a calling has a pose of its own until then.
        return begin(skill && move === second[calling] ? 'cast' : id, held + after, toward(self, near), held);
      }
    }
    let alarm: (Point & { warn: number }) | undefined;
    for (const a of all) {
      if (!this.minds(f, a)) continue;
      if (
        keys & key.slash &&
        a.kind !== 'gate' &&
        a.warn >= tick &&
        a.warn - tick <= PARRY.notice * HZ &&
        (!alarm || alarm.warn > a.warn) &&
        threatened(a, self, f.aimed?.includes(a.id) ?? false)
      )
        alarm = a;
    }
    // The lord of a dungeon shows his blows on the floor.
    const blow = keys & key.slash ? nextBlow(strokesIn(f), self, tick) : undefined;
    if (blow && blow.warn - tick <= PARRY.notice * HZ && (!alarm || alarm.warn > blow.warn)) alarm = blow;
    if (skill && skill.id in fists && skill.id !== 'rush') {
      if (rest || !this.ready(f, self, skill, tick, at)) return;
      const wish = turns(data) ? Math.atan2(x, z) : this.heading(f, self),
        foes = all.filter((a) => this.minds(f, a)),
        far = looks(skill.id),
        metres = skill.id === 'ward_out' ? out.reach[f.craft!.ward![1]] : skill.id === 'thunder' ? thunder.reach : isChain(skill.id) ? spans[skill.id] : 0;
      return goesAhead(skill, faced(self, wish, turns(data), foes, far), metres, isChain(skill.id) ? f.craft!.link![2] : undefined);
    }
    if (skill && (skill.id === 'moon' || skill.id === 'star')) {
      if (rest || self.until > tick) return;
      const wish = turns(data) ? Math.atan2(x, z) : this.heading(f, self),
        foes = all.filter((a) => this.minds(f, a)),
        put = skill.id === 'moon' ? spot(this.position, wish, turns(data), foes, moon) : starred(this.position, wish, turns(data), foes, f.craft?.circles ?? []);
      goesAhead(skill, put.face, 0).to = put.at;
      return;
    }
    if (skill && isWork(skill.id)) {
      if (rest || self.until > tick || lackOf(calling, skill.id, { craft: f.craft, place })) return;
      return this.work(skill.id, f, turns(data) ? Math.atan2(x, z) : this.heading(f, self), now, (face) => goesAhead(skill, face, 0));
    }
    if (alarm) begin('guard', Math.round(PARRY.holds * HZ), toward(self, alarm));
    else if (self.until <= tick) {
      if (skill && isWay(skill.id)) {
        if (skill.id === 'issen' && !open) return;
        if (rest) return;
        const wish = turns(data) ? Math.atan2(x, z) : this.heading(f, self),
          foes = all.filter((a) => this.minds(f, a));
        const face = open ? toward(self, open) : headed(self, wish, turns(data), foes),
          metres = open ? past(self, open) : pass.length;
        goesAhead(skill, face, metres);
        this.carried(ways[skill.id], now);
        this.pace = pace(skill.id, metres) * HZ;
      } else if (skill?.id === 'myriad') goesAhead(skill, this.heading(f, self), myriad.ahead);
      else if (skill?.id === 'wheel' || (skill?.id === 'cast' && f.craft?.wheel)) return;
      else if (skill?.id === 'inscribe' && !rest && !f.duel) begin('inscribe', skill.move.total, near && toward(self, near));
      else if (skill && !rest && (near || (skill.id === 'rush' && f.craft))) {
        if (skill.id === 'rush') {
          const { face, speed } = near ? lunge(this.position, near, near.kind === 'gate' ? 1.6 : 0) : leap(turns(data) ? Math.atan2(x, z) : this.heading(f, self));
          begin('rush', skill.move.total, face);
          this.dashStart = now;
          this.dashEnd = now + rush.travel * 1000;
          this.pace = speed;
        } else begin('cast', skill.move.total);
      } else if (keys & key.slash) {
        const combo = tick < this.comboEnd ? (this.previousSlash % 3) + 1 : 1;
        const lock = near && r <= own.start + (near.kind === 'gate' ? 1.6 : 0);
        begin('slash_' + combo + (combo === 3 ? this.form : ''), combos[calling][combo - 1].total, lock && near ? toward(self, near) : undefined);
      }
    }
  }

  /** One of the skills that need a circle. */
  private work(id: Work, f: Frame, wish: number, now: number, begin: (face: number) => Lead) {
    const { x, z } = this.position,
      from = { x, z },
      ground = groundOf(f),
      circles = chosen(id, from, wish, f.craft!.circles!, ground),
      lead = begin(turned(from, wish, circles));
    if (id === 'shift') {
      lead.to = landing(from, circles[0], ground)!;
      lead.words = words(id, circles).map((said) => ({ ...said, ...from, to: lead.to }));
      this.through = lead;
      this.carried(glide, now);
    } else lead.words = words(id, circles).map((said) => ({ ...said, to: from }));
  }

  advance(dt: number, now: number, axes: Point, f: Frame, self: Pose) {
    if (this.action && this.action.expires <= now) this.action = undefined;
    const { action } = this,
      pose = action ? { ...self, anim: action.anim, face: action.face, until: action.until, warn: action.warn ?? self.warn } : self;
    if (now - this.received > 150 || !self.hp || f.dead) {
      this.walk.reset();
      return self;
    }
    if (onFoot(f) && (pose.anim === 'idle' || pose.anim === 'run')) this.walk.advance(dt);
    else this.walk.reset();
    const left = this.rushing(f, self, now);
    if (left) {
      const end = offset(self, self.face, self.radius - palm),
        part = Math.min(1, (dt * HZ) / left);
      this.position.x += (end.x - this.position.x) * part;
      this.position.z += (end.z - this.position.z) * part;
      return { ...pose, anim: 'rush' };
    }
    if (this.through) this.goThrough(now, f);
    else if (now < this.dashEnd && leads(pose.anim)) {
      if (now >= this.dashStart)
        move(this.position, Math.sin(pose.face), Math.cos(pose.face), this.pace * dt, f.area, f.winter, f.iceOpen);
    } else if (pose.anim !== 'dash') {
      // Whoever is about to strike in a match walks as slowly here as on the server.
      const tick = this.tick(f, now),
        gait = gaitOf(self.calling ?? 'sword', f.craft),
        slow = f.duel && pose.warn > tick && (ahead(f, pose, tick) ?? 1) > 0 ? Math.min(rowOf(f, self)!.stride, gait) : Math.min(stride(pose.anim), gait);
      move(
        this.position,
        axes.x,
        axes.z,
        PLAYER.speed * dt * slow * (f.riding && onRoad(this.position, f.area, f.winter) ? 1.25 : 1),
        f.area,
        f.winter,
        f.iceOpen,
      );
    }
    // The edge of the ring holds him back, and there he goes along it.
    if (f.duel?.arena && distance(this.position, ringCenter) > ringRadius)
      Object.assign(this.position, offset(ringCenter, toward(ringCenter, this.position), ringRadius));
    return pose;
  }
}
