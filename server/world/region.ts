import { Dojo } from './dojo';
import { Drills } from './drill';
import { Versus } from './versus';
import { Escort } from './escort';
import { Rooms } from './rooms';
import { beginHunt, directHunt, stopHunt, watchHands } from './autoHunt';
import { enabled, type Site } from '../../src/world/journey';
import { SLOTS } from '../../src/slots';
import { animals, callFor, onRoad } from '../../src/world/animals';
import { dropTicket, type Dungeon } from '../../src/world/runs';
import { huntLimit } from '../../src/world/hunts';
import { opens, Rift } from '../../src/world/rift';
import { placeWard } from '../../src/world/arts';
import { follow, startFollow, startWalk, steer, type Walk } from '../../src/world/navigation';
import { clockMs } from './timing';
import { randomUUID } from 'node:crypto';
import { canGreet, craft, flag, requireRule, RuleError, type Area, type Hero } from '../../src/world/build';
import { equip, Zone, type GateState, type Settlement, type ZoneState } from '../../src/world/zone';
import { atTower, bellRoad, boarding, distance, lakePlaces, origin, places, type Point } from '../../src/world/shore';
import { greetingClip, greetingTicks, HZ, neutral, type Input, type Request, type Signal, type Spoken } from '../../src/world/protocol';
import { gateRank, type Fighter } from '../../src/world/hits';
import { joined, type PlainCode, type Said, type Saying, say, spoken, spot } from '../../src/world/say';
import { truce } from '../../src/world/versus';
import type { Calling } from '../../src/world/callings';
import type { Ladder, Standings } from '../../src/world/ranks';
import { Interest } from './interest';
import { encodeFrame } from '../../src/world/wire';
import type { Arms } from './referee';
import type { Fielded } from './shadow';
import type { Account, Checkpoint, Crossing, LocationState, Positions } from './store';

export type Action = Extract<Request, { op: 'action' }>;
/** Somebody comes back from the arena to where they stood, with what a crossing would have let their companion keep, with
 * the souls and the blessing they had, and with the truce that a match has earned them. */
type Back = { ride?: Positions[number][2]; load?: Positions[number][3]; truce?: true };
export type Seat = Account & { epoch: string; connected: boolean; back?: Back };
/** Two who have agreed at the ring or from afar, on their way into a room of the arena. `ids` in the order of the arms, if
 * one of them can be in there already. */
export type Pact = { arms: [Arms, Arms]; even: boolean; ids?: [string, string] };
export type Boot = {
  area: Area;
  saved: Checkpoint | null;
  legacy?: { t: number; state: GateState } | null;
  limit: number;
  areaPreview?: true;
  /** The arena is open, so the ring only leads into it. */
  arena?: true;
  /** How many hunts may be under way at once in this process. */
  hunts?: number;
  /** Rifts open in its field. */
  rift?: true;
};
export type Instruction =
  /** `pact` only in the arena: these two begin at once, in the room kept under the ticket. */
  | { op: 'join'; seats: Seat[]; ticket?: string; pact?: Pact }
  | { op: 'presence'; id: string; epoch: string; connected: boolean }
  | { op: 'update'; id: string; hero: Hero }
  | { op: 'input'; id: string; seq: number; data: Input }
  | { op: 'latency'; id: string; ticks: number }
  | { op: 'call'; id: string; call?: Signal }
  | { op: 'sync' | 'remove'; id: string }
  /** The one this swordsman walks after has left the party. */
  | { op: 'part'; id: string }
  | { op: 'action'; id: string; request: Action; party?: string[] }
  | { op: 'release'; ticket: string; committed: boolean }
  | { op: 'pause'; value: boolean }
  | { op: 'limit'; value: boolean }
  /** The gear that was asked for. Without any there is nobody else. */
  | { op: 'shade'; id: string; shade?: Fielded }
  /** Where they stand on the ladders, which the arena has asked for. */
  | { op: 'standing'; id: string; standings: Standings }
  /** Whom they are in a party with from now on. Only the arena is told, for its search. */
  | { op: 'party'; id: string; party: string[] }
  | { op: 'settled' };
export type Question =
  | { op: 'freeze'; ids: string[]; ticket: string }
  | { op: 'stage'; trip: Crossing; accounts: Account[] }
  /** Out of the region and into the arena, or out of the arena. There is no way back out of this but a new `join`. `named`:
   * a refusal says whose fault it is, because it is read by somebody else as well. */
  | { op: 'depart'; ids: string[]; named?: boolean; tower?: true }
  /** Keeps a room of the arena free for two, and those of them who are in there already for nobody else. */
  | { op: 'book'; ticket: string; ids?: string[] }
  | { op: 'flush' };
