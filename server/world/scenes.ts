import { randomUUID } from 'node:crypto';
import { closed, equippedArt, placeWard, type Art, type Shown, type Walk } from '../../src/world/arts';
import { canSpread, current, freshHero, requireRule, type Hero } from '../../src/world/build';
import type { BodyId } from '../../src/world/bodies';
import type { Calling } from '../../src/world/callings';
import type { Fighter } from '../../src/world/hits';
import { unlock } from '../../src/world/journey';
import { HZ, key, neutral, type Effect } from '../../src/world/protocol';
import { bare, joined, listed, say, textOf, thing, type Said, type Saying } from '../../src/world/say';
import { bruteCamp, camps, distance, offset, pt, toward, trees, type Point } from '../../src/world/shore';
import type { Staging, Training } from '../../src/world/teaching';
import { threatened } from '../../src/world/telegraph';
import { equip, Zone, type Mob } from '../../src/world/zone';

export type Pupil = {
  id: string;
  name: string;
  latency: number;
  auto: boolean;
  /** Inherited from the owning dojo. Never copied to the borrowed hero. */
  areaPreview?: boolean;
  /** Missing while there is no choice of a calling. */
  calling?: Calling;
  body?: BodyId;
};
/** The three sets of the plan, all in +0 gear. An empty slot is tried with the set of the first art. */
const sets = {
  body: { root: 'focus', weapon: 'sun', charm: 'coal', pair: ['slash', 'crush'] },
  breath: { root: 'pursuit', weapon: 'mist', charm: 'pearl', pair: ['pierce', 'slash'] },
  ward: { root: 'focus', weapon: 'mist', charm: 'pearl', pair: ['crush', 'pierce'] },
} as const;
/** The loan of a scene. Nothing in it comes from the pupil, so a wealthy one has no easier lesson. */
export function lend({ name, calling, body }: Pupil, art: Art | 'none'): Hero {
  const h = freshHero(name, calling, body),
    { pair, ...set } = sets[art === 'none' ? 'body' : art];
  h.xp = 20315;
  h.rootKnown = true;
  h.owned = ['link', 'sun', 'mist', 'coal', 'pearl', 'anchor', 'form'];
  h.mastery = { slash: 240, pierce: 240, crush: 240 };
  h.quests.push('test-slash');
  Object.assign(h.presets[0], set, { pair: [...pair] });
  // The set is lent for the way the pupil fights in, so there is no other one to change from.
  if (calling) h.worn = calling;
  unlock(h, ['realm', 'arts', ...(calling ? (['classes'] as const) : [])], h.xp);
  const b = h.journey!.arts!;
  Object.assign(b, { lessons: { body: 3, breath: 5, ward: 3 }, bonds: ['slash'] });
  b.kits[0] = { art, alternate: false, bond: 'slash' };
  return h;
}
/** Grass without bamboo or a post, out of reach of the safe light of the dock. */
export const meadow = pt(-30, -10);
export const north = Math.PI;
/** A post of the bell coast, where no bamboo falls into the lesson. */
const post = 'camp6',
  stake = camps[6];
export const unbreakable = 9999;
/** What the rules made of a blow for the pupil. */
export type Answer = 'guard' | 'early' | 'dodge' | 'hit' | 'slip' | 'away';
export const near = (p: Point, q: Point, d: number) => distance(p, q) <= d;
/** What the ferryman says after a lesson that was known already. */
const thanks: Record<Art, Saying> = {
  body: say('lessons.thanksBody'),
  breath: say('lessons.thanksBreath'),
  ward: say('lessons.thanksWard'),
};

/** A place on the ground, with what it is called. */
export type Spot = Point & { label: Saying; done: boolean };
/** What can be done beside fighting. */
export type Act = [id: string, name: Saying];
const spoken = (...said: Said[]) => said.flatMap(listed).map(bare);

/** A private stretch of shore with a borrowed swordsman and one task. The rules of the open world run in it unchanged.
 * A subclass lays it out and reads from what happened, never from the keys, whether the task is done. */
