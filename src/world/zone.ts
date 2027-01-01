import { animals, onRoad, waypoint } from './animals';
import { rebate, rebateCap } from './resources';
import { aim, equippedArt, wantsShown, wardReach, type Art } from './arts';
import { nearestMark } from './navigation';
import { breath, embers, wornRelics } from './relics';
import { applied } from './workshop';
import { array, burnt, callingOf, edge, leap, lunge, moves, rush, stride, stroke, type Calling } from './callings';
import { gaitOf, lackOf, type Ground } from './crafts/craft';
import { ask, isAdept } from './crafts/rules';
import { grand } from './crafts/seal';
import { getUp, goDown } from './downs';
import { combos, frameData, heavies, lordly, moveOf, outOf, paced, posture, second, steadied, type Heavy } from './moves';
import { homeOf, pressed, refusal, refusedFor, skillIn, slotsOf, type Skill } from './skills';
import { enabled, wantsField, type FieldEvent } from './journey';
import { Grounds, prayer, trigger } from './huntingGrounds';
import type { Open, Rift } from './rift';
import { AEGIS, BLADES, ENEMIES, PARRY, PLAYER, SLASH } from '../game/config';
import { bladeTier, canSpread, current, resolveHero, type Area, type Family, type Hero, type Reward, type Weapon } from './build';
import {
  actor,
  craftFor,
  gateDamage,
  gateRank,
  participationWindow,
  player,
  recentCredit,
  recordBeat,
  resolveHits,
  type Contribution,
  type Fighter,
  type Hit,
  type Marks,
} from './hits';
import {
  blowOf,
  fallTicks,
  greetingClip,
  HZ,
  key,
  neutral,
  wardenLimit,
  type Effect,
  type Frame,
  type GateInfo,
  type Pose,
} from './protocol';
import {
  bruteCamp,
  camps,
  constrain,
  distance,
  fallLength,
  lakePlaces,
  move,
  nearer,
  offset,
  origin,
  places,
  safe,
  toward,
  trees,
  underBamboo,
  winterCamps,
  within,
  type Point,
} from './shore';
import type { LordKind } from './lords';
import { say } from './say';
import type { Slot } from '../slots';
import { follow, guardAt, perfect } from './timing';
import { threatened, windup } from './telegraph';
import { beginMove, endMove, fellTo, fieldHP, type Pattern } from './warden';
import { movable, Reactions, separate } from './reactions';
import { stance, Stances } from './stances';

type EnemyKind = 'husk' | 'wisp' | 'brute' | 'warden' | 'gate' | 'dummy' | LordKind;
export type Mob = Pose & {
  kind: EnemyKind;
  home: Point;
  target: string;
  next: number;
  lock: number;
  born: number;
  respawn: number;
  child: boolean;
  extras: boolean;
  reserveFor?: number;
  reserveSlot?: number;
  credit: Record<string, Contribution>;
  circle?: { members: string[]; untouched: string[] };
  pattern?: Pattern;
  /** Moved by the fight it belongs to, not by the field. */
  led?: true;
  /** Under water, or up in the air: nothing reaches it. */
  away?: boolean;
  /** An ambush can spring only once per life. */
  awake?: boolean;
  /** A shortened timer still remembers the original defeat tick for reserves and rollback. */
  defeatedAt?: number;
};
type Stalk = { guided?: string; hand?: boolean; angle: number; lands: number; owner: string; back: number };
type Missile = Point & {
  automatic?: import('./expedition').Stamp;
  reply?: string;
  replyAt?: number;
  owner: string;
  family: Family;
  target: string;
  power: number;
  expires: number;
};
/** A circle of Bày Trận, with one or two systems in it. */
export type Ring = Point & {
  /** Its own number, by which a page knows it wherever it goes. */
  id: number;
  radius: number;
  began: number;
  automatic?: import('./expedition').Stamp;
  reply?: string;
  replyAt?: number;
  owner: string;
  /** `power` is that of one use of a sword's second button. */
  systems: { family: Family; power: number }[];
  beats: number;
  beat: number;
  next: number;
  /** Until when it does not go out, because a skill of hers still needs it. */
  held?: number;
  /** Đại Trận has widened it, and it beats harder. */
  grown?: true;
  /** In a match: which of the two numbers its signs have, so that the one she draws next is not taken for it. */
  turn?: 0 | 1;
};
/** What an event has to say about the skill it belongs to. Only pages of version 3 are told. */
type Origin = { skill: string; id: string; began: number; ring?: number; radius?: number };
type Blow = Pick<Missile, 'automatic' | 'reply' | 'replyAt' | 'power'> & { family?: Family };
export type Grants = Record<string, Reward>;
export type GateState = {
  result?: GateInfo['result'];
  shares?: Record<string, NonNullable<GateInfo['share']>>;
  phase: GateInfo['phase'];
  end: number;
  layer: number;
  cracks: number;
  marks: Record<string, Marks>;
  id: string;
  breath: number;
  broken: boolean;
  opens: number;
  hp: number;
  max: number;
  shards: number;
};
export type Settlement = {
  practice?: import('./teaching').Mastery;
  shown?: import('./arts').Shown;
  match?: import('./versus').Match;
  passage?: import('./runs').Passage;
  hunt?: import('./expedition').HuntEvent;
  trail?: import('./hunts').HuntPart;
  field?: FieldEvent[];
  grants: Grants;
  gate?: GateState;
};
export type ZoneState = {
  area: Area;
  epoch: string;
  serial: number;
  bossReady: number;
  iceUntil: number;
  stalks: Stalk[];
  mobs: Mob[];
  gate: GateState;
  rift?: Open;
};
export const emptyGate = (): GateState => ({
  phase: 'ready',
  end: 0,
  layer: 1,
  cracks: 0,
  marks: {},
  id: '',
  breath: 0,
  broken: false,
  opens: 0,
  hp: 0,
  max: 0,
  shards: 0,
});
const sec = (n: number) => Math.round(n * HZ);
const campRespawn = sec(75);
// The first-zone Brute guards a regular camp. Keep the lake's 330 HP encounter intact.
const groveBruteHP = 220;
const here = ({ x, z }: Point) => ({ x, z });
const alive = (p: Fighter) => !p.dead && p.hp > 0;
const strikes = (p: Point, angle: number, target: Point, arc: number) =>
  Math.cos(angle - toward(p, target)) >= Math.cos(arc);
export const eligible = (f: Fighter, e: Point, t: number) => distance(f, e) <= 24 && f.lastActive >= t - sec(15);
/** An idle enemy looks around on every sixth tick, each on its own: the number in its id, modulo six. */
const turnOf = (id: string) => {
  let n = 0;
  for (let i = 1; i < id.length; i++) n = (n * 10 + id.charCodeAt(i) - 48) % 6;
  return n;
};
/** From when on he can dash again. */
export const dashFrom = (p: Fighter) => Math.max(p.endDash, p.spare ? 0 : p.dash, outOf(p));
/** When the skill in this slot is ready again. */
export const readyAt = (p: Fighter, slot: Slot) => (slot === homeOf(p.calling) ? p.cast : (p.rests[slot] ?? 0));
/** Ticks until then, of every skill that still rests. */
export const restsOf = (p: Fighter, t: number): Partial<Record<Slot, number>> =>
  Object.fromEntries(slotsOf(p.calling, p.craft).flatMap((slot) => (readyAt(p, slot) > t ? [[slot, readyAt(p, slot) - t]] : [])));
const freshTry = { hits: 0, since: -1, camp: -1, kills: 0 };
/** Death, another set and every private fight end the ward, the open window and the camp being timed. */
export function clearArt(p: Fighter) {
  p.noTargetUntil = -1;
  Object.assign(p.artState, { ward: undefined, turn: -1, angle: 0, target: '', chase: -1, cut: '', ...freshTry });
}
export function equip(p: Fighter, h: Hero) {
  if (animals(h)?.pet !== animals(p.hero)?.pet) p.petTicks = 0;
  if (animals(h)?.mount !== animals(p.hero)?.mount) p.mounted = false;
  if (
    callingOf(h) !== p.calling ||
    h.active !== p.hero.active ||
    JSON.stringify(equippedArt(h)) !== JSON.stringify(equippedArt(p.hero))
  )
    clearArt(p);
  const craft = craftFor(h);
  // What he has gathered in a fight stays with him, but not with another calling.
  if (!craft || !p.craft || craft.still !== p.craft.still || callingOf(h) !== p.calling) p.craft = craft;
  p.hero = h;
  p.calling = callingOf(h);
  p.skilled = enabled(h, 'skills');
  p.weapon = current(h).weapon as Weapon;
  if (!applied(h).light) p.lightStep = false;
  const exhausted = p.stats.poise - p.poise;
  p.stats = resolveHero(h);
  const { jade } = p.worn;
  p.worn = wornRelics(h);
  if (p.worn.robe !== 'shade') p.spare = false;
  // A breath that waits for a blow stays with the jade that keeps it.
  if (jade === 'calm' && p.worn.jade !== jade) p.still = 0;
  p.poise = Math.max(0, p.stats.poise - exhausted);
  p.max = p.stats.max;
  p.hp = Math.min(p.hp, p.max);
  p.name = h.name;
  p.style = h.style;
}