export type Update = {
  duel?: boolean;
  /** On a run, or waiting for one. */
  engaged?: boolean;
  id: string;
  /** Missing in the arena, which has no place in the world. */
  place?: LocationState;
  max: number;
  epoch: string;
  payload?: string | Uint8Array;
};
export type RegionEvent =
  | { op: 'frames'; updates: Update[]; at: number }
  | {
      op: 'persist';
      at: number;
      state: ZoneState;
      tick: number;
      events: Settlement[];
      positions: Positions;
      blocking: boolean;
    }
  | ({ op: 'notice'; id: string; refused?: true } & Spoken)
  /** Two have agreed at the ring. */
  | { op: 'pact'; ids: [string, string]; pact: Pact }
  /** A match of the arena is over. Until it is written, neither of the two may go on. */
  | { op: 'result'; at: number; match: import('../../src/world/versus').Match; fought?: true }
  /** The arena has nothing more to do for somebody who came through the ring. `again`: they have been told already why there
   * was no way back. */
  | { op: 'home'; id: string; again?: true }
  | { op: 'arena'; id: string; view: import('../../src/world/versus').ArenaView }
  /** Somebody in the arena wants to fight the shadow of a real fighter. */
  | { op: 'shade'; id: string }
  | { op: 'standing'; id: string }
  /** How many look for a match of either kind, which is about nobody in particular. */
  | { op: 'waiting'; waiting: Record<Ladder, number> }
  /** Has left a match for the place before it began. */
  | { op: 'desert'; id: string; match: string; opponent: string; calling: Calling; of: Ladder }
  | {
      op: 'command';
      id: string;
      request: Action;
      owner: number;
      hall?: import('./hall').Context;
      site?: Site;
      quest?: Saying;
      atShrine?: string[];
      /** Who of a guild has walked with a newcomer to the first shrine. */
      guide?: string;
    };

export function mutation(action: string, quest?: Saying) {
  return (hero: Hero) => {
    const kind = /^run:drop:(kiln|palace)$/.exec(action)?.[1];
    if (kind) return dropTicket(hero, kind as Dungeon, Date.now());
    if (!quest) return craft(hero, action === 'lantern' ? 'shrine' : action);
    requireRule(!hero.quests.includes(action), 'refusals.done');
    flag(hero, action);
    return quest;
  };
}

class Actor {
  parked?: Fighter;
  interest = new Interest();
  seq = 0;
  frozen = '';
  constructor(
    public p: Fighter,
    public owner: number,
    public epoch: string,
  ) {}
  near(point: Point, reach = 6) {
    return distance(this.p, point) <= reach;
  }
  location(zone: Zone, now = Date.now()): LocationState {
    const p = this.parked ?? this.p;
    const time = (t: number) => (t > zone.t ? now + Math.ceil(((t - zone.t) * 1000) / HZ) : 0);
    return {
      area: zone.area,
      x: p.x,
      z: p.z,
      hp: p.hp,
      owner: this.owner,
      readyAt: time(p.dead),
      auto: p.auto,
      ...(p.kept && { kept: true }),
      until: { dash: time(p.dash), cast: time(p.cast), cool: time(p.cool), combat: time(p.combat) },
      ...(Object.keys(p.rests).length && { rests: Object.fromEntries(Object.entries(p.rests).map(([slot, t]) => [slot, time(t)])) }),
    };
  }
}