export abstract class Scene {
  readonly z: Zone;
  readonly p: Fighter;
  readonly end: number;
  /** Lines that have not been sent yet. */
  readonly told: Said[] = [];
  walk?: Walk;
  /** Why the pupil may not stay. A switch that goes off closes the scene. */
  why: (h: Hero) => Saying | undefined = (h) => closed(h, this.art, this.step);
  /** What it proves beside a lesson and a walk. */
  gain?: Partial<Shown>;
  /** Said when it was solved and there was nothing left to write down. */
  parting: Said = say('lessons.solvedAgain');
  protected friend?: Fighter;
  /** A narrow way. Whoever steps off it is put back to where the scene began. */
  protected lane?: Staging['lane'];
  /** With the ferryman there, the blows meant for the pupil are meant for him. */
  protected shields = true;
  protected hint: Said = [];
  protected volley: string[] = [];
  protected abstract readonly title: Saying;
  private over = 0;
  private quiet = 0;
  private solved = false;
  constructor(
    readonly pupil: Pupil,
    readonly start: number,
    readonly art: Art | 'none',
    readonly step: number | undefined,
    protected readonly center: Point,
    protected readonly at: Point,
    hero: Hero,
    seconds = 90,
  ) {
    const z = (this.z = new Zone('shore', randomUUID(), pupil.areaPreview));
    z.t = start;
    z.mobs.clear();
    this.end = start + seconds * HZ;
    const p = (this.p = z.join(pupil.id, hero, at));
    z.onVolley = (caster, targets) => {
      if (caster === p) this.volley = targets.map((m) => m.id);
    };
    Object.assign(p, { latency: pupil.latency, auto: false, session: true, face: north });
    p.lastInput = p.lastActive = z.t;
  }
  /** Reads one tick. True once the task is done. */
  protected abstract judge(events: Effect[]): boolean;
  protected marks(): Spot[] {
    return [];
  }
  protected acts(): Act[] {
    return [];
  }
  act(_: string) {
    requireRule(false, 'refusals.notNow');
  }
  /** A lesson can be missed as often as needed. A road may end with a fall, and the pupil may cut without keys. */
  protected get road() {
    return !!this.walk;
  }
  /** Where the ferryman stands. */
  protected seat(): Point {
    return offset(this.p, Math.PI / 2, 1.7);
  }
  /** The ferryman takes part. He cannot be hurt, so the lesson stays the pupil's own. */
  accompany() {
    const friend = (this.friend = this.z.join('ferryman', freshHero(textOf(thing('ferryman'))), this.seat()));
    Object.assign(friend, { auto: false, immune: Infinity, cool: Infinity, face: this.p.face });
    this.parting = joined(thing('ferryman'), thanks[this.art === 'none' ? 'body' : this.art]);
  }
  get late() {
    return !this.over && this.z.t >= this.end;
  }
  /** The pupil has walked away from the lesson. */
  get left() {
    return distance(this.p, this.center) > 26;
  }
  view(): Training {
    const { z, p, title, hint } = this,
      marks = this.marks(),
      acts = this.over ? [] : this.acts();
    const scene: Staging = {
      title: textOf(title),
      hint: textOf(hint),
      pair: [...current(p.hero).pair],
      marks: marks.map((m) => ({ ...m, label: textOf(m.label) })),
      acts: acts.map(([id, name]) => ['study:do:' + id, textOf(name)]),
      bearer: this.friend?.id,
      lane: this.lane,
      said: {
        title: spoken(title),
        hint: spoken(hint),
        marks: spoken(...marks.map((m) => m.label)),
        acts: spoken(...acts.map(([, name]) => name)),
      },
    };
    return {
      ...{ id: z.epoch, step: 0, form: 0, response: false, progress: 0, scene },
      left: Math.max(0, Math.ceil((this.end - z.t) / HZ)),
    };
  }
  protected foe(kind: 'husk' | 'brute', at: Point, hp?: number): Mob {
    const m = this.z.spawn(kind, at);
    if (hp) m.max = m.hp = hp;
    m.next = this.z.t + 2 * HZ;
    return m;
  }
  /** Stands where it is and does nothing. */
  protected root(m: Mob) {
    return Object.assign(m, { next: Infinity, until: this.end + 9 * HZ });
  }
  /** Comes for the pupil, also from farther than a wild one would. */
  protected set(m: Mob) {
    Object.assign(m, { until: 0, target: this.p.id, lock: this.z.t + HZ });
  }
  /** Says what to change. It stays on the screen, and the same words are not sent again at once. */
  protected tell(said: Said) {
    if (textOf(this.hint) === textOf(said) && this.z.t < this.quiet) return;
    this.hint = said;
    this.quiet = this.z.t + 4 * HZ;
    this.told.push(said);
  }
  /** The last blow stays in the picture for a moment before the pupil is back at the dock. */
  protected finish(solved: boolean, ticks = HZ) {
    this.solved = solved;
    this.over = this.z.t + ticks;
    for (const m of this.z.mobs.values()) Object.assign(m, { warn: 0, next: Infinity });
  }
  /** Until the second button has done what it was used for: the blades have landed, or the circles gone off. */
  protected get busy() {
    const { flying, rings } = this.z;
    return !!flying.length || rings.some((r) => !r.beat);
  }
  /** Whether it was used on two at once. */
  protected get parted() {
    return this.p.calling === 'seal'
      ? this.z.rings.length > 1
      : this.volley.length === 2 && this.volley[0] !== this.volley[1];
  }
  /** Back to the start with nothing open, as after a walk there. */
  protected back() {
    const { z, p, at } = this;
    Object.assign(p, { x: at.x, z: at.z, endDash: z.t, hitAt: 0, comboUntil: 0 });
    Object.assign(p.artState, { turn: -1, chase: -1 });
  }
  private get off() {
    const { lane, p } = this;
    if (!lane) return false;
    const way = toward(lane.from, lane.to);
    return Math.abs((p.x - lane.from.x) * Math.cos(way) - (p.z - lane.from.z) * Math.sin(way)) > lane.half;
  }
  /** Undefined while it goes on, then whether the task was done. */
  advance(): boolean | undefined {
    const { z, p } = this,
      from = z.events.length;
    if (!this.road) p.input.keys &= ~key.auto;
    const { friend, over } = this;
    if (friend && this.shields)
      for (const m of z.mobs.values()) if (m.target === p.id) Object.assign(m, { target: friend.id, lock: Infinity });
    z.step();
    // Nothing in here is worth anything outside.
    z.settlements.length = 0;
    for (const m of z.mobs.values()) if (!m.hp) m.respawn = 0;
    if (!over && this.off) {
      this.tell(say('lessons.offLane'));
      this.back();
    }
    if (!over && this.judge(z.events.slice(from)) && !this.over) this.finish(true);
    if (!this.over && !this.road && p.hp < 50) p.hp = p.max;
    if (over && z.t >= over) return this.solved;
  }
  /** Whoever fell is lent a second breath to walk home with, so the screen of a real death never shows. */
  protected rise() {
    const { p } = this;
    if (!p.dead) return;
    p.dead = 0;
    p.hp = 1;
    p.until = this.z.t;
  }
  shown(solved: boolean): Shown | undefined {
    const { art, step, walk, z, pupil, gain } = this;
    if (!solved && !walk) return;
    return { id: pupil.id, attempt: z.epoch, art, step: solved ? step : undefined, walk, ...(solved ? gain : {}) };
  }
}