export interface Challenge {
  step(zone: Zone): void;
  strike(m: Mob): void;
  /** Whether he is who the others here follow, so that his usual blows are heavy ones. */
  chief(m: Mob): boolean;
  hurt?(id: string): void;
  damage(m: Mob, hits: Hit[]): number;
  /** Blows that only this fight knows of, for a guard: when each reaches him, and from where. */
  coming?(p: Fighter): (Point & { warn: number })[];
  /** Whether he may be another than he seems, so that only whoever asks for it strikes him. */
  veiled?(m: Mob): boolean;
  view(): import('./runs').Outing;
}
/** A blow whose shape and weight its own fight knows. */
export type Aimed = {
  reaches(p: Fighter): boolean;
  damage: number;
  /** No guard turns it. */
  firm?: true;
  /** What it does to whoever cannot stand up to it. */
  heavy?: Heavy;
};
export class Zone {
  readonly reactions = new Reactions();
  readonly stances = new Stances();
  private bufferedDash = new WeakMap<Fighter, { at: number; face: number }>();
  challenge?: Challenge;
  /** Told of each blow of the dummy that reached somebody in training: answered, or a hit. */
  drill?: (p: Fighter, answered: boolean) => void;
  /** The lesson reads both targets before a blade at point-blank range can land on this same tick. */
  onVolley?: (p: Fighter, targets: readonly Mob[]) => void;
  readonly people = new Map<string, Fighter>();
  get online() {
    let count = 0;
    for (const p of this.people.values()) if (p.session) count++;
    return count;
  }
  readonly mobs = new Map<string, Mob>();
  readonly events: Effect[] = [];
  /** Recipients who should not wait up to three extra ticks for the normal snapshot. */
  readonly urgent = new Set<string>();
  /** Set only in a match, where nobody is struck by surprise: for so many ticks a blow is shown that nobody's wind-up tells of. */
  readonly notice: number = 0;
  /** Set only in a match. Ordinary field combat has no sides. */
  opposed?: (viewer: string, actor: string) => boolean;
  private readonly audience = new WeakMap<Effect, string | Map<string, number>>();
  private readonly origins = new WeakMap<Effect, Origin>();
  readonly settlements: Settlement[] = [];
  spectators = new Map<string, Fighter>();
  readonly stalks: Stalk[] = [];
  readonly flying: Missile[] = [];
  readonly rings: Ring[] = [];
  private lastRing = 0;
  readonly hits = new Map<Mob, Hit[]>();
  /** Who has slipped away from a foe with the jade of the fox. It does not see them until they have struck it. */
  private readonly lost = new WeakMap<Mob, Set<string>>();
  /** When somebody last struck a foe of the field. */
  private readonly struck = new WeakMap<Fighter, number>();
  gate = emptyGate();
  deaths = 0;
  t = 0;
  winter = true;
  iceUntil = 0;
  get iceOpen() {
    return !this.winter || this.iceUntil > this.t;
  }
  activeCamps: number[] = [];
  campWait?: number[];
  private serial = 0;
  private readonly crowdedSince = new Map<number, number>();
  private readonly busyCamps = new Map<number, number>();
  /** How many already strike at somebody, up close and from afar. */
  private readonly beset = { near: new Map<string, number>(), far: new Map<string, number>() };
  private groveRespawn?: Mob;
  private bossReady = 0;
  private warden?: Mob;
  readonly grounds?: Grounds;
  /** Only in a region, and only while the feature is on. */
  rift?: Rift;
  constructor(
    readonly area: Area,
    readonly epoch: string,
    /** Inherited by private rooms. Re-read from Boot on restore, never checkpointed. */
    readonly areaPreview = false,
  ) {
    const sites = area === 'shore' ? camps : winterCamps;
    for (const [i, c] of sites.entries()) {
      // Swap one Husk in place to preserve camp size and stable spawn IDs.
      const hasBrute = area === 'lake' || i === bruteCamp;
      for (let j = 0; j < 4; j++)
        this.spawn(j === 3 ? 'wisp' : hasBrute && j === 2 ? 'brute' : 'husk', offset(c, j * 1.57, 2.4));
      // Keep the original spawn order, including the first two reserves, for saved encounter IDs.
      if (i === 1 || i === 6)
        for (let j = 0; j < 4; j++) {
          const reserve = this.spawn('husk', offset(c, j * 1.57, 7));
          reserve.extras = true;
          reserve.reserveFor = i;
          reserve.reserveSlot = j;
        }
    }
    if (area === 'lake') this.spawn('brute', offset(lakePlaces.ice, 0, 6));
    if (area === 'shore') {
      this.spawn('dummy', places.dummy);
      if (areaPreview) {
        this.grounds = new Grounds();
        this.grounds.bind([...this.mobs.values()]);
      }
      for (const _ of trees) this.stalks.push({ angle: 0, lands: 0, owner: '', back: 0 });
    }
  }
  join(id: string, h: Hero, pos: Point = origin) {
    const p = player(id, h, pos);
    if (distance(p, origin) < 1) {
      for (let i = 0; i < 24 && [...this.people.values()].some((other) => distance(other, p) < 1.6); i++) {
        Object.assign(p, offset(origin, 1.57 + i * 2.4, 2.6 + Math.floor(i / 6) * 1.7));
      }
    }
    this.people.set(id, p);
    return p;
  }
  remove(id: string) {
    const p = this.people.get(id);
    if (p) {
      ask('left', this, p);
      p.doing = undefined;
    }
    this.people.delete(id);
    this.flying.splice(0, this.flying.length, ...this.flying.filter((m) => m.owner !== id));
    this.lift(...this.drawn(id));
  }
  /** Base camps are deterministic. Only store changed spawns and event enemies. */
  snapshot(): ZoneState {
    return structuredClone({
      area: this.area,
      epoch: this.epoch,
      serial: this.serial,
      bossReady: this.bossReady,
      iceUntil: this.iceUntil,
      stalks: this.stalks,
      gate: this.gate,
      ...(this.rift?.now && { rift: this.rift.now }),
      mobs: [...this.mobs.values()].filter(
        (m) =>
          m.child ||
          m.kind === 'gate' ||
          m.kind === 'warden' ||
          m.born ||
          m.target ||
          m.hp !== m.max ||
          m.warn ||
          Object.keys(m.credit).length,
      ),
    });
  }
  static resume(state: ZoneState, tick: number, areaPreview = false) {
    const z = new Zone(state.area, state.epoch, areaPreview);
    z.t = tick;
    z.serial = Math.max(z.serial, state.serial);
    z.bossReady = state.bossReady;
    z.iceUntil = state.iceUntil;
    z.gate = state.gate;
    z.stalks.splice(0, z.stalks.length, ...state.stalks);
    for (const m of state.mobs) {
      if (!areaPreview) {
        if (m.defeatedAt !== undefined && !m.hp) m.respawn = Math.max(m.respawn, m.defeatedAt + campRespawn);
        delete m.defeatedAt;
        delete m.awake;
      }
      // Older checkpoints have a Husk in the grove Brute's slot. Finish
      // any active fight and respect the saved cooldown before replacing it.
      const base = z.mobs.get(m.id);
      if (z.area === 'shore' && base?.kind === 'brute' && m.kind === 'husk') {
        if (m.hp === m.max && !m.target && !m.warn && !Object.keys(m.credit).length) {
          base.born = m.born;
          base.next = m.next;
          continue;
        }
        z.groveRespawn = base;
      }
      if (m.kind === 'warden') {
        m.circle ??= { members: [], untouched: [] };
        if (!areaPreview && m.pattern) {
          // Preserve the fraction of health, never resolve a warning with a different shape after rollback.
          m.hp = Math.ceil(m.hp * ENEMIES.warden.hp / m.max);
          m.max = ENEMIES.warden.hp;
          m.anim = 'idle';
          m.until = m.warn = 0;
          m.next = tick + HZ;
          delete m.pattern;
        }
        z.warden = m;
      }
      if (m.extras && m.reserveFor === undefined) m.reserveFor = z.mobs.get(m.id)?.reserveFor;
      // Checkpoints can omit untouched reserves. Recover each slot from its
      // position for snapshots written before the two packs opened separately.
      if (m.reserveFor !== undefined && m.reserveSlot === undefined) {
        const center = (state.area === 'shore' ? camps : winterCamps)[m.reserveFor];
        const octant = (Math.round((toward(center, m.home) * 4) / Math.PI) + 8) % 8;
        m.reserveSlot = (octant % 2) * 4 + Math.floor(octant / 2);
      }
      // Never release an expired telegraph on players who have just reconnected.
      if (m.warn && m.warn <= tick) {
        m.warn = 0;
        m.next = tick + HZ;
      }
      z.mobs.set(m.id, m);
    }
    z.grounds?.bind([...z.mobs.values()]);
    return z;
  }
  spawn(kind: EnemyKind, home: Point, child = false): Mob {
    const id = 'm' + ++this.serial;
    const hp = kind === 'dummy' ? 999 : kind === 'brute' && this.area === 'shore' ? groveBruteHP : ENEMIES[kind].hp;
    const mob: Mob = {
      ...actor(id, kind, home, hp),
      kind,
      home: here(home),
      target: '',
      next: this.t + sec(1),
      lock: 0,
      born: this.t,
      respawn: 0,
      child,
      extras: false,
      credit: {},
    };
    this.mobs.set(id, mob);
    return mob;
  }
  /** Says who it was, so that a page can show him fall: he is gone from the region in this very tick. */
  felled(m: Mob) {
    this.emit('death', m, Number(m.id.slice(1)));
  }
  private source(m: Mob) {
    return this.epoch + '/' + this.area + '/' + m.id + '/' + m.born;
  }
  private enabled(m: Mob) {
    return !m.extras || (this.busyCamps.get(m.reserveFor ?? -1) ?? 0) > (m.reserveSlot ?? 0);
  }
  guarded(m: Mob) {
    return !!this.grounds?.guards(m, this.mobs);
  }
  visible(m: Mob) {
    return m.hp > 0 && !this.grounds?.waiting(m) && (this.enabled(m) || !!m.target || !!m.warn);
  }
  /** Whether anybody can tell where it is, and that it is this one. */
  plain(m: Mob) {
    return this.visible(m) && !m.away && !this.challenge?.veiled?.(m);
  }
  /** Somebody to whom something of his clings, as long as anybody can tell where that one is. */
  marked(_p: Fighter, id = ''): Mob | undefined {
    const m = this.mobs.get(id);
    return m && this.plain(m) ? m : undefined;
  }
  openReserves(index: number, center: Point, count: number) {
    const current = this.busyCamps.get(index) ?? 0;
    if (count <= current) return;
    this.busyCamps.set(index, count);
    const reserves = [...this.mobs.values()].filter((m) => m.reserveFor === index);
    for (let j = current; j < count; j++) {
      let mob = reserves.find((m) => m.reserveSlot === j);
      if (!mob) {
        const angle = ((j % 4) * Math.PI) / 2 + (j >= 4 ? Math.PI / 4 : 0);
        mob = this.spawn(j % 4 === 3 ? 'wisp' : 'husk', offset(center, angle, 7));
        mob.extras = true;
        mob.reserveFor = index;
        mob.reserveSlot = j;
      }
      // Use the regular spawn check and warning. Never reset a live encounter
      // or shorten a defeated reserve's cooldown when players re-enter.
      if (mob.hp === mob.max && !mob.target && !mob.warn) {
        mob.hp = 0;
        mob.respawn = this.t;
      }
    }
  }
  // A lone wisp returns first. Never accelerate reserve slots, summons or other areas.
  private respawnDelay(m: Mob) {
    if (!this.grounds || m.extras || m.child || this.campOf(m) < 0) return campRespawn;
    const base = m.kind === 'wisp' ? sec(45) : campRespawn;
    // Separate hunting parties can empty both ends at once. Someone at
    // the dock, offline, idle or on auto-hunt must not speed up the field.
    for (const p of this.people.values()) {
      if (p.session && alive(p) && !p.home && !p.trip && p.lastActive >= this.t - sec(15) && !within(p, m.home, 24))
        return base - sec(5);
    }
    return base;
  }
  private updateCamps() {
    const active = [...this.people.values()].filter((p) => p.session && alive(p) && p.lastActive >= this.t - sec(15));
    const sites = this.area === 'shore' ? camps : winterCamps;
    for (const [index, center] of sites.entries()) {
      if (index === this.rift?.camp) continue;
      if (active.length < 6 || active.filter((p) => nearer(p, center, 16)).length < 6) {
        this.crowdedSince.delete(index);
        this.busyCamps.delete(index);
        continue;
      }
      const start = this.crowdedSince.get(index) ?? this.t;
      this.crowdedSince.set(index, start);
      if (this.t - start >= sec(30)) this.openReserves(index, center, 8);
      else if (!this.busyCamps.has(index) && this.t - start >= HZ) {
        // A moving crowd clears the four regular enemies long before the
        // sustained-crowd timer elapses. A recent local kill opens one pack.
        const recent = [...this.mobs.values()].some(
          (m) => !m.extras && !m.child && !m.hp && (m.defeatedAt ?? m.respawn - campRespawn) > this.t - sec(5) && distance(center, m.home) < 8,
        );
        if (recent) this.openReserves(index, center, 4);
      }
    }
    if (this.area !== 'shore') return;
    this.activeCamps = [];
    const wait = camps.map((center, index) => {
      let first = Infinity;
      for (const m of this.mobs.values()) {
        if (m.child || !nearer(center, m.home, 8)) continue;
        if (this.visible(m) || (m.hp && this.grounds?.waiting(m))) {
          this.activeCamps.push(index);
          return 0;
        }
        if (m.respawn && this.enabled(m)) first = Math.min(first, m.respawn);
      }
      // A player standing on the spawn point can still postpone the return.
      return Number.isFinite(first) ? Math.max(1, Math.ceil((first - this.t) / HZ)) : 0;
    });
    this.campWait = wait.some(Boolean) ? wait : undefined;
  }
  emit(type: Effect['type'], p: Point, amount?: number, to?: Point, family?: Family, viewer?: string | Map<string, number>) {
    const e: Effect = { ...here(p), type, amount, to: to ? here(to) : undefined, family };
    if ('kind' in p && p.kind === 'ronin' && 'id' in p && typeof p.id === 'string') {
      viewer = p.id;
      if (type === 'hit') e.hurt = true;
      if (type === 'hit' || type === 'parry') this.urgent.add(p.id);
    }
    // A hit belongs to the one who is struck, and he did not do it.
    if (type !== 'hit' && 'calling' in p && p.calling && p.calling !== 'sword') e.by = p.calling as Calling;
    if (viewer) this.audience.set(e, viewer);
    this.events.push(e);
    return e;
  }
  /** `slots`, for a page of version 3: the numbers of those it can see. */
  effectsFor(p: Fighter, after?: Effect, slots?: ReadonlyMap<string, number>) {
    const events: Effect[] = [];
    for (let i = after ? this.events.indexOf(after) + 1 : 0; i < this.events.length; i++) {
      let e = this.events[i];
      if (distance(p, e) >= 35 || ((e.type === 'broken' || e.type === 'act') && !slots)) continue;
      const owner = this.audience.get(e),
        from = slots && this.origins.get(e);
      if (from) {
        const { id, ...rest } = from,
          who = slots.get(id);
        e = { ...e, ...rest, ...(who !== undefined && { who }) };
      }
      if (!owner || owner === p.id) events.push(e);
      else if (typeof owner !== 'string' && owner.has(p.id)) events.push({ ...e, amount: owner.get(p.id) });
      else if (e.type !== 'shield') {
        const rival = typeof owner === 'string' && this.opposed?.(p.id, owner);
        events.push(rival ? { ...e, remote: true, hostile: true } : { ...e, remote: true });
      }
    }
    return events;
  }
  animate(p: Pose, anim: string, duration: number) {
    p.anim = anim;
    p.until = this.t + duration;
  }
  /** Says which skill of whom an event belongs to. */
  of(p: Pick<Fighter, 'id'>, skill: string, began: number, e: Effect, ring?: Pick<Ring, 'id' | 'radius'>) {
    this.origins.set(e, { skill, id: p.id, began, ...(ring && { ring: ring.id, radius: ring.radius }) });
    return e;
  }
  /** Tells how far a skill has come, for all who can see it: `stage` counts from 0, as the file of its calling has it. */
  act(p: Fighter, skill: string, began: number, stage: number, at: Point, to?: Point, family?: Family, ring?: Pick<Ring, 'id' | 'radius'>) {
    const e = this.emit('act', here(at), stage, to, family, p.id);
    if (p.calling !== 'sword') e.by = p.calling;
    return this.of(p, skill, began, e, ring);
  }
  rest(p: Fighter, slot: Slot, until: number) {
    if (slot === homeOf(p.calling)) p.cast = until;
    else p.rests[slot] = until;
  }
  /** Tells him why his press does nothing, if there is a reason he can see. */
  refuse(p: Fighter, skill: Skill, foe: boolean) {
    if (!p.skilled || p.trip) return;
    const rest = readyAt(p, skill.slot) - this.t,
      why = refusal(skill, { rest, foe, circle: this.drawn(p.id).length > 0, craft: p.craft, place: { at: p, ground: this.ground(p) } }, p.calling);
    p.refused = why && { slot: skill.slot, why, until: this.t + refusedFor };
  }
  /** Ticks from one use of a skill to the next. */
  protected cooldown(p: Fighter, skill: string) {
    return moveOf({ calling: p.calling, anim: skill })?.cooldown ?? 0;
  }
  /** Something came in between before the skill did anything: nothing is left of it, and half of its rest is given back. */
  protected breakOff(p: Fighter) {
    const { doing } = p;
    p.doing = undefined;
    if (!doing || doing.until <= this.t) return;
    const { skill, slot, began } = doing;
    this.rest(p, slot, Math.max(this.t, readyAt(p, slot) - this.cooldown(p, skill) / 2));
    ask('broken', this, p, skill);
    this.lift(...this.drawn(p.id).filter((r) => r.began === began));
    this.of(p, skill, began, this.emit('broken', p));
  }
  private stamp(p: Fighter) {
    return p.trip ? { run: p.trip.run, seconds: Math.floor((this.t - p.trip.start) / HZ) } : undefined;
  }
  hit(m: Mob, p: Fighter, power: number, family?: Family, support = false, automatic = this.stamp(p), heavy = false) {
    if (m.away || (m.circle && !m.circle.members.includes(p.id))) return;
    if (p.hero.journey?.active && m.kind !== 'dummy') {
      const camp = this.campOf(m);
      if (p.artState.since < 0 || p.artState.camp !== camp)
        Object.assign(p.artState, freshTry, { since: this.t, camp });
    }
    const list = this.hits.get(m) ?? [];
    const hit: Hit = { from: p, power: Math.max(1, Math.round(power)), family, support, automatic };
    if (this.areaPreview && (heavy || family === 'crush')) hit.heavy = true;
    if (this.guarded(m)) {
      hit.power = Math.max(1, Math.round(hit.power * AEGIS.through));
      if (!list.some(other => other.from === p)) this.emit('shield', m, undefined, undefined, undefined, p.id);
    }
    list.push(hit);
    this.hits.set(m, list);
    this.takeBack(p, m);
    return hit;
  }
  private takeBack(p: Fighter, m: Mob) {
    const { owed } = p;
    if (owed?.to !== m.id || owed.until < this.t || !alive(p)) return;
    p.owed = undefined;
    const back = Math.min(p.max - p.hp, owed.back);
    p.hp += back;
    if (back) this.emit('heal', p, back);
  }
  /** One blow has used the breath after a dodge up, where it does not run out by itself. */
  spent(p: Fighter) {
    if (p.worn.jade === 'calm') p.still = Math.min(p.still, this.t);
  }
  /** So many first cuts at once. A breath kept after a dodge makes them stronger, as it does a cut. */
  cuts(p: Fighter, n: number) {
    const blow = (power: number) => ((SLASH.damage * n * power) / 100) * (p.still > this.t ? 1.25 : 1);
    return this.weighed(p, blow(p.stats.power), blow(p.stats.plain));
  }
  /** What a blow of his is worth for his own skills, against one in the open. */
  gathers(_p: Fighter) {
    return 1;
  }
  /** For how many ticks more Nhất Thiểm finds an opening here. */
  openFor(m: Mob) {
    return this.plain(m) ? this.stances.open(m, this.t) : 0;
  }
  /** Everybody near him of whom that is so. */
  opened(p: Fighter) {
    const open: [id: string, left: number][] = [];
    for (const m of this.mobs.values()) {
      const left = this.stances.open(m, this.t);
      if (left && this.plain(m) && distance(p, m) < 24) open.push([m.id, left]);
    }
    return open;
  }
  /** A realm is worth less than one point of most blows, and rounding would swallow it. So the blow without its share is
   * rounded as ever, and what is left over of the share waits for the next one. Many of them together are worth what the
   * page says, and none is weaker than it was before the realm. */
  weighed(p: Fighter, power: number, plain: number) {
    if (plain === power) return power;
    p.odd += power - plain;
    const more = Math.floor(p.odd);
    p.odd -= more;
    return Math.round(plain) + more;
  }
  private campOf(m: Mob) {
    return this.area === 'shore' ? camps.findIndex((c) => nearer(c, m.home, 8)) : -1;
  }
  targets(p: Fighter, reach: number, from: Point = p) {
    const nearby: Mob[] = [];
    for (const m of this.mobs.values())
      if (
        within(from, m, reach + (m.kind === 'gate' ? 1.6 : 0)) &&
        this.visible(m) &&
        !m.away &&
        (!p.trip || m.id === p.trip.target) &&
        (m.kind !== 'dummy' || p.train > this.t) &&
        (!m.circle || m.circle.members.includes(p.id))
      )
        nearby.push(m);
    if (nearby.length < 2) return nearby;
    return nearby.sort((a, b) => distance(a, from) - distance(b, from) || a.id.localeCompare(b.id));
  }
  /** The shape of the blow under way. */
  private shape(p: Fighter) {
    const artCut = p.artState.cut;
    // An art only turns the third cut. The longer thrust and the full circle still have to be earned with 'form'.
    const extra = p.combo === 3 && p.hero.owned.includes('form'),
      sweep = extra && (artCut ? artCut === 'fixed' : current(p.hero).sweep);
    return { artCut, extra, sweep, narrow: (extra && !sweep) || artCut === 'thrust' };
  }
  private cut(p: Fighter) {
    const { artCut, extra, sweep, narrow } = this.shape(p);
    const wide = !artCut && sweep && p.stats.gear.wide,
      { reach, thrust, wide: broad } = moves[p.calling],
      brush = p.calling === 'seal';
    const struck = brush
      ? this.written(p, sweep, narrow, wide)
      : this.targets(p, extra && !sweep ? thrust : wide ? broad : reach).filter((m) =>
          strikes(p, p.attackFace, m, sweep ? Math.PI : narrow ? 0.65 : SLASH.halfAngle),
        );
    const share = !wide ? 1 : struck.length < edge.many ? edge.less : edge.more;
    for (const m of struck) {
      const hit = this.hit(m, p, this.weighed(p, p.power * share, p.plain * share), undefined, false, this.stamp(p), p.combo === 3);
      if (hit && this.areaPreview && p.handCut && p.calling === 'fist' && !p.trip) hit.hand = true;
    }
    if (artCut && struck.some((m) => m.kind !== 'dummy')) this.used(p, 'body');
    if (struck.length && p.branch && p.stats.skills.includes('flow')) p.dash = Math.max(this.t, p.dash - sec(0.4));
    const shown = enabled(p.hero, 'classes'),
      far = !shown ? reach : extra && !sweep ? thrust : wide ? broad : reach;
    // A stroke ends where it was written, the others at the end of their reach.
    const e = this.emit('swing', p, p.combo, brush && struck.length && !narrow ? struck[0] : offset(p, p.attackFace, far - 0.2));
    if (shown && (sweep || narrow)) e.form = sweep ? 'wide' : 'narrow';
    if (shown && p.branch) e.chained = true;
    if (!this.challenge && !p.trip && this.area === 'shore')
      trees.forEach((b, i) => {
        if (distance(p, b) < Math.min(reach, moves.sword.reach) + 0.5 && strikes(p, p.attackFace, b, 1.45)) this.fell(i, p.id, p.attackFace, '', p.handCut);
      });
  }
  /** The first use on the road of an art that is still being tried. */
  private used(p: Fighter, art: Art) {
    const shown = { id: p.id, attempt: this.epoch + '/' + art + '/' + this.t, art, used: true as const };
    if (this.challenge || p.trip || !p.session || !alive(p) || !wantsShown(p.hero, shown)) return;
    this.settlements.push({ grants: {}, shown });
  }
  /** Whom a stroke of the brush meets: the nearest ahead, or with its shape all on one line or all around him. */
  private written(p: Fighter, sweep: boolean, narrow: boolean, wide: boolean) {
    const { reach, thrust } = moves.seal,
      ahead = (m: Mob) => strikes(p, p.attackFace, m, SLASH.halfAngle);
    if (narrow)
      return this.targets(p, thrust).filter((m) => {
        const off = Math.abs(Math.sin(toward(p, m) - p.attackFace)) * distance(p, m);
        return ahead(m) && off <= stroke.half + (m.kind === 'gate' ? 1.6 : 0);
      });
    const first = this.targets(p, reach).find(ahead);
    if (!first) return [];
    return sweep ? this.targets(p, wide ? stroke.broad : stroke.burst, first) : [first];
  }
  private record(p: Fighter, kind: FieldEvent['kind'], source: string) {
    if (this.challenge || p.trip || !p.hero.journey?.active || !p.session || !alive(p)) return;
    const answered = kind === 'guard' || kind === 'dodge';
    const camp = answered ? (this.area === 'shore' ? camps : winterCamps).findIndex((q) => distance(q, p) < 16) : -1;
    const e = {
      id: p.id,
      place: camp >= 0 ? (this.area === 'shore' ? 'camp' : 'snow') + camp : undefined,
      spot: this.area + '/' + nearestMark(this.area, p),
      source: this.epoch + '/' + this.area + '/' + source,
      winter: kind === 'light' ? this.winter : undefined,
      kind,
    };
    if (wantsField(p.hero, e)) this.settlements.push({ grants: {}, field: [e] });
  }
  private fell(i: number, id: string, angle: number, guided = '', hand = false) {
    const stalk = this.stalks[i];
    if (stalk.back > this.t) return;
    stalk.angle = angle;
    stalk.lands = this.t + fallTicks(!id);
    stalk.owner = id;
    stalk.guided = guided;
    stalk.hand = hand;
    stalk.back = this.t + sec(45);
  }
  private bamboo() {
    for (let i = 0; i < this.stalks.length; i++) {
      const s = this.stalks[i];
      if (s.lands !== this.t) continue;
      const b = trees[i],
        end = offset(b, s.angle, fallLength),
        owner = this.people.get(s.owner);
      this.emit('fall', b, undefined, end);
      let hit = false;
      for (const m of this.mobs.values())
        if (this.visible(m) && underBamboo(b, s.angle, m)) {
          if (m.kind !== 'dummy') hit = true;
          if (owner) this.hit(m, owner, 55, undefined, true);
          else m.hp = Math.max(1, m.hp - 55);
        }
      if (hit && Math.floor(i / 3) === bruteCamp) {
        const leader = this.people.get(s.guided ?? '');
        const source = 'tree/' + i + '/' + s.lands;
        if (owner && s.hand) this.record(owner, 'cut', source);
        if (!s.owner && leader && !underBamboo(b, s.angle, leader) && distance(leader, b) < 10)
          this.record(leader, 'lure', source);
      }
      if (!s.owner)
        for (const f of this.people.values()) {
          if (!alive(f) || !underBamboo(b, s.angle, f)) continue;
          f.combat = this.t + sec(5);
          this.hurt(f, 15);
          if (!f.hp && !this.challenge) f.fallen = say('tidings.fellBamboo');
        }
    }
  }
  /** Where he can walk. */
  ground = (p: Fighter): Ground => [this.area, this.winter, this.iceOpen || p.hero.quests.includes('lake')];
  canChase(p: Fighter) {
    return this.targets(p, moves[p.calling].cast).some(m => m.id === p.artState.target);
  }
  /** Whether others follow this one, so that nothing throws it down. */
  lord = (m: Mob) => m.kind === 'warden' || !!this.challenge?.chief(m);
  /** Throws it down, if it is no lord. */
  topple(m: Mob) {
    this.stances.fell(m, this.lord(m), this.t);
  }
  private cast(p: Fighter, skill: Skill) {
    if (p.craft && lackOf(p.calling, skill.id, p)) return this.refuse(p, skill, true);
    const own = skill.move,
      targets = this.targets(p, moves[p.calling].cast),
      lunges = p.calling === 'fist',
      draws = p.calling === 'seal';
    // A circle may be drawn before anybody comes.
    if (!targets.length && !draws && !(lunges && p.craft)) {
      if (this.areaPreview && !p.trip) p.noTargetUntil = this.t + sec(1.2);
      this.refuse(p, skill, false);
      return;
    }
    p.noTargetUntil = -1;
    p.refused = undefined;
    p.truce = 0;
    p.rebated = 0;
    this.rest(p, skill.slot, this.t + own.cooldown);
    if (p.skilled && own.startup) p.doing = { skill: skill.id, slot: skill.slot, began: this.t, until: this.t + own.startup };
    if (draws) this.animate(p, 'inscribe', own.total);
    else if (!lunges) this.animate(p, 'cast', own.total);
    const preset = current(p.hero);
    const art = equippedArt(p.hero),
      state = p.artState;
    const foe = state.chase >= this.t ? state.target : '';
    const ward = state.ward && state.ward.until > this.t && distance(p, state.ward) <= wardReach ? state.ward : undefined;
    const split =
      (preset.spread ||
        (art?.art === 'ward' && !!ward) ||
        (art?.art === 'breath' && art.alternate && targets.some((x) => x.id === foe))) &&
      canSpread(p.hero) &&
      targets.length > 1;
    const selected = targets.length ? aim(targets, split, art, p, foe, ward) : [];
    state.chase = -1;
    if (art?.art === 'ward' && ward && split && selected.every((m) => m.kind !== 'dummy')) this.used(p, 'ward');
    const reply = this.t - p.riposteAt <= sec(4) ? p.riposteId : '';
    p.riposteId = '';
    if (lunges) {
      const [m] = selected,
        { x, z } = p.input,
        { face, speed } = m ? lunge(p, m, m.kind === 'gate' ? 1.6 : 0) : leap(Math.hypot(x, z) > 0.1 ? Math.atan2(x, z) : p.face);
      p.mounted = false;
      p.face = p.rushFace = face;
      p.rushSpeed = speed;
      p.rushEnd = this.t + own.startup;
      // Everybody has moved already on this tick, but the page sets off at once.
      this.carry(p);
      this.animate(p, 'rush', own.total);
      this.of(p, skill.id, this.t, this.emit('rush', p, undefined, offset(p, face, speed * rush.travel)));
    }
    if (draws) {
      p.mounted = false;
      if (selected[0]) p.face = toward(p, selected[0]);
      return this.inscribe(p, skill, selected, reply);
    }
    if (!lunges) this.onVolley?.(p, selected);
    preset.pair.forEach((family, i) => {
      const m = selected[i];
      const { tier, power } = this.charge(p, family, i);
      if (lunges) {
        p.palms.push({ at: this.t + own.marks.hits[i], began: this.t, closes: i > 0, family, target: m?.id ?? '', power, tier, reply, replyAt: p.riposteAt });
        return;
      }
      this.flying.push({
        ...here(p),
        reply,
        replyAt: p.riposteAt,
        automatic: this.stamp(p),
        owner: p.id,
        family,
        target: m.id,
        expires: this.t + sec(1),
        power,
      });
      this.of(p, skill.id, this.t, this.emit('cast', p, tier, m, family));
    });
    this.spent(p);
  }
  /** What one use of the second button is worth in this system. */
  charge(p: Fighter, family: Family, i: number) {
    const tier = bladeTier(p.souls, i);
    return { tier, power: BLADES[family].damage * (1 + (tier - 1) * 0.35) * (this.t < p.still ? 1.25 : 1) };
  }
  /** Takes circles off the ground. Somebody has one array at a time, which may be two circles. */
  lift(...gone: Ring[]) {
    for (const r of gone) {
      const i = this.rings.indexOf(r);
      if (i < 0) continue;
      this.rings.splice(i, 1);
      this.of({ id: r.owner }, 'inscribe', r.began, this.emit('fade', r, undefined, undefined, r.systems[0].family, r.owner), r).by = 'seal';
    }
  }
  /** The numbers of so many new circles. Those of one alone are the same for both of its systems. */
  protected numbered(n: 1 | 2) {
    const ids = [0, n - 1].map((i) => ((this.lastRing + i) % 65535) + 1);
    this.lastRing = ids[1];
    return ids;
  }
  /** The circles of somebody that are on the ground. */
  drawn(id: string) {
    return this.rings.filter((r) => r.owner === id);
  }
  private inscribe(p: Fighter, { id: skill, move }: Skill, foes: Mob[], reply: string) {
    this.lift(...this.drawn(p.id));
    const spot = (m?: Mob) => {
      if (!m) return offset(p, p.face, array.ahead);
      // Whoever keeps his distance or is after somebody else is taken where he stands.
      const comes = m.target === p.id && m.kind !== 'wisp' && distance(p, m) > array.before;
      return comes ? offset(p, toward(p, m), array.before) : here(m);
    };
    const { ward } = p.artState;
    const at = [spot(foes[0]), spot(foes[1] ?? foes[0])],
      apart = foes[1] && foes[1] !== foes[0];
    const { radius } = array,
      began = this.t,
      ids = this.numbered(apart ? 2 : 1);
    const systems = current(p.hero).pair.map((family, i) => {
      const { tier, power } = this.charge(p, family, i);
      this.of(p, skill, began, this.emit('cast', p, tier, at[i], family), { id: ids[i], radius });
      return { family, power };
    });
    this.spent(p);
    for (const [i, s] of (apart ? systems.map((x) => [x]) : [systems]).entries()) {
      const warded =
        equippedArt(p.hero)?.art === 'ward' && ward && ward.until > this.t && distance(at[i], ward) <= wardReach;
      this.rings.push({
        ...at[i],
        id: ids[i],
        radius,
        began,
        owner: p.id,
        systems: s,
        beats: warded ? array.warded : array.beats,
        beat: 0,
        next: this.t + move.startup,
        automatic: this.stamp(p),
        reply,
        replyAt: p.riposteAt,
      });
    }
  }
  /** What a circle takes is dealt out in whole points. */
  protected whole(n: number) {
    return Math.round(n);
  }
  protected burn() {
    for (const r of [...this.rings]) {
      const p = this.people.get(r.owner);
      if (!p || !alive(p) || (r.beat === r.beats && r.next <= this.t && (r.held ?? 0) < this.t)) {
        this.lift(r);
        continue;
      }
      // One without any beats left only waits for the skill that holds it.
      if (r.next !== this.t || r.beat === r.beats) continue;
      const inside = this.targets(p, r.radius, r),
        struck = [...inside, ...(ask('beats', this, p, r, inside) ?? [])];
      for (const { family, power } of r.systems) {
        // Whole points add up to the same sum, however many beats it is spread over.
        const upTo = (n: number) => this.whole(power * burnt(n, r.beats) * (r.grown ? grand.beats : 1)),
          amount = upTo(r.beat + 1) - upTo(r.beat);
        // Only the first beat breaks a spell or answers a dodge. A locked gate cracks about as often as under flying blades.
        for (const m of struck) {
          const held = m.kind === 'gate' && r.beat % array.cracks,
            hit = this.land(m, p, { ...r, family: held ? undefined : family, power: amount, reply: r.beat ? '' : r.reply }, !r.beat);
          if (hit && r.grown) hit.own = 'grand';
        }
        const e = this.of(p, 'inscribe', r.began, this.emit('pulse', r, r.beats - r.beat - 1, undefined, family, p.id), r);
        e.by = 'seal';
        if (!r.beat) e.chained = true;
      }
      r.beat++;
      r.next += frameData.seal.inscribe.echo;
    }
  }
  private missiles() {
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const b = this.flying[i],
        m = this.mobs.get(b.target),
        p = this.people.get(b.owner);
      if (m && p && this.visible(m) && alive(p) && this.t <= b.expires) {
        const step = BLADES[b.family].speed / HZ;
        if (distance(b, m) > step + 0.4) {
          Object.assign(b, offset(b, toward(b, m), step));
          continue;
        }
        this.land(m, p, b);
      }
      this.flying.splice(i, 1);
    }
  }
  /** What a blow of one of the three systems does where it lands, thrown or by hand. */
  land(m: Mob, p: Fighter, b: Blow, breaks = true) {
    if (!b.automatic && b.reply && b.replyAt !== undefined && this.t - b.replyAt <= sec(4) && m.kind !== 'dummy')
      this.record(p, 'reply', b.reply);
    const stop = breaks && b.family === 'pierce' && m.kind === 'wisp' && m.warn > this.t;
    if (stop) {
      m.warn = 0;
      m.next = this.t + HZ;
    }
    return this.hit(m, p, b.power * (b.family === 'slash' && m.kind === 'husk' ? 1.5 : 1), b.family, stop, b.automatic);
  }
  private carry(p: Fighter) {
    const { rushFace: a, rushSpeed } = p,
      open = this.iceOpen || p.hero.quests.includes('lake');
    move(p, Math.sin(a), Math.cos(a), rushSpeed / HZ, this.area, this.winter, open);
  }
  private halt(p: Fighter) {
    this.breakOff(p);
    p.hitAt = 0;
    p.rushEnd = -1;
    p.palms = [];
  }
  private palms(p: Fighter) {
    if (!p.palms.length) return;
    for (const b of p.palms) {
      if (b.at !== this.t) continue;
      // Whoever was aimed at may have stepped aside or fallen to the first palm.
      const near = this.targets(p, moves.fist.reach + 0.4),
        m = near.find((x) => x.id === b.target) ?? near[0];
      if (m) {
        p.face = toward(p, m);
        this.land(m, p, { ...b, automatic: this.stamp(p) });
      }
      const e = this.of(p, 'rush', b.began, this.emit('palm', p, b.tier, m ?? offset(p, p.face, rush.gap), b.family));
      if (b.closes) e.chained = true;
    }
    p.palms = p.palms.filter((b) => b.at > this.t);
  }
  private heroStep(p: Fighter) {
    const t = this.t;
    if (this.areaPreview && (!alive(p) || !p.session || t - p.lastInput > 15)) this.bufferedDash.delete(p);
    if (!alive(p)) return;
    getUp(p, t);
    ask('step', this, p);
    if (p.artState.since >= 0 && t > p.combat + 5 * HZ && t - p.artState.since > 5 * HZ)
      Object.assign(p.artState, freshTry);
    if (t >= p.recoverAt && p.poise < p.stats.poise) p.poise = Math.min(p.stats.poise, p.poise + posture.mends);
    if (t - p.lastInput > 15 || !p.session) p.input = neutral();
    const { x, z, keys } = p.input;
    const stable = animals(p.hero);
    if (!p.trip && stable?.pet && p.session && t - p.lastInput <= 15 && t - p.lastActive < 10 * HZ) p.petTicks++;
    if (p.mounted && (keys || t < p.combat || !p.session || !stable?.mount || !onRoad(p, this.area, this.winter)))
      p.mounted = false;
    if (p.mounted && stable?.mount && t % 12 === 0) {
      const id = waypoint(p, this.area);
      if (id && p.travelMark !== id) {
        p.travelMark = id;
        const visit = {
          id: p.id,
          kind: 'visit' as const,
          mount: stable.mount,
          place: this.area + '/' + id,
          source: 'visit/' + stable.mount + '/' + this.area + '/' + id,
        };
        if (wantsField(p.hero, visit)) this.settlements.push({ grants: {}, field: [visit] });
      }
    }
    p.input.keys = 0;
    const moving = Math.hypot(x, z) > 0.1;
    if (p.anim === greetingClip && (moving || keys)) p.until = t;
    if (keys & (key.slash | key.dash) || pressed(keys, p.calling, p.craft)) p.lastActive = t;
    if (!moving) p.intentX = p.intentZ = 0;
    else if (Math.hypot(x - p.intentX, z - p.intentZ) > 0.25) {
      p.intentX = x;
      p.intentZ = z;
      p.lastActive = t;
    }
    if (keys & key.auto) p.auto = !p.auto;
    if (keys & key.slash) p.slashUntil = t + combos[p.calling][0].buffer;
    const slot = pressed(keys, p.calling, p.craft),
      wanted = slot && skillIn(p.calling, slot, p.craft)!;
    if (wanted && !ask('press', this, p, wanted)) {
      const skill = wanted;
      p.asked = keys & key.cast ? undefined : slot;
      p.castUntil = t + skill.move.buffer;
      if (readyAt(p, slot) > t) this.refuse(p, skill, true);
    }
    if (p.hitAt === t) this.cut(p);
    this.palms(p);
    const { dash } = frameData[p.calling],
      ready = dashFrom(p);
    if (this.areaPreview && (keys & key.dash) && ready > t && ready - t <= dash.buffer)
      this.bufferedDash.set(p, { at: ready, face: moving ? Math.atan2(x, z) : p.face });
    const queued = this.areaPreview && this.bufferedDash.get(p);
    if (queued && t >= queued.at) this.bufferedDash.delete(p);
    if (t >= ready && (keys & key.dash || (queued && queued.at === t))) {
      if (moving) p.face = Math.atan2(x, z);
      else if (queued) p.face = queued.face;
      p.endDash = t + dash.total;
      p.slipped = p.dash > t;
      p.spare = !p.slipped && p.worn.robe === 'shade';
      if (!p.slipped) {
        p.dash = t + dash.cooldown - (p.lightStep && p.stats.gear.light ? sec(0.15) : 0);
        p.lightStep = false;
      }
      p.immune = t + dash.immune;
      this.halt(p);
      p.guard = -1000;
      this.animate(p, 'dash', dash.total);
      this.emit('dash', p);
      if (p.worn.jade === 'veil') this.slipAway(p);
      if (this.area === 'shore')
        trees.forEach((b, i) => {
          if (this.stalks[i].back <= t && nearer(b, p, 1.6)) p.dash = p.endDash;
        });
    }
    if (t < p.endDash) {
      move(
        p,
        Math.sin(p.face),
        Math.cos(p.face),
        PLAYER.dashSpeed / HZ,
        this.area,
        this.winter,
        this.iceOpen || p.hero.quests.includes('lake'),
      );
      p.free = t + 1;
    } else {
      if (t < p.rushEnd) this.carry(p);
      else if (!ask('carry', this, p))
        move(
          p,
          x,
          z,
          (PLAYER.speed / HZ) * (p.mounted ? 1.25 : 1) * Math.min(p.until > t ? stride(p.anim) : 1, gaitOf(p.calling, p.craft)),
          this.area,
          this.winter,
          this.iceOpen || p.hero.quests.includes('lake'),
        );
      if (p.until <= t) {
        p.anim = moving ? 'run' : 'idle';
        if (moving) p.face = Math.atan2(x, z);
      }
      if (keys & key.slash && !ask('busy', this, p)) {
        const known = this.targets(p, 13).filter((m) => m.warn >= t && m.kind !== 'gate' && this.inBlow(m, p)),
          threat = [...known, ...(this.challenge?.coming?.(p) ?? [])].sort((a, b) => a.warn - b.warn)[0];
        const start = threat ? guardAt(t, threat.warn, p.latency, p.free, p.lastSlash) : null;
        p.lastSlash = t;
        if (start !== null) {
          p.guard = start;
          this.halt(p);
          p.slashUntil = -1;
          p.face = toward(p, threat);
          this.animate(p, 'guard', sec(PARRY.holds));
          return;
        }
      }
      const skill = p.castUntil >= t && p.until <= t ? skillIn(p.calling, p.asked ?? homeOf(p.calling), p.craft) : undefined;
      if (skill && t >= readyAt(p, skill.slot)) {
        p.castUntil = -1;
        if (skill.move !== second[p.calling]) ask('use', this, p, skill);
        else this.cast(p, skill);
      }
      if (p.until <= t && !ask('busy', this, p) && (p.slashUntil >= t || ((p.trip ? p.trip.target : p.auto) && p.session && t - p.lastInput <= 15))) {
        const asked = p.slashUntil >= t,
          m = this.targets(p, moves[p.calling].start).find((m) => asked || !this.challenge?.veiled?.(m));
        if (m || asked) {
          p.mounted = false;
          p.truce = 0;
          p.handCut = asked;
          if (m) p.face = toward(p, m);
          p.branch = !p.slipped && p.slashUntil >= t && follow(t - p.endDash, p.stats.skills.includes('pursuit'));
          p.slashUntil = -1;
          p.combo = p.branch ? 3 : t < p.comboUntil ? (p.combo % 3) + 1 : 1;
          const art = p.combo === 3 && p.handCut && p.artState.turn >= t ? equippedArt(p.hero) : undefined;
          p.artState.cut = '';
          if (art?.art === 'body') {
            p.face = art.alternate || !moving ? p.artState.angle : Math.atan2(x, z);
            p.artState.cut = art.alternate ? 'fixed' : 'thrust';
            p.artState.turn = -1;
          }
          const cut = combos[p.calling][p.combo - 1],
            { total, lands } = paced(cut, p.stats.tempo);
          p.comboUntil = t + total + cut.chain;
          p.hitAt = t + lands;
          p.attackFace = p.face;
          const blow = (power: number) =>
            ((SLASH.damage * SLASH.comboMul[p.combo - 1] * power) / 100) * (p.still > t ? 1.25 : 1) * moves[p.calling].force;
          p.power = blow(p.stats.power);
          p.plain = blow(p.stats.plain);
          this.spent(p);
          const { sweep, narrow } = this.shape(p),
            form = enabled(p.hero, 'classes') ? (sweep ? 'w' : narrow ? 'n' : '') : '';
          this.animate(p, 'slash_' + p.combo + form, total);
        }
      }
    }
    if (p.hero.journey?.active && this.area === 'lake') {
      if (p.z > -9) p.crossing = false;
      if (moving && Math.abs(p.z + 15) < 5) p.crossing = true;
      if (p.crossing && distance(p, lakePlaces.shrine) <= 5) {
        this.record(p, 'light', 'light/' + t);
        p.crossing = false;
      }
    }
    p.home = this.area === 'shore' && safe(p);
    if (p.home) {
      p.souls = 0;
      if (p.train <= t && distance(p, origin) < 4) p.hp = p.max;
    }
    if (p.kept && p.hp >= p.max) p.kept = false;
  }
  private inBlow(m: Mob, p: Fighter) {
    return (!m.circle || m.circle.members.includes(p.id)) && threatened(m, p, m.target === p.id);
  }
  private alert(m: Mob) {
    for (const p of this.people.values()) {
      if (alive(p) && this.inBlow(m, p) && (m.kind !== 'dummy' || p.train > this.t)) this.urgent.add(p.id);
    }
  }
  /** What a blow does that he cannot stand up to: a heavy one of a boss, or any that has just broken his posture. */
  private heavy(p: Fighter, broken: boolean, cause?: Mob, aimed?: Heavy): Heavy | undefined {
    if (!enabled(p.hero, 'falls') || p.steady > this.t) return;
    const what = aimed ?? (cause && (heavies[cause.kind === 'gate' ? 'gate' : cause.anim] ?? (this.challenge?.chief(cause) && lordly[cause.anim])));
    return what || (broken ? 'stagger' : undefined);
  }
  private bringDown(p: Fighter, what: Heavy, cause?: Mob) {
    goDown(p, what, this.t, steadied.open);
    ask('down', this, p);
    // He goes over backwards, away from whoever it was.
    if (what === 'fall' && cause) p.face = toward(p, cause);
    // A circle he has not closed yet is none.
    const begun = this.drawn(p.id).filter((r) => !r.beat && r.next > this.t);
    if (!begun.length) return;
    this.lift(...begun);
    p.cast -= second[p.calling].cooldown / 2;
  }
  private hurt(p: Fighter, damage: number, cause?: Mob, aimed?: Heavy) {
    if (p.immune > this.t || p.truce > this.t || !alive(p)) return;
    p.mounted = false;
    // The two lamps keep his health and his poise, but not his blow: a hit that takes nothing. One HP is left of what a foe would
    // have taken all of. Between people neither does anything.
    const spared = p.turned > this.t,
      due = spared ? 0 : (ask('taken', this, p, damage) ?? damage),
      keeps = !!cause && p.worn.robe === 'bone' && !p.kept && due >= p.hp,
      taken = Math.min(p.hp - (keeps ? 1 : 0), due),
      braced = p.poise > 0;
    if (keeps) p.kept = true;
    if (p.artState.since >= 0) p.artState.hits++;
    const circle = this.warden?.circle;
    if (!spared && circle?.untouched.includes(p.id)) circle.untouched = circle.untouched.filter((id) => id !== p.id);
    if (!spared) this.challenge?.hurt?.(p.id);
    p.hp -= taken;
    p.poise = Math.max(0, p.poise - taken);
    p.recoverAt = this.t + posture.rests;
    p.immune = this.t + sec(PLAYER.hurtInvuln);
    this.emit('hit', p, taken);
    if (p.worn.jade === 'bell' && cause) p.owed = { to: cause.id, back: Math.ceil(taken / 3), until: this.t + sec(2) };
    // As in school combat, a third cut with poise left can finish its wind-up under a blow. So can a rush, and in the robe of
    // the embers any other cut, once in a while.
    const nth = p.hitAt > this.t ? blowOf(p.anim) : 0,
      firm = (p.poise > 0 && (nth >= 3 || p.palms.length > 0)) || !!ask('firm', this, p),
      glows = !firm && !!nth && p.poise > 0 && p.worn.robe === 'ember' && p.glows <= this.t,
      held = firm || glows;
    if (glows) p.glows = this.t + embers;
    if (p.hp && !held) {
      this.halt(p);
      p.comboUntil = 0;
      p.slashUntil = -1;
      const heavy = this.heavy(p, braced && !p.poise, cause, aimed);
      if (heavy) this.bringDown(p, heavy, cause);
      else {
        this.animate(p, 'hurt', sec(0.3));
        p.free = p.until;
      }
    }
    if (!p.hp) {
      clearArt(p);
      this.spent(p);
      this.bufferedDash.delete(p);
      p.dead = this.t + sec(8);
      if (cause && !this.challenge) p.fallen = fellTo(cause);
      this.deaths++;
      p.souls = 0;
      this.halt(p);
      ask('down', this, p);
      p.input = neutral();
      this.animate(p, 'death', sec(8));
    }
  }
  private bless(p: Fighter, m: Mob) {
    if (!this.grounds || p.trip || p.blessing <= this.t || p.nextBlessing > this.t || m.child || this.campOf(m) < 0) return;
    p.souls++;
    p.nextBlessing = this.t + sec(4);
    this.emit('soul', m, 1, p, undefined, p.id);
  }
  /** Lands on everybody it reaches. One that is `aimed` comes from the fight itself, which also says what follows. */
  strike(m: Mob, aimed?: Aimed) {
    const t = this.t;
    let turned = 0;
    for (const p of this.people.values()) {
      if (!alive(p) || !(aimed ? aimed.reaches(p) : this.inBlow(m, p)) || (m.kind === 'dummy' ? p.train <= t : this.area === 'shore' && safe(p)))
        continue;
      // Not even a dodge or a guard gains anything while nothing can happen to him.
      if (p.truce > t) continue;
      const training = m.kind === 'dummy';
      p.mounted = false;
      if (!training) p.combat = t + sec(5);
      if (t < p.immune) {
        if (training) this.drill?.(p, true);
        if (!p.slipped && t - p.endDash + frameData[p.calling].dash.total <= sec(0.18) && p.cool <= t) {
          if (!training) {
            this.bless(p, m);
            this.record(p, 'dodge', 'dodge/' + m.id + '/' + t);
            p.riposteId = m.id + '/' + t;
            p.riposteAt = t;
          }
          ask('answered', this, p, 'dodge');
          p.artState.target = m.id;
          p.artState.chase = t + sec(4);
          p.still = t + (p.worn.jade === 'calm' ? breath.kept : breath.lasts);
          p.cool = t + sec(6);
          p.dash = t;
          p.lightStep = p.stats.gear.light;
          const dodge = this.emit('parry', p);
          if (this.areaPreview) dodge.evaded = true;
        }
        continue;
      }
      if (m.kind !== 'gate' && !aimed?.firm && p.anim === 'guard' && t <= p.until) {
        if (training) this.drill?.(p, true);
        const good = perfect(t - p.guard, p.focus);
        if (good) {
          p.artState.turn = t + sec(4);
          p.artState.angle = p.face;
        }
        if (!training && good) {
          this.bless(p, m);
          this.record(p, 'guard', 'guard/' + m.id + '/' + t);
          p.riposteId = m.id + '/' + t;
          p.riposteAt = t;
        }
        if (good) ask('answered', this, p, 'guard');
        if (good && isAdept(p)) turned++;
        if (training && good) {
          p.lessonUntil = t + sec(4);
          this.record(p, 'temper', 'temper/' + t);
        }
        p.focus = good && p.stats.skills.includes('focus');
        if (good && p.hp < p.max && p.stats.skills.includes('riposte')) {
          const restored = Math.min(p.max - p.hp, 2);
          p.hp += restored;
          this.emit('heal', p, restored);
        }
        this.animate(p, 'parry_1', sec(0.34));
        if (good && p.worn.robe === 'cloud') p.dash = t;
        if (good && p.worn.jade === 'twin') p.turned = t + sec(1.5);
        p.lastSlash = -1000;
        this.emit('parry', p, Number(good));
        const reply = (power: number) => ((36 * power) / 100) * (good ? 1.35 : 1);
        this.hit(m, p, this.weighed(p, reply(p.stats.power), reply(p.stats.plain)), undefined, !m.child || good || m.target !== p.id, this.stamp(p), good);
      } else if (!aimed?.firm && ask('wards', this, p, m)) {
        if (training) this.drill?.(p, true);
      } else if (training) {
        p.hp = Math.max(1, p.hp - 3);
        this.emit('hit', p, 3);
        this.drill?.(p, false);
      } else this.hurt(p, aimed?.damage ?? ENEMIES[m.kind as Exclude<EnemyKind, 'dummy'>].damage, m, aimed?.heavy);
    }
    if (aimed) return;
    if (m.kind === 'brute' && this.area === 'lake' && this.winter && distance(m, lakePlaces.ice) < 5) {
      this.iceUntil = t + sec(90);
      this.emit('parry', lakePlaces.ice);
    }
    this.challenge?.strike(m);
    if (!this.challenge && m.kind === 'brute' && this.area === 'shore')
      trees.forEach((b, i) => {
        const guide = this.people.get(m.target);
        if (distance(b, m) < 3)
          this.fell(i, '', toward(m, b), guide && (!this.inBlow(m, guide) || guide.immune > t) ? guide.id : '');
      });
    if (m.pattern?.move === 'ring') this.animate(m, 'art', sec(3.2));
    else this.animate(m, m.kind === 'wisp' ? 'bolt' : m.kind === 'warden' ? 'cleave' : m.kind === 'brute' ? 'slam' : 'claw', 25);
    m.warn = 0;
    m.next = t + (m.kind === 'dummy' ? 90 : 65);
    if (m.pattern) {
      endMove(m.pattern, t);
      m.next = Math.max(m.next, m.pattern.rest);
    }
    // Only now, or the end of its own blow would take the stagger from it again.
    const lord = this.lord(m);
    if (turned) this.stances.wear(m, lord ? turned * stance.guard : Infinity, lord, t);
  }
  /** Whether an enemy may go for somebody at all, near its own place. */
  private reaches(m: Mob, p: Fighter) {
    return (
      nearer(p, m.home, m.kind === 'warden' ? 24 : 23) &&
      alive(p) &&
      (!m.circle || m.circle.members.includes(p.id)) &&
      (m.kind === 'dummy' ? p.train > this.t : this.area === 'lake' || !safe(p))
    );
  }
  /** The nearest it has noticed, and sooner whoever has just struck it. */
  private prey(m: Mob) {
    const sight = m.kind === 'warden' || m.child ? 22 : 10;
    let best: Fighter | undefined,
      least = Infinity;
    for (const p of this.people.values()) {
      if (!this.reaches(m, p) || this.lost.get(m)?.has(p.id) || !((nearer(m, p, sight) && this.notices(m, p)) || p.id === m.target || m.credit[p.id])) continue;
      const score = distance(p, m) - (m.credit[p.id]?.last > this.t - sec(4) ? 6 : 0);
      if (score >= least) continue;
      best = p;
      least = score;
    }
    return best;
  }
  /** What roams the field, of which two robes speak. The gate, the guardian and the dummy are no such thing. */
  private roams(m: Mob) {
    return !m.child && m.kind !== 'warden' && m.kind !== 'dummy' && !this.challenge;
  }
  /** Whatever runs after him has nobody to go after any more, once he has let everybody be for a while: it helps whoever wants
   * to get away, and gives whoever hunts no foe less at his back. Who is about to strike him keeps him in sight, so that nobody
   * is rid of a foe by stepping out of its blow. */
  private slipAway(p: Fighter) {
    if (this.t - (this.struck.get(p) ?? -Infinity) < sec(4)) return;
    for (const m of this.mobs.values())
      if (m.target === p.id && !m.warn && this.roams(m)) this.lost.set(m, (this.lost.get(m) ?? new Set()).add(p.id));
  }
  private notices(m: Mob, p: Fighter) {
    return p.worn.robe !== 'leaf' || p.combat > this.t || !this.roams(m);
  }
  /** Three may strike at the same fighter from near and two from afar, and only two in all at whoever comes in the robe of the ferry. */
  private waits(m: Mob, p: Fighter) {
    const near = this.beset.near.get(p.id) ?? 0,
      far = this.beset.far.get(p.id) ?? 0;
    if (p.worn.robe === 'ferry' && this.roams(m)) return near + far >= 2;
    return m.kind === 'wisp' ? far >= 2 : near >= 3;
  }
  private count(m: Mob) {
    const strikers = m.kind === 'wisp' ? this.beset.far : this.beset.near;
    strikers.set(m.target, 1 + (strikers.get(m.target) ?? 0));
  }
  private enemyStep(m: Mob) {
    if (m.led) return;
    const t = this.t;
    if (!m.hp) {
      if (!m.respawn || m.respawn > t) return;
      // In a rift they stand up between those who crowd there. They take two seconds for it, as ever.
      if (!this.rift?.has(this, m))
        for (const p of this.people.values())
          if (nearer(p, m.home, 2)) {
            m.respawn += HZ;
            return;
          }
      if (this.groveRespawn?.id === m.id) {
        Object.assign(m, this.groveRespawn);
        this.groveRespawn = undefined;
      }
      m.hp = m.max;
      this.lost.delete(m);
      if (m.defeatedAt !== undefined) delete m.defeatedAt;
      if (this.grounds?.nests.has(m.id)) m.awake = false;
      m.born = t;
      m.credit = {};
      m.target = '';
      m.warn = 0;
      m.next = t + 120 + (m.reserveSlot ?? 0) * 8;
      Object.assign(m, m.home);
      this.animate(m, 'spawn', 120);
      return;
    }
    if (this.grounds?.waiting(m)) {
      const center = camps[this.grounds.nests.get(m.id)!];
      for (const p of this.people.values()) {
        if (p.session && alive(p) && distance(p, center) <= trigger) {
          m.awake = true;
          m.born = t;
          m.next = t + sec(1.2);
          this.animate(m, 'spawn', sec(1.2));
          break;
        }
      }
      return;
    }
    this.stances.step(m, t);
    const training = m.kind === 'dummy';
    // Distant idle enemies need awareness updates, but not a per-tick search for targets.
    if (!m.target && !m.warn && m.anim === 'idle' && m.hp === m.max && !training && (t + turnOf(m.id)) % 6) return;
    if (!this.visible(m) || m.kind === 'gate') return;
    if (m.warn) {
      if (t >= m.warn) this.strike(m);
      return;
    }
    if (this.areaPreview && this.reactions.stunned(m, t, this.area, this.winter, this.iceOpen)) return;
    if (m.until > t) return;
    if (m.pattern && m.pattern.rest > t) {
      m.anim = 'idle';
      return;
    }
    let target = m.target ? this.people.get(m.target) : undefined;
    if (target && (!this.reaches(m, target) || this.lost.get(m)?.has(target.id))) target = undefined;
    if (!target || t >= m.lock) {
      target = this.prey(m);
      m.target = target?.id ?? '';
      m.lock = t + 60;
    }
    if (!target) {
      if (m.kind !== 'warden' && m.kind !== 'dummy' && t - m.next > sec(5)) {
        m.hp = m.max;
        m.credit = {};
      }
      if (!within(m, m.home, 0.2)) {
        m.face = toward(m, m.home);
        Object.assign(m, offset(m, m.face, 5 / HZ));
        m.anim = 'move';
      } else m.anim = 'idle';
      return;
    }
    const ranged = m.kind === 'wisp';
    m.face = toward(m, target);
    m.radius = ranged ? 12 : m.kind === 'warden' ? 5 : m.kind === 'brute' ? 3.5 : 2.65;
    if (distance(m, target) > (ranged ? 8 : m.radius - 0.75) && !training) {
      const step = ENEMIES[m.kind as Exclude<EnemyKind, 'dummy'>].speed / HZ;
      Object.assign(m, offset(m, m.face, step));
      constrain(m, this.area, this.winter, this.iceOpen);
      m.anim = 'move';
    } else if (t >= m.next) {
      if (this.waits(m, target)) return;
      this.count(m);
      const attack = m.pattern && beginMove(m.pattern, m.hp, m.max);
      if (attack) m.radius = attack.radius;
      m.warn = t + (attack?.ticks ?? windup(m.kind));
      this.animate(
        m,
        attack?.anim ?? (ranged ? 'bolt_windup' : m.kind === 'warden' ? 'cleave_windup' : m.kind === 'brute' ? 'slam_windup' : 'claw_windup'),
        m.warn - t,
      );
      this.alert(m);
    } else m.anim = 'idle';
  }

  get gateMob() {
    return [...this.mobs.values()].find((m) => m.kind === 'gate');
  }
  get open() {
    const g = this.gate;
    return g.phase === 'fight' && (g.cracks >= 4 || (this.t >= g.breath && this.t < g.breath + sec(3.8)));
  }
  private layerHP() {
    // Lock each layer on creation. A disconnect or a late arrival never heals the current layer.
    const n = [...this.people.values()].filter(
      (p) => !p.trip && p.session && alive(p) && distance(p, places.gate) <= 22,
    ).length;
    return 2100 * Math.max(1, Math.min(20, n));
  }
  gateInfo(id: string): GateInfo {
    const g = this.gate;
    const mark = g.marks[id];
    return {
      phase: g.phase,
      ...(this.areaPreview && g.phase === 'rest' && g.result && {
        result: g.result,
        ...(g.shares && { share: g.shares[id] ?? 'missed' }),
      }),
      left: Math.max(0, Math.ceil((g.end - this.t) / HZ)),
      layer: g.layer,
      cracks: g.cracks,
      open: this.open,
      credit: mark?.beats.length ?? 0,
      creditLeft: mark?.beats.length ? Math.max(0, Math.ceil((mark.last + participationWindow - this.t) / HZ)) : undefined,
      recorded: mark?.beats.includes(Math.floor((this.t - g.end + sec(240)) / sec(10))) || undefined,
      hp: g.hp,
      max: g.max,
    };
  }
  restoreGate(saved: GateState) {
    this.gate = saved;
    if (saved.phase === 'fight') {
      const m = this.spawn('gate', places.gate);
      m.hp = saved.hp;
      m.max = saved.max;
    }
  }
  private endGate(won: boolean) {
    const g = this.gate;
    const grants: Grants = {};
    const shares: NonNullable<GateState['shares']> = {};
    if (won || this.areaPreview)
      for (const [id, mark] of Object.entries(g.marks)) {
        const kind = gateRank(mark, this.t);
        if (!kind) continue;
        if (!won) {
          if (kind === 'gate') {
            grants[id] = { kind: 'late', source: g.id, consolation: true };
            shares[id] = 'effort';
          }
          continue;
        }
        if (this.areaPreview) shares[id] = kind === 'gate' ? 'full' : 'late';
        const family = (Object.keys(mark.families) as Family[]).sort((a, b) => mark.families[b]! - mark.families[a]!)[0];
        grants[id] = { kind, source: g.id, family };
        const p = this.people.get(id);
        if (p && alive(p) && !p.home) p.souls += g.shards;
      }
    for (const [id, m] of this.mobs) if (m.child || m.kind === 'gate') this.mobs.delete(id);
    this.gate = { ...emptyGate(), phase: 'rest', end: this.t + sec(240) };
    if (this.areaPreview) {
      this.gate.result = won ? 'won' : 'lost';
      this.gate.shares = shares;
    }
    this.settlements.push({ grants, gate: structuredClone(this.gate) });
    this.emit('death', places.gate);
  }
  private gateStep() {
    const g = this.gate,
      t = this.t;
    if (g.phase === 'rest' && t >= g.end) {
      g.phase = 'ready';
      delete g.shares;
      delete g.result;
    }
    if (g.phase === 'ready')
      for (const p of this.people.values())
        if (!p.trip && alive(p) && within(p, places.gate, 22)) {
          g.phase = 'calling';
          g.id = this.epoch + '/gate/' + t;
          g.end = t + sec(this.areaPreview ? 30 : 15);
          break;
        }
    if (g.phase === 'calling' && t >= g.end) {
      g.phase = 'fight';
      g.end = t + sec(240);
      g.breath = t + sec(1);
      g.max = g.hp = this.layerHP();
      const m = this.spawn('gate', places.gate);
      m.hp = m.max = g.hp;
    }
    if (g.phase !== 'fight') return;
    if (t >= g.end) {
      this.endGate(false);
      return;
    }
    const m = this.gateMob!;
    if (t >= g.breath + sec(7.5)) g.breath = t + HZ;
    m.warn = t < g.breath ? g.breath : 0;
    m.radius = 8;
    if (m.warn === t + HZ) this.alert(m);
    if (t === g.breath) {
      this.strike(m);
      const count = [...this.mobs.values()].filter((e) => e.child).length;
      for (let i = 0; i < Math.min(6 - count, 3); i++) this.spawn('husk', offset(m, (i - 1) * 0.6, 2.8), true);
    }
    m.style = this.open ? 'open' : '';
  }
  private rewardHands(hits: Hit[], damage: number) {
    if (!this.areaPreview || damage <= 0) return;
    for (const { hand, from: p } of hits) {
      if (!hand || p.lastRebate === this.t || !alive(p) || p.cast <= this.t) continue;
      const saved = Math.min(rebate, rebateCap - p.rebated, p.cast - this.t);
      if (saved <= 0) continue;
      p.lastRebate = this.t;
      p.cast -= saved;
      p.rebated += saved;
    }
  }
  /** What the blows of those with all their skills do besides the damage: they wear an enemy's stance down and feed their own. */
  private shaken(m: Mob, hits: Hit[], damage: number) {
    if (damage <= 0) return;
    for (const hit of hits) {
      const p = hit.from;
      if (!isAdept(p)) continue;
      ask('landed', this, p, m, hit);
      // Better gear makes no blow heavier. That of a flying sword has none of it to begin with.
      const geared = hit.family && !hit.geared ? 100 : Math.max(100, p.stats.power);
      this.stances.wear(m, (hit.power * 100) / geared, this.lord(m), this.t);
    }
  }
  private resolve(m: Mob, hits: Hit[]) {
    if (m.kind === 'dummy') {
      this.shaken(m, hits, 1);
      for (const { from: p, power, family } of hits) {
        this.emit('hit', m, power, undefined, undefined, p.id);
        if (!family || p.lessonUntil <= this.t || p.train <= this.t || p.hero.mastery[family] < 48) continue;
        const rank = p.hero.mastery[family] >= 960 ? 'master' : 'test';
        if (p.hero.quests.includes(rank + '-' + family)) continue;
        this.settlements.push({ grants: { [p.id]: { kind: 'lesson', source: rank + '/' + family, family } } });
        p.lessonUntil = 0;
      }
      return;
    }
    if (!this.mobs.has(m.id)) return;
    if (this.challenge) {
      for (const hit of hits) hit.from.combat = this.t + sec(5);
      const damage = this.challenge.damage(m, hits);
      this.rewardHands(hits, damage);
      if (damage > 0) this.emit('hit', m, damage);
      m.hp -= damage;
      this.shaken(m, hits, damage);
      if (m.hp <= 0) {
        m.warn = 0;
        this.felled(m);
        // No blow is heavy here: it is only seen that he was struck.
      } else if (damage > 0) this.reactions.contact(m, [], this.t);
      return;
    }
    // The end of a rift has taken it back in this very tick, after the blow.
    if (m.hp <= 0) return;
    const t = this.t,
      g = this.gate,
      start = g.end - sec(240);
    for (const hit of hits) {
      const p = hit.from;
      p.combat = t + sec(5);
      this.struck.set(p, t);
      this.lost.get(m)?.delete(p.id);
      if (m.kind === 'gate') {
        const open = this.open;
        if (hit.family === 'crush' && !open) {
          g.cracks++;
          hit.support = true;
        }
        if (!open) hit.power = Math.max(1, Math.round(hit.power * 0.2));
        else if (!g.broken && ++g.opens >= 3) g.broken = true;
        if (g.cracks >= 4) g.broken = true;
      } else if (m.child && hit.support && eligible(p, m, t)) {
        recordBeat(g.marks, p.id, t, hit.family, start);
        g.broken = true;
      }
    }
    // The gate has an event ledger of its own. It never awards an ordinary kill.
    const total = hits.reduce((sum, h) => sum + h.power, 0);
    const damage =
      m.kind === 'gate' ? Math.min(g.broken ? m.hp : Math.max(0, m.hp - 1), total) : resolveHits(m.hp, hits, m.credit, t);
    if (m.kind === 'gate') {
      const ratio = damage / Math.max(1, total);
      for (const hit of hits)
        if (alive(hit.from) && eligible(hit.from, m, t))
          gateDamage(g.marks, hit.from.id, t, start, g.layer, m.max, hit.power * ratio, !!hit.support, hit.family);
    }
    this.rewardHands(hits, damage);
    const contributions = new Map<string, number>();
    for (const hit of hits) contributions.set(hit.from.id, (contributions.get(hit.from.id) ?? 0) + hit.power);
    for (const [id, power] of contributions) contributions.set(id, Math.round((damage * power) / total));
    this.emit('hit', m, damage, undefined, undefined, contributions);
    m.hp -= damage;
    this.shaken(m, hits, damage);
    if (m.kind === 'gate') {
      g.hp = m.hp;
      if (m.hp <= 0) {
        if (g.layer === 3) {
          this.endGate(true);
          return;
        }
        g.layer++;
        g.broken = false;
        g.cracks = 0;
        g.opens = 0;
        g.max = g.hp = m.max = m.hp = this.layerHP();
      }
      return;
    }
    if (m.hp) {
      if (damage > 0) this.reactions.contact(m, hits, t);
      return;
    }
    this.felled(m);
    if (m.child) {
      g.shards = Math.min(12, g.shards + 1);
      this.mobs.delete(m.id);
      return;
    }
    const grants: Grants = {};
    const boss = m.kind === 'warden';
    if (this.grounds?.captains.has(m.id)) {
      for (const [id, owner] of this.grounds.cover) {
        if (owner !== m.id) continue;
        const other = this.mobs.get(id);
        if (other?.hp && !other.warn && other.anim !== 'spawn' && distance(m,other) <= AEGIS.reach)
          this.animate(other, 'stagger', sec(AEGIS.reel));
      }
    }
    if (this.rift?.fell(this, m)) return;
    for (const [id, c] of Object.entries(m.credit)) {
      const p = this.people.get(id);
      if (!p || !this.earned(m, p, c)) continue;
      const watch =
        this.area === 'shore' && !boss
          ? distance(m.home, camps[6]) < 8
            ? 'east'
            : distance(m.home, camps[7]) < 8
              ? 'north'
              : undefined
          : undefined;
      grants[id] = { source: this.source(m), kind: boss ? 'boss' : 'mob', family: c.family, watch };
      if (p.hero.journey?.active && this.area === 'shore' && !boss) grants[id].camp = this.campOf(m);
      if (c.automatic) grants[id].automatic = c.automatic;
      const camp = grants[id].camp,
        artState = p.artState;
      if (!c.automatic && p.hero.journey?.arts && camp !== undefined && camp >= 0 && artState.camp === camp) {
        // Compare a whole camp by the same hand. Whoever joins for its last enemy has not passed it.
        if (++artState.kills >= 4) {
          grants[id].study = {
            camp,
            ticks: this.t - artState.since + 1,
            hits: artState.hits,
            kills: artState.kills,
            art: equippedArt(p.hero)?.art ?? 'none',
          };
          Object.assign(artState, freshTry);
        }
      }
      if (!c.automatic && p.petTicks >= 300 * HZ && animals(p.hero)?.pet) {
        grants[id].pet = animals(p.hero)!.pet;
        p.petTicks = 0;
      }
      if (m.circle?.untouched.includes(id)) {
        grants[id].untouched = true;
        if (m.pattern) grants[id].cleanVersion = 2;
      }
      this.reap(m, p);
    }
    if (boss) {
      this.mobs.delete(m.id);
      this.warden = undefined;
      this.bossReady = t + sec(300);
    } else {
      const delay = this.respawnDelay(m);
      if (delay < campRespawn) m.defeatedAt = t;
      m.respawn = t + delay;
    }
    if (Object.keys(grants).length) this.settlements.push({ grants });
  }
  /** Whether what somebody has done to a fallen enemy of the field in the last fifteen seconds earns a share of it: a blow
   * turned aside, or a tenth of its health, and of the great one a hundredth. */
  earned(m: Mob, p: Fighter, c: Contribution) {
    const { t } = this;
    if (!eligible(p, m, t) || c.last < t - sec(15)) return false;
    recentCredit(c, t);
    return c.defended || c.damage >= m.max * (m.kind === 'warden' ? 0.01 : 0.1);
  }
  /** What a fallen enemy leaves to one of those who struck it, in the open field and in a room alike. */
  reap(m: Mob, p: Fighter) {
    ask('felled', this, p, this.lord(m));
    const drop = m.kind === 'wisp' ? 2 : 1;
    if (alive(p)) {
      p.souls += drop;
      if (p.worn.jade === 'drop') p.dash = this.t;
      p.hp = Math.min(p.max, p.hp + 2 * drop);
    }
    this.emit('soul', m, drop, p, undefined, p.id);
  }
  /** Hold seats for people already fighting. Vacancies go to the closest living swordsmen. */
  private gather(m: Mob, summoner?: string) {
    const inside = (p?: Fighter): p is Fighter => !!p && alive(p) && p.session && distance(p, m.home) < 24;
    const old = m.circle;
    // On most ticks nobody comes or goes.
    if (old?.members.every((id) => inside(this.people.get(id)))) {
      let more = false;
      if (old.members.length < wardenLimit) for (const p of this.people.values()) more ||= inside(p) && !old.members.includes(p.id);
      if (!more) return;
    }
    const members = old?.members.filter((id) => inside(this.people.get(id))) ?? [];
    if (members.length < wardenLimit) {
      const next = [...this.people.values()].filter((p) => inside(p) && !members.includes(p.id));
      next.sort(
        (a, b) =>
          Number(b.id === summoner) - Number(a.id === summoner) ||
          distance(a, m.home) - distance(b, m.home) ||
          a.id.localeCompare(b.id),
      );
      for (const p of next.slice(0, wardenLimit - members.length)) members.push(p.id);
    }
    // Only an unbroken run from the opening bell earns the optional distinction.
    m.circle = { members, untouched: old ? old.untouched.filter((id) => members.includes(id)) : members.slice() };
  }
  wardenInfo(id: string): Frame['warden'] {
    const circle = this.warden?.circle;
    if (circle) {
      const pattern = this.warden?.pattern;
      return {
        count: circle.members.length, joined: circle.members.includes(id), untouched: circle.untouched.includes(id),
        ...(pattern && {
          entrants: pattern.entrants, phase: pattern.phase,
          ...(this.warden?.warn && { move: pattern.move }),
          ...(pattern.rest > this.t && { opening: pattern.rest - this.t }),
        }),
      };
    }
    if (this.bossReady > this.t) return { wait: Math.ceil((this.bossReady - this.t) / HZ) };
  }
  summon(summoner?: string) {
    if (this.area !== 'shore' || this.t < this.bossReady || this.warden) return false;
    this.warden = this.spawn('warden', places.boss);
    this.gather(this.warden, summoner);
    if (this.areaPreview) {
      const entrants = this.warden.circle!.members.length;
      this.warden.hp = this.warden.max = fieldHP(entrants);
      this.warden.pattern = { entrants, phase: 1, sweeps: 0, move: 'fan', rest: 0 };
    }
    return true;
  }
  respawn(p: Fighter, atStone: boolean) {
    if (!p.dead || this.t < p.dead) return false;
    const shrine = atStone && p.hero.quests.includes('shrine') && this.area === 'shore';
    const q = player(p.id, p.hero, shrine ? places.shrine : origin);
    q.auto = p.auto;
    q.session = p.session;
    q.latency = p.latency;
    q.hp = shrine ? Math.ceil(q.max * 0.7) : q.max;
    q.immune = this.t + sec(3);
    // At the stone he is not in full health yet.
    q.kept = p.kept;
    q.glows = p.glows;
    Object.assign(p, q);
    return true;
  }
  /** Whether there is anybody to push aside. */
  private get jostled() {
    for (const m of this.mobs.values()) if (m.target && movable(m)) return true;
    return false;
  }
  step() {
    if (this.urgent.size) this.urgent.clear();
    this.t++;
    if (!this.challenge && this.t % HZ === 1) this.updateCamps();
    this.rift?.step(this);
    if (this.hits.size) this.hits.clear();
    const { near, far } = this.beset;
    if (near.size) near.clear();
    if (far.size) far.clear();
    if (!this.challenge && this.area === 'shore') {
      if (this.warden) this.gather(this.warden);
      this.gateStep();
      this.bamboo();
    }
    for (const p of this.people.values()) {
      this.heroStep(p);
      if (this.grounds && !this.challenge && !this.opposed) prayer(p, this.t);
    }
    this.challenge?.step(this);
    for (const m of this.mobs.values())
      if (m.warn && m.target) this.count(m);
    for (const m of this.mobs.values()) this.enemyStep(m);
    this.missiles();
    this.burn();
    for (const [m, hits] of this.hits) this.resolve(m, hits);
    if (this.areaPreview && !this.challenge && this.jostled)
      separate([...this.mobs.values()], [...this.people.values()].filter(alive).sort((a,b) => a.id.localeCompare(b.id)), this.area, this.winter, this.iceOpen);
  }
}
