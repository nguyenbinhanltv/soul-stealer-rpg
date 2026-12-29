import { AEGIS } from '../../src/game/config';
import type { Hit, Fighter } from '../../src/world/hits';
import {
  isTurn,
  lampReach,
  lordStage,
  manners,
  minutes,
  packsOf,
  placeOf,
  planOf,
  stages,
  stops,
  type Foe,
  type HuntPart,
  type HuntView,
  type Plan,
} from '../../src/world/hunts';
import { answered, weight } from '../../src/world/progression';
import { HZ } from '../../src/world/protocol';
import { covers, notice, type Ground, type Rune } from '../../src/world/runs';
import { constrain, distance, offset, origin, toward, type Point } from '../../src/world/shore';
import type { Challenge, Mob, Settlement, Zone } from '../../src/world/zone';
import { Effort, idle, living } from './effort';
import { chamber } from './encounter';
import { fire, scorch } from './floor';
import type { Ending, Room } from './rooms';
import { alternate } from './twins';
import { joined, say, textOf } from '../../src/world/say';

/** Health of each enemy alone against one fighter, and of each lord. Set with scripts/verify/world-hunts.mjs. */
const vigour: Record<Foe, number> = { husk: 66, wisp: 50, brute: 220, warden: 240 };
const might = { stone: 4400, bell: 4200, twins: 2400, lantern: 4000 };
const hardy = [
  { pack: 1.3, lord: 1 },
  { pack: 1.4, lord: 1.1 },
  { pack: 1.5, lord: 1.2 },
];
/** What each companion adds: to the number of enemies, to the health of a whole pack and to that of a lord. */
const company = { count: 0.15, pack: 0.75, lord: 0.9 };
/** Metres before the first place at which a party comes in, and from the middle of a place at which its fight begins. */
const approach = 26,
  near = 14;
const rise = 1.2 * HZ;
/** The lamp fills while somebody stands beside it, a seal while somebody stands on it. Meanwhile new enemies come. */
const lamp = { reach: lampReach, needs: 15 * HZ },
  seals = { reach: 1.9, apart: 6, needs: 3 * HZ },
  tide = { every: 5 * HZ, most: 4 };
/** Shares of their health that everybody on their feet gets back after a stage, and that the fallen stand up with. */
const relief = 0.4,
  revival = 0.5;
const mostEmbers = 8;
const short = (n: number) => Math.round(n * 100) / 100;

/** One hunt of a party. It pays each stage as soon as it is cleared, so there is nothing left to settle when it ends,
 * however it ends. */