/** One Thạch quỷ alone with the pupil. It waits after each blow, so there is time to answer and to read the line. */
export abstract class Duel extends Scene {
  protected readonly brute: Mob;
  private due = 0;
  constructor(
    pupil: Pupil,
    start: number,
    art: Art,
    step: number | undefined,
    center: Point,
    at: Point,
    stands: Point,
    hero?: Hero,
  ) {
    super(pupil, start, art, step, center, at, hero ?? lend(pupil, art));
    this.brute = this.foe('brute', stands, unbreakable);
  }
  protected abstract struck(answer: Answer): boolean;
  private answer(events: Effect[]): Answer {
    const { p, brute } = this,
      own = events.filter((e) => e.x === p.x && e.z === p.z),
      parry = own.find((e) => e.type === 'parry');
    if (parry) return parry.amount === undefined ? 'dodge' : parry.amount ? 'guard' : 'early';
    if (own.some((e) => e.hurt)) return 'hit';
    return threatened(brute, p, true) ? 'slip' : 'away';
  }
  protected judge(events: Effect[]) {
    const { z, brute, due } = this;
    this.due = brute.warn;
    if (!due || z.t < due) return false;
    // The next blow comes when both have settled, and the breath of Tĩnh Thủy is ready again for it.
    this.p.cool = z.t;
    const done = this.struck(this.answer(events));
    if (!done) brute.next = Math.max(brute.next, z.t + 2 * HZ);
    return done;
  }
}
export const misread: Record<'early' | 'hit' | 'slip' | 'away', Saying> = {
  early: say('lessons.tooEarly'),
  hit: say('lessons.wasHit'),
  slip: say('lessons.noDash'),
  away: say('lessons.outOfReach'),
};
class Stand extends Duel {
  title = say('lessons.standTitle');
  constructor(pupil: Pupil, start: number) {
    super(pupil, start, 'body', 0, meadow, meadow, offset(meadow, north, 6));
    this.hint = say('lessons.standHint');
  }
  override marks() {
    return [{ ...meadow, label: say('lessons.markStand'), done: false }];
  }
  struck(answer: Answer) {
    const stood = near(this.p, meadow, 1.9);
    if (answer === 'guard' && stood) return true;
    const moved = answer === 'guard' || !stood;
    this.tell(moved ? say('lessons.leftPlace') : misread[answer === 'dodge' ? 'slip' : answer]);
    return false;
  }
}
/** The stalk east of the clearing's middle, and a place from which it stands on the left, where no cut at the brute
 * in the north reaches it. */