/** What runs in a process of its own beside the gateway. */
export interface Runtime {
  readonly clock: number;
  readonly population: number;
  /** Hunts under way. Only a region has any. */
  readonly hunts?: number;
  handle(m: Instruction): void;
  ask(q: Question): Positions;
  step(): void;
}
/** A region alone advances its fighters, enemies and clocks. It cannot grant currency or write to the database. */
export class Region implements Runtime {
  readonly zone: Zone;
  readonly rooms: Rooms;
  readonly versus: Versus;
  readonly dojo: Dojo;
  private readonly drills: Drills;
  private actors = new Map<string, Actor>();
  private readonly escort = new Escort(this.actors);
  private staged = new Map<string, Crossing>();
  private paused = false;
  private limited = false;
  private waiting = false;
  /** Asked for while a win was being written. Answered right after it, or the button would seem to do nothing. */
  private held: Instruction[] = [];
  private stopped = false;
  private tickCount = 0;
  private readonly limit: number;
  constructor(
    boot: Boot,
    private emit: (event: RegionEvent) => void,
  ) {
    const { saved, area, legacy, areaPreview } = boot;
    this.limit = boot.limit;
    this.zone = saved ? Zone.resume(saved.state, saved.t, areaPreview) : new Zone(area, randomUUID(), areaPreview);
    if (boot.rift) this.zone.rift = Rift.from(this.zone.t, saved?.state.rift);
    const notice = (id: string, said: Said) => this.tell(id, said);
    this.dojo = new Dojo(this.zone, this.actors, notice);
    this.drills = new Drills(this.zone, notice);
    this.versus = new Versus(
      this.zone,
      this.actors,
      notice,
      (id) => this.rooms.occupied(id),
      boot.arena && ((ids, arms, even) => this.emit({ op: 'pact', ids, pact: { arms, even } })),
    );
    this.rooms = new Rooms(this.zone, this.actors, notice, boot.hunts ?? huntLimit);
    if (!saved && legacy && area === 'shore') {
      this.zone.t = legacy.t;
      this.zone.restoreGate(legacy.state);
    }
  }
  get clock() {
    return this.zone.t;
  }
  get population() {
    return this.zone.people.size;
  }
  get hunts() {
    return this.rooms.hunting;
  }
  private join(seat: Seat, trip?: Crossing) {
    const { id, hero, place, connected, epoch } = seat,
      z = this.zone;
    if (place.area !== z.area) throw Error('Wrong area');
    const p = z.join(id, hero, place);
    // Only a staged, newly owned seat can carry unfinished time. A change of
    // companion in transit, an ordinary login or a replay cannot grant it.
    const ride = seat.back?.ride ?? trip?.seats.find(([who, from]) => who === id && from.owner + 1 === place.owner)?.[2];
    if (ride && animals(hero)?.pet === ride.pet) p.petTicks = ride.ticks;
    if (seat.back?.truce) p.truce = z.t + truce;
    const a = new Actor(p, place.owner, epoch);
    this.actors.set(id, a);
    p.hp = Math.min(p.max, place.hp);
    p.session = connected;
    p.auto = place.auto ?? true;
    p.kept = !!place.kept;
    const now = Date.now();
    const remaining = (until: number) => Math.max(0, Math.ceil(((until - now) * HZ) / 1000));
    if (p.hp <= 0) p.dead = z.t + Math.max(1, remaining(place.readyAt));
    for (const k of ['dash', 'cast', 'cool', 'combat'] as const) p[k] = z.t + remaining(place.until?.[k] ?? 0);
    for (const slot of SLOTS) if (place.rests?.[slot]) p.rests[slot] = z.t + remaining(place.rests[slot]);
    const { load } = seat.back ?? {};
    if (load && !p.dead) Object.assign(p, { souls: load.souls, blessing: z.t + remaining(load.blessing) });
  }
  private checkpoint() {
    const z = this.zone;
    const events = z.settlements.splice(0);
    const blocking = events.some((e) => !!e.gate || !!e.passage || !!e.match || (!!e.trail && e.trail.stage === undefined));
    this.waiting ||= blocking;
    const positions: Positions = [];
    for (const [id, c] of this.actors) if (!c.frozen) positions.push([id, c.location(z)]);
    this.emit({ op: 'persist', at: clockMs(), state: z.snapshot(), tick: z.t, events, positions, blocking });
  }
  ask(q: Question): Positions {
    const z = this.zone;
    if (q.op === 'flush') {
      for (const p of z.people.values()) stopHunt(z, p, 'tidings.haltServer');
      this.versus.close();
      this.stopped = true;
      this.checkpoint();
      return [];
    }
    requireRule(!this.stopped && !this.paused && !this.waiting, 'refusals.saving');
    if (q.op === 'stage') {
      const { trip, accounts } = q;
      const now = Date.now();
      let held = 0;
      for (const [k, v] of this.staged) {
        if (v.expires <= now) this.staged.delete(k);
        else held += v.seats.length;
      }
      requireRule(
        trip.to === z.area && trip.expires > now && this.actors.size + held + trip.seats.length <= this.limit,
        'refusals.noRoom',
      );
      requireRule(
        trip.seats.every(
          ([id, place]) =>
            !this.actors.has(id) &&
            accounts.some(
              (a) =>
                a.id === id &&
                a.place.area === trip.from &&
                a.place.owner === place.owner &&
                a.hero.quests.includes('ferry'),
            ),
        ),
        'refusals.badCheckpoint',
      );
      // A staged party has no simulated avatar, input channel or frame until the database grants ownership.
      this.staged.set(trip.ticket, trip);
      return [];
    }
    if (q.op === 'book') throw Error('No rooms here');
    const party = q.ids.map((id) => this.actors.get(id));
    if (q.op === 'depart') return this.depart(party, q.named, q.tower);
    requireRule(
      party.every(
        (c) =>
          c &&
          c.p.session &&
          !c.frozen &&
          !c.parked &&
          !this.rooms.occupied(c.p.id) &&
          !c.p.dead &&
          boarding(c.p, z.area, c.p.hero.quests.includes('ferry'), c.p.combat > z.t) === 'ready',
      ),
      'refusals.boatAll',
    );
    return party.map((member) => {
      member!.frozen = q.ticket;
      return this.lift(member!);
    });
  }
  /** Takes somebody off the ground and tells where they stood, and how long their companion has been out. */
  private lift(c: Actor): Positions[number] {
    const { zone: z } = this,
      { p } = c;
    stopHunt(z, p, 'tidings.haltRegion');
    p.walk = undefined;
    p.mounted = false;
    p.input = neutral();
    z.remove(p.id);
    const pet = animals(p.hero)?.pet;
    const position: Positions[number] = [p.id, c.location(z)];
    if (pet && p.petTicks > 0) position[2] = { pet, ticks: p.petTicks };
    return position;
  }
  /** Into the arena, or through its gate into the Tower. What is asked for is what any private fight asks for, and for the
   * arena it does not matter where they stand. */
  private depart(party: (Actor | undefined)[], named = false, tower = false) {
    const { zone: z } = this;
    for (const c of party) {
      requireRule(c && c.p.session && !c.frozen, 'refusals.crossing');
      const { p } = c,
        // Both of two who have agreed are told what holds one of them back, so it has to be said whom.
        ask = (ok: boolean, why: PlainCode) => requireRule(ok, named ? joined(say('refusals.who', { who: p.name }), say(why)) : why);
      ask(!p.dead && p.hp > 0, 'refusals.riseFirst');
      ask(!tower || atTower(p, z.area), 'towerGate.far');
      ask(!this.versus.playing(p.id), 'refusals.fighting');
      ask(!this.rooms.occupied(p.id), 'refusals.leaveQueue');
      ask(!this.dojo.active(p.id) && !c.parked, 'refusals.borrowedSet');
      ask(!p.hero.journey?.wallet?.deal, 'refusals.endDeal');
      // Whoever is still being chased has to shake it off on foot, like everybody else.
      const chased = [...z.mobs.values()].some((m) => m.target === p.id && m.hp > 0);
      ask(p.combat <= z.t && !chased, 'refusals.leaveFight');
    }
    return party.map((member) => {
      const c = member!,
        { id } = c.p;
      this.drills.stop(id);
      this.versus.remove(id);
      this.rooms.remove(id);
      const position = this.lift(c),
        { souls, blessing } = c.p;
      // They stand where they stood, so they have not gone home with these.
      if (souls || blessing > z.t)
        position[3] = { souls, blessing: blessing > z.t ? Date.now() + Math.ceil(((blessing - z.t) * 1000) / HZ) : 0 };
      this.actors.delete(id);
      return position;
    });
  }
  handle(m: Instruction) {
    const z = this.zone;
    if (m.op === 'join') {
      const trip = m.ticket ? this.staged.get(m.ticket) : undefined;
      if (m.ticket) this.staged.delete(m.ticket);
      for (const seat of m.seats) this.join(seat, trip);
      return;
    }
    if (m.op === 'pause') {
      this.paused = m.value;
      if (this.paused)
        for (const { p } of this.actors.values()) {
          p.input = neutral();
          stopHunt(z, p, 'tidings.haltPause');
          p.walk = undefined;
          p.slashUntil = p.castUntil = -1;
          p.lastInput = z.t - HZ;
        }
      return;
    }
    if (m.op === 'limit') {
      this.limited = this.rooms.pressed = m.value;
      return;
    }
    if (m.op === 'settled') {
      this.waiting = false;
      for (const asked of this.held.splice(0)) this.handle(asked);
      return;
    }
    if (m.op === 'release') {
      this.staged.delete(m.ticket);
      for (const [id, c] of this.actors)
        if (c.frozen === m.ticket) {
          if (m.committed) this.actors.delete(id);
          else {
            c.frozen = '';
            z.people.set(id, c.p);
            c.interest.clear();
          }
        }
      return;
    }
    const c = this.actors.get(m.id);
    if (!c) return;
    const p = c.p;
    if (m.op === 'remove') {
      this.dojo.stop(m.id);
      this.drills.stop(m.id);
      this.versus.remove(m.id);
      this.rooms.remove(m.id);
      stopHunt(z, p, 'tidings.haltLeft');
      z.remove(m.id);
      this.actors.delete(m.id);
    } else if (m.op === 'presence') {
      c.epoch = m.epoch;
      c.seq = 0;
      c.interest.clear();
      stopHunt(z, p, 'tidings.haltSession');
      this.drills.stop(m.id);
      p.session = m.connected;
      p.mounted = false;
      p.walk = undefined;
      p.input = neutral();
      if (!m.connected && !c.frozen) this.checkpoint();
    } else if (m.op === 'update') {
      const actor = (this.dojo.active(m.id) || this.versus.playing(m.id)) && c.parked ? c.parked : p;
      if (
        actor.hero.version < m.hero.version ||
        (m.hero.linked && !actor.hero.linked && actor.hero.version === m.hero.version)
      ) {
        const doors = (h: Hero) => h.journey?.book.passed ?? 0;
        // Everybody on the dock sees somebody go through a door, not only read about it.
        if (enabled(m.hero, 'classes') && doors(m.hero) > doors(actor.hero)) z.emit('ascend', actor);
        const souls = (h: Hero) => h.journey?.relics?.taken.length ?? 0;
        if (enabled(m.hero, 'relics') && souls(m.hero) > souls(actor.hero)) z.emit('ascend', actor, 1);
        equip(actor, m.hero);
        this.drills.renew(actor);
      }
    } else if (m.op === 'sync') c.interest.clear();
    else if (m.op === 'latency') p.latency = m.ticks;
    else if (m.op === 'part') {
      // The way may still wait behind a save. It was asked for by a party that is over.
      const after = (h: Instruction) => h.op === 'action' && h.id === m.id && h.request.arg.startsWith('walk:ally:');
      this.held = this.held.filter((h) => !after(h));
      if (p.walk?.after) this.halt(p, say('tidings.ledNoMore'));
    } else if (m.op === 'call') c.interest.call = m.call && { ...m.call, until: z.t + callFor * HZ };
    else if (!c.frozen && !this.stopped && !this.paused && p.session) {
      if (m.op === 'input') {
        const d = m.data;
        if (d.keys || Math.hypot(d.x, d.z) > 0.1) {
          p.walk = undefined;
          stopHunt(z, p, 'tidings.haltHand');
        }
        p.input = { x: d.x, z: d.z, keys: p.input.keys | d.keys, ...(d.held && { held: d.held }) };
        p.lastInput = z.t;
        c.seq = m.seq;
      } else if (m.op === 'action' && m.request.epoch === c.epoch) {
        if (this.waiting) {
          stopHunt(z, p, 'tidings.haltStopped');
          this.held.push(m);
          return;
        }
        try {
          this.action(c, m.request, m.party);
        } catch (e) {
          if (!(e instanceof RuleError)) throw e;
          this.emit({ op: 'notice', id: p.id, ...spoken(e.said), refused: true });
        }
      }
    }
  }
  private tell(id: string, said: Said) {
    this.emit({ op: 'notice', id, ...spoken(said) });
  }
  private action(c: Actor, d: Action, party: string[] = [c.p.id]) {
    const { p } = c,
      z = this.zone,
      arg = d.arg;
    const note = (said: Saying) => this.tell(p.id, said);
    if (p.walk) {
      p.walk = undefined;
      p.input = neutral();
    }
    stopHunt(z, p, 'tidings.haltStopped');
    if (arg === 'halt') return;
    if (!/^(walk|hall|vs):|^ride$/.test(arg)) p.truce = 0;
    if (arg === 'study:stop') return this.dojo.stop(p.id);
    if (arg === 'study:try') return this.dojo.take(p.id);
    if (arg.startsWith('study:do:')) return this.dojo.act(p.id, arg.slice(9));
    requireRule(!this.dojo.active(p.id), 'refusals.borrowedSet');
    if (arg.startsWith('study:')) {
      requireRule(!this.rooms.occupied(p.id), 'refusals.leaveQueue');
      return this.dojo.start(p.id, arg.slice(6));
    }
    if (arg.startsWith('vs:')) {
      requireRule(!this.rooms.occupied(p.id), 'refusals.leaveQueue');
      return this.versus.action(p.id, arg, party);
    }
    requireRule(!this.versus.playing(p.id), 'refusals.fighting');
    if (arg.startsWith('hall:')) {
      requireRule(
        /^hall:read(:|$)/.test(arg) ||
          arg.startsWith('hall:safe:') ||
          (!this.rooms.occupied(p.id) && !p.dead && p.hp > 0 && p.combat <= z.t),
        'refusals.returnAfterMatch',
      );
      // Trouble in a dungeon can be named on the spot. A block ends the shared team at once, while the fight that is on
      // goes on for everybody, and the two are not matched for the next stage.
      const mates = this.rooms.mates(p.id);
      const active = [...z.people.values()].filter((m) => m.session && !m.dead && !m.trip);
      const dock = active
        .filter((m) => z.area === 'shore' && m.combat <= z.t && distance(m, origin) < 14 && !this.rooms.occupied(m.id))
        .map((m) => m.id);
      const near = mates ?? active.filter((m) => m.id !== p.id && distance(m, p) <= 32).map((m) => m.id);
      const close = active.filter((m) => m.id !== p.id && distance(m, p) <= 5 && dock.includes(m.id)).map((m) => m.id);
      const about = active.map((m) => m.id);
      this.emit({ op: 'command', id: p.id, request: d, owner: c.owner, hall: { dock, near, close, about } });
      return;
    }
    requireRule(!p.hero.journey?.wallet?.deal, 'refusals.endDeal');
    if (arg.startsWith('run:drop:')) {
      requireRule(this.rooms.idle(p.id), 'refusals.standAtDock');
      this.emit({ op: 'command', id: p.id, owner: c.owner, request: d });
      return;
    }
    if (arg.startsWith('run:') || c.parked) return this.rooms.action(p.id, arg, party);
    requireRule(!this.rooms.occupied(p.id), 'refusals.leaveQueue');
    if (arg.startsWith('trip:')) return beginHunt(z, p, arg);
    if (arg === 'ride') {
      requireRule(
        !p.dead &&
          p.hp > 0 &&
          z.t >= p.combat &&
          p.free <= z.t &&
          z.t >= p.endDash &&
          p.until <= z.t &&
          animals(p.hero)?.mount &&
          onRoad(p, z.area, z.winter),
        'refusals.rideOnRoad',
      );
      p.mounted = !p.mounted;
      p.travelMark = '';
      note(say(p.mounted ? 'tidings.mounted' : 'tidings.dismounted'));
      return;
    }
    if (!arg.startsWith('walk:')) p.mounted = false;
    if (arg === 'revive' || arg === 'stone') {
      requireRule(z.respawn(p, arg === 'stone'), 'refusals.cannotRise');
      this.checkpoint();
      return;
    }
    requireRule(!p.dead, 'refusals.riseFirst');
    if (/^train(:|$)/.test(arg)) {
      requireRule(z.area === 'shore' && c.near(places.dummy, 3), 'refusals.atDummy');
      this.drills.start(p, arg);
      return;
    }
    requireRule(z.t >= p.combat, 'refusals.leaveFight');
    const h = p.hero;
    if (arg.startsWith('ward:')) {
      const [, post, end] = arg.split(':');
      requireRule(z.area !== 'lake' || !['ice', 'crossing'].includes(post), 'refusals.postTooFar');
      p.artState.ward = placeWard(h, { area: z.area, x: p.x, z: p.z }, post, z.t, HZ, end);
      note(say('tidings.wardSet'));
      return;
    }
    if (arg.startsWith('walk:')) {
      requireRule(enabled(h, 'routes'), 'refusals.noGuide');
      const ally = /^walk:ally:([\w-]{1,64})$/.exec(arg)?.[1];
      let walk;
      if (ally) {
        requireRule(ally !== p.id && party.includes(ally), 'refusals.onlyParty');
        const friend = this.whereabouts(ally);
        requireRule(friend, 'refusals.mateElsewhere');
        walk = startFollow(p, arg.slice(5), friend, this.terrain(p), z.t);
      } else walk = startWalk(p, arg.slice(5), this.terrain(p), z.t);
      requireRule(walk, 'refusals.roadClosed');
      p.walk = walk;
      p.lastInput = z.t;
      return;
    }
    if (arg.startsWith('path:')) {
      requireRule(h.journey?.active, 'refusals.pathClosed');
      const site: Site = { ...this.terrain(p), x: p.x, z: p.z };
      if (z.areaPreview) site.areaPreview = true;
      this.emit({ op: 'command', id: p.id, owner: c.owner, request: d, site });
      return;
    }
    if (arg === 'salute') {
      requireRule(canGreet(h.xp), h.journey?.active ? 'refusals.feastRealm' : 'refusals.feastLevel');
      requireRule(z.t >= p.greetAt && z.t >= p.free && z.t >= p.endDash, 'refusals.waitBeat');
      p.greetAt = z.t + 4 * HZ;
      p.anim = greetingClip;
      p.until = z.t + greetingTicks;
      return;
    }
    if (arg === 'bell-dock' || arg === 'bell-shrine') {
      const road = bellRoad(z.area, p, h.quests);
      requireRule(road?.action === arg, 'refusals.bellThenWalk');
      p.x = lakePlaces[road.to].x;
      p.z = lakePlaces[road.to].z;
      this.checkpoint();
      note(say('tidings.shortcut', { place: spot('lake', arg.slice(5)) }));
      return;
    }
    if (z.area === 'shore') {
      if (arg === 'bridge-home') {
        requireRule(c.near(places.bridge) && h.quests.includes('bridge'), 'refusals.bridgeUp');
        Object.assign(p, origin);
        p.hp = p.max;
        p.souls = 0;
        this.checkpoint();
        return;
      }
      if (arg === 'summon') {
        requireRule(c.near(places.boss) && h.quests.includes('lake'), 'refusals.bellNear');
        requireRule(z.summon(p.id), 'refusals.wardenBusy');
        this.checkpoint();
        return;
      }
    }
    const stone = c.near(places.shrine, 8);
    const quest = (ok: boolean, done: PlainCode) => {
      requireRule(ok && !h.quests.includes(arg), 'refusals.notYet');
      return say(done);
    };
    let said: Saying | undefined;
    if (z.area === 'lake') said = quest(arg === 'lake' && c.near(lakePlaces.shrine), 'tidings.wayOpened');
    else if (arg === 'shrine') said = quest(stone, 'tidings.tabletKept');
    else if (arg === 'bridge') said = quest(c.near(places.bridge), 'tidings.bridgeDown');
    else if (arg === 'bamboo')
      said = quest(c.near(places.grove) && h.quests.includes('bridge'), 'tidings.firstLamp');
    else if (arg === 'ferry')
      said = quest(c.near(places.ferry, 4) && h.quests.includes('gate'), 'tidings.threeLamps');
    else
      requireRule(
        c.near(places.forge, 12) || (stone && !h.rootKnown && ['focus', 'pursuit'].includes(arg)),
        'refusals.atForgeSoon',
      );
    const atShrine =
      arg === 'lake'
        ? [...this.actors.values()]
            .filter((a) => a !== c && a.p.session && a.p.hp > 0 && !a.p.dead && !a.frozen && a.near(lakePlaces.shrine, 8))
            .map((a) => a.p.id)
        : undefined;
    const guide = arg === 'shrine' ? this.escort.guide(p.id) : undefined;
    this.emit({ op: 'command', id: p.id, owner: c.owner, request: d, quest: said, atShrine, guide });
  }
  /** Where a party member stands, which is what the party page tells as well: the body left behind, never a room. */
  private whereabouts(id: string) {
    const c = this.actors.get(id);
    return c && !c.frozen && c.p.session ? (c.parked ?? c.p) : undefined;
  }
  /** To everybody who is in the field, and nobody who is in a fight or a room of his own. */
  private announce(said: Saying) {
    for (const [id, c] of this.actors)
      if (c.p.session && !c.frozen && !c.parked && !this.dojo.active(id) && !this.versus.playing(id) && !this.rooms.occupied(id))
        this.tell(id, said);
  }
  private halt(p: Fighter, said: Saying) {
    p.walk = undefined;
    p.input = neutral();
    this.tell(p.id, said);
  }
  private terrain(p: Fighter) {
    const z = this.zone;
    return { area: z.area, winter: z.winter, iceOpen: z.iceOpen || p.hero.quests.includes('lake') };
  }
  private direct(p: Fighter) {
    const z = this.zone;
    if (!p.walk) return;
    const danger = [...z.mobs.values()].some((m) => m.warn > z.t && m.kind !== 'dummy' && distance(m, p) < m.radius + 2);
    const reason =
      !p.session || p.dead || z.t - p.lastInput > HZ || !enabled(p.hero, 'routes')
        ? say('tidings.ledStopped')
        : z.t < p.combat
          ? say('tidings.ledIntoFight')
          : danger
            ? say('tidings.ledIntoBlow')
            : p.walk.after
              ? this.accompany(p, p.walk)
              : steer(p, p.walk, this.terrain(p), z.t);
    if ('code' in reason) this.halt(p, reason);
    else p.input = { ...reason, keys: 0 };
  }
  private accompany(p: Fighter, walk: Walk) {
    const friend = this.whereabouts(walk.target.slice(5));
    if (!friend) return say('tidings.mateGone');
    return follow(p, walk, friend, this.terrain(p), this.zone.t) ?? say('tidings.mateReached', { who: friend.hero.name });
  }
  step() {
    if (this.paused || this.stopped || this.waiting) return;
    const z = this.zone;
    this.tickCount++;
    if (z.area === 'lake') z.winter = Math.floor(Date.now() / 3600000) % 2 === 0;
    if (
      !z.people.size &&
      !this.dojo.busy &&
      !this.versus.busy &&
      !this.rooms.busy &&
      !z.settlements.length &&
      z.gate.phase === 'ready'
    ) {
      z.t++;
      return;
    }
    const previous = z.gate,
      { phase, layer } = previous,
      deaths = z.deaths,
      rift = z.rift?.camp;
    for (const p of z.people.values())
      if (p.trip) directHunt(z, p);
      else if (p.walk) this.direct(p);
    z.step();
    if (z.rift?.camp !== undefined && rift === undefined) this.announce(opens(z.area, z.rift.camp));
    this.rooms.step();
    this.versus.step();
    if (z.area === 'shore' && this.tickCount % HZ === 0) {
      this.escort.step(Date.now());
      watchHands(z);
    }
    this.dojo.step();
    this.drills.step();
    if (deaths !== z.deaths) for (const p of z.people.values()) if (p.dead) stopHunt(z, p, 'tidings.haltFell');
    if (phase === 'fight' && z.gate.phase === 'rest') {
      const won = z.t < previous.end;
      for (const [id, c] of this.actors) {
        const mark = previous.marks[id];
        if (c.frozen || !c.p.session || (!mark && !c.near(places.gate, 24)) || (won && gateRank(mark, z.t))) continue;
        this.tell(id, say(!won ? 'tidings.gateStands' : mark?.beats.length ? 'tidings.gateIdle' : 'tidings.gateNoShare'));
      }
    }
    if (
      z.settlements.length ||
      phase !== z.gate.phase ||
      layer !== z.gate.layer ||
      deaths !== z.deaths ||
      this.tickCount % (phase === 'fight' ? HZ : HZ * 10) === 0
    )
      this.checkpoint();
    const early = this.tickCount % 4 !== 0;
    if (this.waiting || (early && !z.urgent.size)) return;
    const at = clockMs(),
      now = Date.now(),
      updates: Update[] = [];
    for (const [id, c] of this.actors) {
      if (c.frozen || (early && !z.urgent.has(id))) continue;
      const p = c.p;
      if (!p.session && this.tickCount % HZ !== 0) continue;
      updates.push({
        id,
        epoch: c.epoch,
        place: c.location(z, now),
        max: (c.parked ?? p).max,
        duel: this.versus.playing(id) || !!this.dojo.active(id) || undefined,
        engaged: this.rooms.occupied(id) || undefined,
        payload: p.session
          ? encodeFrame(
              this.dojo.view(
                id,
                this.versus.view(
                  id,
                  this.rooms.view(
                    id,
                    c.interest.frame(
                      this.dojo.active(id)?.z ?? this.versus.zone(id) ?? this.rooms.zone(id),
                      p,
                      c.seq,
                      this.limited,
                      early,
                      enabled((c.parked ?? p).hero, 'skills'),
                    ),
                  ),
                ),
              ),
            )
          : undefined,
      });
    }
    if (updates.length && !this.waiting) this.emit({ op: 'frames', updates, at });
    if (!early) {
      z.events.length = 0;
      this.rooms.clearEvents();
      this.versus.clearEvents();
      this.dojo.clearEvents();
    }
  }
}