export class HuntRoom implements Challenge, Room {
  readonly kind = 'hunt';
  readonly zone: Zone;
  readonly deadline: number;
  readonly members: readonly string[];
  private readonly plan: Plan;
  private readonly stops: Point[];
  private readonly manner: (typeof manners)[number];
  private stage = 0;
  private phase: HuntView['phase'] = 'walk';
  private effort: Effort;
  /** The packs of this place that are still to come. */
  private waves: Foe[][] = [];
  private lord: Mob[] = [];
  private called = 0;
  private marks: Rune[] = [];
  private held = 0;
  private tideAt = 0;
  private ground: Ground[] = [];
  /** Who covers an enemy, and who has struck it. */
  private readonly leads = new Map<string, string>();
  private readonly struck = new Map<string, Set<string>>();
  private readonly shieldAt = new Map<string, number>();
  private readonly spent = new Set<Mob>();
  private answer = 0;
  private due?: Partial<Settlement>;
  private readonly paid = new Map<string, number>();
  constructor(
    readonly trail: Omit<HuntPart, 'stage' | 'earned'>,
    t: number,
    areaPreview = false,
  ) {
    this.members = trail.members;
    this.plan = planOf(trail.number, trail.grade);
    this.stops = stops(this.plan);
    this.manner = manners[trail.grade];
    const z = (this.zone = chamber(t, trail.id, areaPreview, this.plan.area));
    z.challenge = this;
    this.deadline = t + minutes * 60 * HZ;
    this.effort = new Effort(z, t);
  }
  get won() {
    return this.phase === 'won';
  }
  private get goal() {
    return this.stops[this.stage];
  }
  private get foes() {
    return [...this.zone.mobs.values()].filter((m) => m.hp > 0);
  }
  private get awake() {
    return [...this.zone.people.values()].filter(living);
  }
  door(i: number) {
    const [first, second] = this.stops,
      face = toward(second, first),
      p = offset(offset(first, face, approach), face + Math.PI / 2, (i - (this.members.length - 1) / 2) * 1.4);
    this.keep(p);
    return p;
  }
  /** The ground of the map, without the dock and its safety. */
  private keep(p: Point) {
    if (this.zone.area === 'shore' && distance(p, origin) < 25) Object.assign(p, offset(origin, toward(origin, p), 25));
    constrain(p, this.zone.area, true);
  }
  /** Everybody has come in before the first tick. From then on the enemies are as strong as the realms they meet. */
  private meet() {
    const party = [...this.zone.people.values()],
      power = party.reduce((sum, p) => sum + weight(p.hero).power, 0) / party.length;
    this.answer = 1 + (power * answered) / 100;
    this.open();
  }
  /** The next stage. Its enemies stand there already, except where they lie in wait. */
  private open() {
    const { t } = this.zone,
      { goal, stage } = this;
    this.phase = 'walk';
    this.effort = new Effort(this.zone, t);
    this.marks = [];
    this.waves = [];
    if (stage === lordStage) return this.enthrone();
    if (isTurn(stage)) return;
    this.waves = packsOf(this.plan.mixes[placeOf(stage)], this.trail.grade);
    this.pack(this.waves.shift()!, goal, 3.5);
  }
  private begin() {
    const { t } = this.zone,
      { goal, plan } = this;
    this.phase = 'fight';
    this.effort = new Effort(this.zone, t);
    this.held = 0;
    this.tideAt = t + HZ;
    if (!isTurn(this.stage)) return;
    const towards = toward(this.stops[this.stage - 1], goal);
    if (plan.turn === 'ambush') {
      const [first, second] = packsOf(plan.mixes[2], this.trail.grade),
        closest = this.awake.reduce((a, b) => (distance(b, goal) < distance(a, goal) ? b : a));
      this.pack(first, closest, 5.5, true);
      this.waves = [second];
    } else if (plan.turn === 'lamp') this.marks = [{ ...this.at(goal), label: '', done: false }];
    else
      this.marks = [0, 1, 2].map((i) => {
        const at = offset(goal, towards + (this.trail.number % 2 ? -1 : 1) * i * 2.1, seals.apart);
        this.keep(at);
        return { ...this.at(at), label: String(i + 1), done: false };
      });
  }
  private at({ x, z }: Point) {
    return { x: short(x), z: short(z) };
  }
  private enthrone() {
    const { lord } = this.plan,
      { goal } = this,
      n = this.members.length,
      max = Math.round(might[lord] * hardy[this.trail.grade].lord * (1 + company.lord * (n - 1)) * this.answer);
    const kinds: Foe[] =
      lord === 'twins' ? ['warden', 'brute'] : [lord === 'stone' ? 'brute' : lord === 'bell' ? 'warden' : 'wisp'];
    this.lord = kinds.map((kind, i) => {
      const m = this.zone.spawn(kind, kinds.length > 1 ? offset(goal, i * Math.PI, 3) : goal, true);
      m.max = m.hp = max;
      m.name = textOf(say(`hunts.${lord}`));
      m.next = this.zone.t + HZ;
      if (lord === 'bell') m.pattern = { entrants: n, phase: 1, sweeps: 0, move: 'fan', rest: 0 };
      return m;
    });
    this.called = 0;
  }
  /** How many come of a pack, which has more in it for a party. */
  private sizeOf(kinds: Foe[]) {
    return Math.round(kinds.length * (1 + company.count * (this.members.length - 1)));
  }
  /** A pack around a point. In company it has more in it and each of them lasts a little longer. */
  private pack(kinds: Foe[], centre: Point, radius: number, rising = false, leader?: Mob) {
    const { t } = this.zone,
      n = this.members.length,
      // The heavy ones strike everybody around them, so company brings only more of the others.
      light = kinds.filter((k) => k === 'husk' || k === 'wisp'),
      count = this.sizeOf(kinds),
      all = [...kinds];
    while (all.length < count) all.push(light[(all.length - kinds.length) % light.length]);
    const health = (hardy[this.trail.grade].pack * this.answer * (1 + company.pack * (n - 1)) * kinds.length) / count,
      turn = this.trail.number % 6;
    const born = all.map((kind, i) => {
      const at = offset(centre, turn + (i * 2 * Math.PI) / all.length, radius);
      this.keep(at);
      const m = this.zone.spawn(kind, at, true);
      m.max = m.hp = Math.round(vigour[kind] * health);
      m.face = toward(m, centre);
      m.next = t + (rising ? rise : HZ) + i * 8;
      if (rising) {
        m.anim = 'spawn';
        m.until = t + rise;
      }
      return m;
    });
    if (!this.manner.leader) return;
    const head = leader ?? born.find((m) => m.kind === 'warden') ?? born[kinds.length - 1];
    for (const m of born) if (m !== head) this.leads.set(m.id, head.id);
  }
  private covered(m: Mob) {
    const head = this.zone.mobs.get(this.leads.get(m.id) ?? '');
    return !!head && head.hp > 0 && head.anim !== 'spawn' && distance(m, head) <= AEGIS.reach;
  }
  step(z: Zone) {
    if (!this.answer) this.meet();
    // The pass stays open here in every hour, and a blow against its ice does not start the clock again.
    if (z.area === 'lake') z.iceUntil = Infinity;
    for (const p of z.people.values()) this.keep(p);
    this.bury();
    // The usual rest was set right after the blow. The long one after the ring of a warden stays, and so does an opening.
    for (const m of this.spent) if ((m.pattern?.rest ?? 0) <= z.t) m.next = z.t + Math.max(this.manner.rest, z.stances.open(m, z.t));
    this.spent.clear();
    this.smoulder();
    if (this.phase === 'walk') {
      if (this.awake.some((p) => distance(p, this.goal) <= near) || this.foes.some((m) => m.target)) this.begin();
    } else if (this.phase === 'fight') {
      if (this.stage === lordStage) this.reign();
      else if (this.marks.length) this.hold();
      else this.follow();
    }
    for (const m of z.mobs.values())
      m.style = this.lord.includes(m) ? 'lord' : [...this.leads.values()].includes(m.id) ? 'leader' : this.covered(m) ? 'covered' : '';
  }
  /** Takes the fallen enemies off the ground, with what they leave behind. */
  private bury() {
    const { zone: z } = this;
    for (const m of [...z.mobs.values()]) {
      if (m.hp > 0) continue;
      z.mobs.delete(m.id);
      for (const id of this.struck.get(m.id) ?? []) {
        const p = z.people.get(id);
        if (p && living(p)) z.reap(m, p);
      }
      this.struck.delete(m.id);
      for (const [id, head] of this.leads) {
        if (head !== m.id) continue;
        const other = z.mobs.get(id);
        if (other?.hp && !other.warn && other.anim !== 'spawn' && distance(m, other) <= AEGIS.reach) {
          other.anim = 'stagger';
          other.until = z.t + Math.round(AEGIS.reel * HZ);
        }
        this.leads.delete(id);
      }
      if (!this.manner.embers || this.phase !== 'fight' || this.lord.includes(m) || this.ground.length >= mostEmbers) continue;
      const lands = z.t + notice({ blow: true });
      this.ground.push({
        ...{ kind: 'fire', ...this.at(m), face: 0, reach: fire.reach },
        ...{ lands, ends: lands + fire.lies, blow: true },
      });
    }
  }
  private smoulder() {
    const { t } = this.zone;
    this.ground = this.ground.filter((g) => g.ends > t);
    for (const g of this.ground)
      if (t >= g.lands && (t - g.lands) % fire.every === 0)
        for (const p of this.awake) if (covers(g, p)) scorch(this.zone, p);
  }
  private follow() {
    if (this.waves.length && this.foes.length <= this.manner.early) this.pack(this.waves.shift()!, this.goal, 6.5, true);
  }
  /** At the lamp and on the seals the enemies never end. Only what is asked for there does. */
  private hold() {
    const { t } = this.zone,
      n = this.members.length,
      here = this.marks.findIndex((r) => !r.done),
      mark = this.marks[here],
      { reach, needs } = this.plan.turn === 'lamp' ? lamp : seals;
    const beside = mark ? this.awake.filter((p) => distance(p, mark) <= reach) : [];
    if (beside.length && ++this.held % HZ === 0) for (const p of beside) this.effort.record(p.id, true);
    if (mark && this.held >= needs) {
      mark.done = true;
      this.held = 0;
    }
    const most = Math.round((tide.most + this.trail.grade) * (1 + company.count * (n - 1)));
    if (t < this.tideAt || this.foes.length >= most) return;
    this.tideAt = t + tide.every;
    const kinds = packsOf(this.plan.mixes[1], this.trail.grade)[0];
    this.pack([kinds[0], kinds[kinds.length - 1]], offset(this.goal, t / HZ, 5), 2.5, true);
  }
  private reign() {
    const { lord } = this.plan,
      alive = this.lord.filter((m) => m.hp > 0);
    if (this.lord.length > 1) alternate(this.lord, this.zone.t, this.members.length === 1);
    if (!alive.length) return;
    const whole = this.lord.reduce((sum, m) => sum + m.max, 0),
      left = this.lord.reduce((sum, m) => sum + Math.max(0, m.hp), 0) / whole;
    if (left > (this.manner.calls[this.called] ?? -1)) return;
    this.called++;
    const kinds = packsOf(this.plan.mixes[2], this.trail.grade)[0];
    this.pack(lord === 'lantern' ? ['wisp', 'wisp', 'husk'] : kinds.slice(-3), alive[0], 4.5, true, alive[0]);
  }
  chief(m: Mob) {
    return this.lord.includes(m);
  }
  strike(m: Mob) {
    this.effort.met(m);
    this.spent.add(m);
  }
  damage(m: Mob, hits: Hit[]) {
    if (!m.hp) return 0;
    const { t } = this.zone,
      cover = this.covered(m);
    let damage = 0;
    for (const { from: p, power } of hits) {
      if (!living(p) || idle(p, t)) continue;
      damage += cover ? Math.max(1, Math.round(power * AEGIS.through)) : power;
      this.effort.record(p.id);
      const by = this.struck.get(m.id) ?? new Set();
      this.struck.set(m.id, by.add(p.id));
      if (cover) this.show(m, p);
    }
    return Math.min(m.hp, damage);
  }
  /** One answer for two systems or blades arriving close together. */
  private show(m: Mob, p: Fighter) {
    const { t } = this.zone,
      key = m.id + '/' + p.id;
    if (t - (this.shieldAt.get(key) ?? -Infinity) < 10) return;
    this.shieldAt.set(key, t);
    this.zone.emit('shield', m, undefined, undefined, undefined, p.id);
  }
  private get done() {
    if (this.phase !== 'fight') return false;
    if (this.stage === lordStage) return this.lord.every((m) => m.hp <= 0);
    if (this.marks.length) return this.marks.every((r) => r.done);
    return !this.waves.length && !this.foes.length;
  }
  settle(late: boolean) {
    if (!late && this.done) this.clear();
    const { due } = this;
    this.due = undefined;
    return due;
  }
  private clear() {
    const { zone: z, stage } = this,
      earned = this.effort.earned(this.members, 1);
    if (earned.length) this.due = { trail: { ...this.trail, members: [...this.members], stage, earned } };
    for (const id of earned) this.paid.set(id, (this.paid.get(id) ?? 0) + 1);
    // What is left goes with its lord, or with the light it was drawn to.
    for (const m of this.foes) {
      m.hp = m.warn = 0;
      this.struck.delete(m.id);
      z.emit('death', m, z.areaPreview ? Number(m.id.slice(1)) : undefined);
    }
    this.ground = [];
    this.rally();
    if (stage === lordStage) this.phase = 'won';
    else {
      this.stage++;
      this.open();
    }
  }
  /** Whoever fell stands up again where it happened, as long as a companion has cleared the stage. */
  private rally() {
    const { t } = this.zone;
    for (const p of this.zone.people.values()) {
      if (p.dead) {
        p.dead = 0;
        p.anim = 'idle';
        p.until = p.free = t;
        p.immune = t + 2 * HZ;
        p.hp = 0;
      }
      const back = Math.min(p.max - p.hp, Math.ceil(p.max * (p.hp ? relief : revival)));
      if (!back) continue;
      p.hp += back;
      this.zone.emit('heal', p, back);
    }
  }
  farewell(id: string, how: Ending) {
    const paid = this.paid.get(id) ?? 0;
    if (how === 'won' && paid === stages) return [];
    const why = { late: 'tidings.runLate', fallen: 'tidings.runFallen', left: 'tidings.runLeft', won: 'tidings.runWon' } as const;
    return joined(say(why[how]), paid > 0 && say('tidings.huntPaid', { n: paid, all: stages }));
  }
  /** Seconds at the lamp, seals that are still dark, or the enemies between here and the next stage. */
  private get left() {
    if (!this.marks.length) return this.foes.length + this.waves.reduce((sum, w) => sum + this.sizeOf(w), 0);
    if (this.plan.turn === 'lamp') return Math.ceil((lamp.needs - this.held) / HZ);
    return this.marks.filter((r) => !r.done).length;
  }
  view(): HuntView {
    return {
      kind: 'hunt',
      grade: this.trail.grade,
      number: this.trail.number,
      step: this.stage,
      phase: this.phase,
      goal: this.at(this.goal),
      left: this.left,
      seconds: Math.ceil(Math.max(0, this.deadline - this.zone.t) / HZ),
      marks: this.marks,
      ground: this.ground.length ? this.ground : undefined,
      alive: this.awake.length,
    };
  }
}