const trunk = bruteCamp * 3 + 1,
  // Fists do not reach as far as a sword.
  beside = (c?: Calling) => offset(trees[trunk], Math.atan2(2.8, -0.5), c === 'fist' ? 2.33 : Math.hypot(2.8, 0.5));
class Steer extends Duel {
  title = say('lessons.steerTitle');
  private open = 0;
  constructor(pupil: Pupil, start: number) {
    const at = beside(pupil.calling);
    super(pupil, start, 'body', 1, at, at, offset(at, north, 3.6));
    this.hint = say('lessons.steerHint');
  }
  override marks() {
    return [{ ...pt(trees[trunk].x, trees[trunk].z), label: say('lessons.markTree'), done: false }];
  }
  struck(answer: Answer) {
    if (answer === 'guard') {
      this.brute.next = this.z.t + 5 * HZ;
      this.open = this.p.artState.turn;
      // The three cuts are counted from the guard on.
      this.p.comboUntil = 0;
    } else this.tell(misread[answer === 'dodge' ? 'slip' : answer]);
    return false;
  }
  override judge(events: Effect[]) {
    super.judge(events);
    const { z, p } = this,
      stalk = z.stalks[trunk],
      swing = events.find((e) => e.type === 'swing');
    if (swing && p.artState.cut === 'thrust') {
      this.open = 0;
      if (stalk.owner === p.id && stalk.lands > z.t) {
        this.finish(true, stalk.lands - z.t + HZ / 2);
        return true;
      }
      this.tell(say('lessons.thirdMissedTree'));
    } else if (this.open && z.t > this.open) {
      this.open = 0;
      this.tell(say('lessons.overFourParry'));
    } else if (stalk.lands === z.t) this.tell(say('lessons.treeFellAlone'));
    if (stalk.back > z.t && stalk.lands < z.t - HZ / 2) stalk.back = 0;
    return false;
  }
}
class Lead extends Duel {
  title = say('lessons.leadTitle');
  private readonly stake = offset(meadow, -Math.PI / 2, 2.4);
  /** He stands where the post was, and the slam still has to be led by the pupil. */
  override shields = false;
  override accompany() {
    super.accompany();
    Object.assign(this.brute, { target: this.p.id, lock: Infinity });
  }
  override seat() {
    return this.stake;
  }
  constructor(pupil: Pupil, start: number) {
    super(pupil, start, 'body', 2, meadow, offset(meadow, -Math.PI / 2, 6), meadow);
    this.hint = say('lessons.leadHint');
  }
  override marks() {
    return [{ ...this.stake, label: say('lessons.markPost'), done: false }];
  }
  override judge(events: Effect[]) {
    // It is rooted beside the post, so only the side one comes from decides where the slam goes.
    Object.assign(this.brute, meadow);
    if (this.brute.anim === 'move') this.brute.anim = 'idle';
    return super.judge(events);
  }
  struck(answer: Answer) {
    const spared = !threatened(this.brute, this.stake, true);
    if (spared && ['away', 'slip', 'dodge'].includes(answer)) return true;
    this.tell(say(answer === 'hit' ? 'lessons.leaveStrip' : spared ? 'lessons.noParry' : 'lessons.hitPost'));
    return false;
  }
}
export const undodged = {
  guard: say('lessons.parriedInstead'),
  early: say('lessons.parriedInstead'),
  hit: say('lessons.hitNoDash'),
  slip: say('lessons.dashEarly'),
  away: say('lessons.dashAway'),
};
class Slip extends Duel {
  title = say('lessons.slipTitle');
  constructor(pupil: Pupil, start: number) {
    super(pupil, start, 'breath', 0, meadow, meadow, offset(meadow, north, 6));
    this.hint = say('lessons.slipHint');
  }
  struck(answer: Answer) {
    if (answer === 'dodge') return true;
    this.tell(undodged[answer]);
    return false;
  }
}
/** A dodge, and then both swords for the one who struck, past somebody who stands closer. */
class Chase extends Duel {
  title = say('lessons.chaseTitle');
  private open = 0;
  private sent = false;
  constructor(pupil: Pupil, start: number, step = 1, hero?: Hero) {
    super(pupil, start, 'breath', step, meadow, meadow, offset(meadow, north, 6), hero);
    this.foe('husk', offset(meadow, 1.2, 4), unbreakable).next = Infinity;
    this.hint = say('lessons.chaseHint');
  }
  override marks() {
    const { x, z } = this.brute;
    return [{ x, z, label: say('lessons.markStriker'), done: this.open > 0 }];
  }
  struck(answer: Answer) {
    if (answer === 'dodge') {
      this.open = this.p.artState.chase;
      this.p.cast = this.z.t;
      this.brute.next = this.z.t + 5 * HZ;
    } else this.tell(undodged[answer]);
    return false;
  }
  protected missed(): Saying {
    return say('lessons.flewNearest');
  }
  override judge(events: Effect[]) {
    super.judge(events);
    const { z, p, brute } = this;
    if (events.some((e) => e.type === 'cast')) {
      const aimed = this.volley.length === 2 && this.volley.every((id) => id === brute.id);
      // Near enough, the ordinary rule finds the brute as well. The lesson is the art.
      this.sent = this.open > 0 && aimed && !!equippedArt(p.hero);
      if (!this.sent) this.tell(this.missed());
      this.open = 0;
      p.cast = Math.min(p.cast, z.t + HZ);
    } else if (this.open && z.t > this.open) {
      this.open = 0;
      this.tell(say('lessons.overFourDash'));
    }
    return this.sent && !!z.hits.get(brute)?.some((h) => h.family);
  }
}
/** The charm has been changed and the bonded family put away. Only one of the two matters. */
class Bond extends Chase {
  override title = say('lessons.bondTitle');
  constructor(pupil: Pupil, start: number) {
    const h = lend(pupil, 'breath');
    Object.assign(h.presets[0], { charm: 'coal', pair: ['pierce', 'crush'] });
    super(pupil, start, 4, h);
    this.hint = say('lessons.bondHint', { family: thing('slash') });
  }
  private get worn() {
    return current(this.p.hero).pair.includes('slash');
  }
  override acts(): Act[] {
    return [['pair', say(this.worn ? 'lessons.putAway' : 'lessons.putOn', { family: thing('slash') })]];
  }
  override act(id: string) {
    if (id !== 'pair') return super.act(id);
    const h = structuredClone(this.p.hero);
    h.presets[0].pair = this.worn ? ['pierce', 'crush'] : ['pierce', 'slash'];
    // What is lent knows no feature, but the pupil keeps the keys he came with.
    const { skilled, craft } = this.p;
    equip(this.p, h);
    Object.assign(this.p, { skilled, craft });
    this.hint = say(this.worn ? 'lessons.bondWorn' : 'lessons.bondStowed');
  }
  override missed() {
    return this.worn ? super.missed() : say('lessons.bondMissed', { family: thing('slash') });
  }
}
/** Two who hold a way and do not strike. The pupil chooses between gathering and splitting before the volley. */
class Paths extends Scene {
  title = say('lessons.pathsTitle');
  private readonly foes: Mob[];
  private aimed?: string[];
  constructor(
    pupil: Pupil,
    start: number,
    private readonly both: boolean,
  ) {
    super(pupil, start, 'breath', both ? 3 : 2, meadow, meadow, lend(pupil, 'breath'));
    // The loan arrives with the wrong one of the two.
    current(this.p.hero).spread = !both;
    this.foes = [offset(meadow, north, 7), offset(meadow, north - 0.75, 9)].map((at) =>
      this.root(this.foe('husk', at, unbreakable)),
    );
    this.hint = say(both ? 'lessons.twoWays' : 'lessons.oneWay');
  }
  override marks() {
    const names = this.both ? (['lessons.markFirstWay', 'lessons.markSecondWay'] as const) : (['lessons.markBarrier'] as const);
    return names.map((name, i) => ({ x: this.foes[i].home.x, z: this.foes[i].home.z, label: say(name), done: false }));
  }
  override acts(): Act[] {
    return [['spread', say(current(this.p.hero).spread ? 'lessons.gather' : 'lessons.split')]];
  }
  override act(id: string) {
    if (id !== 'spread') return super.act(id);
    const set = current(this.p.hero);
    requireRule(canSpread(this.p.hero), 'refusals.needsMastery');
    set.spread = !set.spread;
    this.hint = say(set.spread ? 'lessons.nowSplit' : 'lessons.nowGathered');
  }
  judge(events: Effect[]) {
    const { z, foes, both } = this;
    if (events.some((e) => e.type === 'cast')) this.aimed = this.volley;
    if (events.some((e) => e.type === 'swing') && foes.some((m) => z.hits.has(m)))
      this.tell(say('lessons.keepAfar'));
    if (!this.aimed || z.flying.length) return false;
    const [a, b] = this.aimed;
    this.aimed = undefined;
    this.p.cast = z.t;
    if (a && b && (both ? a !== b : a === foes[0].id && b === a)) {
      for (const m of both ? foes : [foes[0]]) {
        m.hp = 0;
        z.emit('death', m);
      }
      return true;
    }
    this.tell(say(both ? 'lessons.oneWayOpen' : 'lessons.bladesApart'));
    return false;
  }
}
/** Around a post of the open. The ward can be set only while nobody has struck yet. */
export abstract class Post extends Scene {
  protected foes: Mob[] = [];
  protected get ward() {
    const w = this.p.artState.ward;
    return w && w.until > this.z.t ? w : undefined;
  }
  protected lay(id: string) {
    const { p, z } = this;
    p.artState.ward = placeWard(p.hero, { area: 'shore', x: p.x, z: p.z }, id, z.t, HZ);
  }
}
class Early extends Post {
  title = say('lessons.earlyTitle');
  private calm = 0;
  private again = 0;
  constructor(pupil: Pupil, start: number) {
    super(pupil, start, 'ward', 0, stake, offset(stake, 0, 3), lend(pupil, 'ward'));
    this.arrange();
  }
  /** They stand and wait. The one who sets the ward in time chooses when it begins. */
  private arrange() {
    const { z, p } = this;
    for (const m of this.foes) z.mobs.delete(m.id);
    this.foes = [-0.25, 0.25].map((side) => this.root(this.foe('husk', offset(stake, north + side, 11), unbreakable)));
    this.calm = z.t + 15 * HZ;
    this.again = 0;
    Object.assign(p, offset(stake, 0, 3), { combat: 0, face: north });
    p.artState.ward = undefined;
    this.hint = say('lessons.earlyHint');
  }
  override marks() {
    return [{ ...stake, label: say('lessons.markPost'), done: !!this.ward }];
  }
  override acts(): Act[] {
    return this.calm ? [['ward', say('lessons.setWard')]] : [];
  }
  override act(id: string) {
    if (id !== 'ward') return super.act(id);
    requireRule(this.calm && this.p.combat <= this.z.t, 'refusals.leaveFight');
    this.lay(post);
    this.hint = say('lessons.markSet');
    this.wake();
  }
  private wake() {
    this.calm = 0;
    for (const m of this.foes) {
      this.set(m);
      m.next = this.z.t + 2 * HZ;
    }
  }
  private miss(said: Saying) {
    this.tell(said);
    this.again = this.z.t + 4 * HZ;
  }
  judge(events: Effect[]) {
    const { z, p, foes, ward } = this;
    if (this.again) {
      if (z.t >= this.again) this.arrange();
      return false;
    }
    if (this.calm) {
      if (z.t < this.calm && foes.every((m) => !z.hits.has(m) && distance(p, m) > 6)) return false;
      this.wake();
    }
    if (!ward) {
      this.miss(say('lessons.markTooLate'));
      return false;
    }
    const met =
      foes.some((m) => z.hits.has(m)) || events.some((e) => e.hurt || (e.type === 'parry' && near(e, p, 0.1)));
    if (met && near(p, ward, 6)) return true;
    if (met) this.miss(say('lessons.markTooFar'));
    return false;
  }
}
class Hold extends Post {
  title = say('lessons.holdTitle');
  private aimed?: { parted: boolean; inside: boolean };
  private held = 0;
  constructor(pupil: Pupil, start: number) {
    super(pupil, start, 'ward', 2, stake, offset(stake, Math.PI / 2, 2), lend(pupil, 'ward'));
    this.foes = [0, north].map((side) => this.foe('husk', offset(stake, side, 9), unbreakable));
    for (const m of this.foes) this.set(m);
    this.lay(post);
    this.hint = say('lessons.holdHint');
  }
  override marks() {
    return [{ ...stake, label: say('lessons.markPostHeld', { n: this.held }), done: this.held > 1 }];
  }
  judge(events: Effect[]) {
    const { z, p } = this;
    // The lesson is where to stand. The thirty seconds are taught by the first one.
    p.artState.ward!.until = z.t + 30 * HZ;
    if (events.some((e) => e.type === 'cast'))
      this.aimed = { parted: this.parted, inside: near(p, p.artState.ward!, 6) };
    if (!this.aimed || this.busy) return false;
    const { parted, inside } = this.aimed;
    this.aimed = undefined;
    if (inside && parted) {
      if (++this.held > 1) return true;
      this.hint = say('lessons.heldOnce');
    } else this.tell(say(inside ? 'lessons.onlyOneNear' : 'lessons.postTooFar'));
    return false;
  }
}

/** East to west through the last stand of bamboo, on the road between the camps. */
export const setOut = pt(camps[bruteCamp].x + 7, camps[bruteCamp].z - 0.5),
  yonder = pt(camps[bruteCamp].x - 16, setOut.z);
/** The shared lesson. Somebody carries a lantern past a brute and two husks, stops when they stand in his way and can
 * fall like anybody else. Which set the pupil wears decides how the road is opened, not whether it can be. */
export class Lantern extends Post {
  title = say('lessons.lanternTitle');
  readonly bearer: Fighter;
  override walk: Walk = { ticks: 0, hits: 0, home: false };
  constructor(pupil: Pupil, start: number, art: Art | 'none', hero = lend(pupil, art)) {
    super(pupil, start, art, art === 'ward' ? 1 : undefined, camps[bruteCamp], offset(setOut, -1.2, 2), hero);
    const { z, p } = this,
      c = camps[bruteCamp];
    p.auto = pupil.auto;
    this.bearer = z.join('lantern', freshHero(textOf(thing('bearer'))), setOut);
    Object.assign(this.bearer, { auto: false, face: toward(setOut, yonder) });
    // West of the post, so there is a moment to choose the ground before they come. Twice as hardy as in the open, or
    // they would be gone before the first answer to a blow has opened anything.
    this.foes = [
      this.foe('brute', pt(c.x - 9, c.z), 440),
      this.foe('husk', pt(c.x - 8.5, c.z - 3), 132),
      this.foe('husk', pt(c.x - 8.5, c.z + 3), 132),
    ];
    this.hint = say('lessons.lanternHint');
  }
  /** He carries the lantern himself. */
  override accompany() {
    this.bearer.name = textOf(thing('ferryman'));
  }
  override marks() {
    return [{ ...yonder, label: say('lessons.markBank'), done: this.walk.home }];
  }
  override view() {
    const v = super.view();
    v.scene!.bearer = this.bearer.id;
    return v;
  }
  override acts(): Act[] {
    const { p, z } = this;
    const can = equippedArt(p.hero)?.art === 'ward' && !this.ward && p.combat <= z.t && near(p, camps[bruteCamp], 6);
    return can ? [['ward', say('lessons.setWard')]] : [];
  }
  override act(id: string) {
    if (id !== 'ward') return super.act(id);
    requireRule(this.p.combat <= this.z.t, 'refusals.leaveFight');
    this.lay('camp' + bruteCamp);
  }
  /** He goes on as long as nobody stands before him or right beside him. */
  private carry() {
    const { z, bearer: b, foes } = this,
      way = toward(b, yonder);
    const blocked = foes.some(
      (m) => m.hp > 0 && (near(m, b, 2.4) || (near(m, b, 4.5) && Math.cos(toward(b, m) - way) > 0.5)),
    );
    b.input = blocked ? neutral() : { x: Math.sin(way) * 0.4, z: Math.cos(way) * 0.4, keys: 0 };
    b.lastInput = b.lastActive = z.t;
  }
  override advance() {
    const { p, walk } = this,
      { hp } = p;
    this.carry();
    const done = super.advance();
    if (p.hp < hp) walk.hits++;
    this.rise();
    return done;
  }
  judge() {
    const { z, p, bearer: b, walk } = this;
    walk.ticks = z.t - this.start;
    walk.home = near(b, yonder, 1);
    if (walk.home) return true;
    const lost = !b.hp ? 'lessons.lanternOut' : !p.hp ? 'lessons.fellFirst' : undefined;
    if (lost || z.t >= this.end - 1) {
      this.tell(say(lost ?? 'lessons.oilGone'));
      this.finish(false);
    }
    return false;
  }
}
const lessons: Record<Art, ((pupil: Pupil, start: number) => Scene)[]> = {
  body: [(p, t) => new Stand(p, t), (p, t) => new Steer(p, t), (p, t) => new Lead(p, t)],
  breath: [
    (p, t) => new Slip(p, t),
    (p, t) => new Chase(p, t),
    (p, t) => new Paths(p, t, false),
    (p, t) => new Paths(p, t, true),
    (p, t) => new Bond(p, t),
  ],
  ward: [(p, t) => new Early(p, t), (p, t) => new Lantern(p, t, 'ward'), (p, t) => new Hold(p, t)],
};
/** What can be opened, and for whom if that is not said by the art and the step alone. */
export type Entry = {
  art: Art | 'none';
  step?: number;
  why?: (h: Hero) => Saying | undefined;
  open(pupil: Pupil, start: number): Scene;
};
/** 'art:<art>:<step>' for a lesson and 'lantern:<art or none>' for the walk with one of the sets. */
export function sceneFor(choice: string): Entry | undefined {
  const walk = /^lantern:(body|breath|ward|none)$/.exec(choice),
    lesson = /^art:(body|breath|ward):([0-4])$/.exec(choice);
  if (walk) {
    const art = walk[1] as Art | 'none';
    return { art, open: (p, t) => new Lantern(p, t, art) };
  }
  if (!lesson) return;
  const art = lesson[1] as Art,
    step = Number(lesson[2]),
    open = lessons[art][step];
  requireRule(open, 'refusals.chooseLesson');
  return { art, step, open };
}
