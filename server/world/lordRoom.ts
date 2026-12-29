import { nextBlow, shown, strikes, touches, type LordKind, type LordView, type Plate, type Stroke, type Tip } from '../../src/world/lords';
import type { Fighter, Hit } from '../../src/world/hits';
import type { Heavy } from '../../src/world/moves';
import { HZ } from '../../src/world/protocol';
import { lordSaid } from '../../src/world/relics';
import type { RunView, Ticket } from '../../src/world/runs';
import { say, textOf } from '../../src/world/say';
import type { Point } from '../../src/world/shore';
import type { Mob } from '../../src/world/zone';
import { idle, living } from './effort';
import { Trial, type Stamina } from './trial';

const short = (n: number) => Math.round(n * 100) / 100;
/** One more tick is over each time the script says `yield`. */
export type Script = Generator<void, void, void>;
type How = Pick<Stroke, 'run' | 'firm'> & {
  /** Ticks until it strikes. Never fewer than the guardians give for a blow of the same sort. */
  wait?: number;
  /** Ticks for which one that runs is on its way. */
  runs?: number;
  /** What it does to whoever cannot stand up to it, as the slams and cleaves of the guardians do. */
  heavy?: Heavy;
  /** Whose blow it is, and so who feels the answer to a guard. Without it the lord himself. */
  by?: Mob;
};
type Dealt = { by: Mob; harm: number; heavy?: Heavy; meant: string[]; met: Set<string> };

export type Doorway = [ticket: Ticket, t: number, guests?: string[], areaPreview?: boolean];
/** A lord of the Tower in a dungeon of his own. What he does is one script that is read tick by tick, and every blow in it
 * is a stroke: shown on the floor first, and then felt exactly where it was shown. */
export abstract class LordRoom extends Trial {
  protected readonly lord: Mob;
  protected strokes: Stroke[] = [];
  protected roused = false;
  private readonly dealt = new Map<Stroke, Dealt>();
  private script?: Script;
  private motion: LordView['motion'] = 'spawn';
  private act = '';
  private since: number;
  private until: number;
  private serial = 0;
  private turns = 0;
  private dice: number;
  constructor(
    kind: LordKind,
    at: Point,
    stamina: Stamina,
    /** What to do about it now. */
    protected tip: Tip,
    ...[ticket, t, guests, areaPreview]: Doorway
  ) {
    super(ticket, t, guests, areaPreview);
    this.dice = ((ticket.seed * 7919 + 1) % 2147483646) + 1;
    this.since = this.until = t;
    this.lord = this.raise(kind, at);
    this.lord.max = this.lord.hp = this.stamina(stamina);
    this.enemies.push(this.lord);
  }
  protected raise(kind: LordKind, at: Point) {
    const m = this.zone.spawn(kind, at);
    m.led = true;
    m.name = this.boss;
    return m;
  }
  protected abstract life(): Script;
  protected play() {
    (this.script ??= this.life()).next();
    this.land();
  }

  /** From 0 up to 1, the same for everybody who fights on this ticket. */
  protected chance() {
    this.dice = (this.dice * 16807) % 2147483647;
    return this.dice / 2147483647;
  }
  protected between = (from: number, to: number) => from + (to - from) * this.chance();
  protected side = () => (this.chance() < 0.5 ? -1 : 1);
  /** They take turns, so that nobody is hunted alone. */
  protected victim(): Fighter | undefined {
    const { standing } = this;
    return standing[this.turns++ % Math.max(1, standing.length)];
  }

  protected show(motion: LordView['motion'], act: string, ticks: number, tip?: Tip) {
    this.motion = motion;
    this.act = act;
    this.since = this.zone.t;
    this.until = this.zone.t + ticks;
    if (tip) this.tip = tip;
  }
  protected *wait(ticks: number): Script {
    for (let i = 0; i < ticks; i++) yield;
  }
  protected throw(plate: Plate, harm: number, { wait = 0, runs = 0, run, firm, heavy, by = this.lord }: How = {}) {
    const { t } = this.zone,
      lands = t + Math.max(wait, firm ? shown.ground : shown.body),
      s: Stroke = { ...plate, id: ++this.serial, from: t, lands, ends: lands + runs };
    for (const k of ['x', 'z', 'face', 'reach', 'half', 'width'] as const) if (s[k] !== undefined) s[k] = short(s[k]);
    if (run) s.run = run;
    if (firm) s.firm = true;
    const { standing } = this;
    this.strokes.push(s);
    this.dealt.set(s, { by, harm, heavy, meant: standing.filter((p) => touches(s, p)).map((p) => p.id), met: new Set() });
    for (const p of standing) this.zone.urgent.add(p.id);
    return s;
  }
  /** Takes back what has been shown and has not struck yet. */
  protected wipe(s: Stroke) {
    this.strokes = this.strokes.filter((other) => other !== s);
    this.dealt.delete(s);
  }
  /** Every stroke whose time has come, and what each of them was worth to those it was meant for. */
  private land() {
    const { t } = this.zone;
    for (const s of this.strokes) {
      if (t < s.lands) continue;
      const { by, harm, heavy, meant, met } = this.dealt.get(s)!,
        found: Fighter[] = [];
      this.zone.strike(by, {
        damage: harm,
        firm: s.firm,
        heavy,
        reaches(p) {
          if (met.has(p.id) || !strikes(s, p, t)) return false;
          met.add(p.id);
          found.push(p);
          return true;
        },
      });
      for (const p of found) if (this.answered(p)) this.solved(p.id);
      if (t < s.ends) continue;
      this.dealt.delete(s);
      for (const id of meant) if (!met.has(id)) this.solved(id);
    }
    this.strokes = this.strokes.filter((s) => t < s.ends);
  }
  /** Whether this blow has just been turned aside, or dashed through. */
  private answered(p: Fighter) {
    const { t } = this.zone;
    return living(p) && ((p.anim === 'parry_1' && t - p.guard <= 22) || (p.immune > t && p.endDash >= t - HZ / 4));
  }
  protected solved(id: string) {
    const p = this.zone.people.get(id);
    if (!p || !living(p)) return;
    this.effort.record(id, true);
    this.defended.add(id);
  }
  coming(p: Fighter) {
    const blow = nextBlow(this.strokes, p, this.zone.t);
    return blow ? [blow] : [];
  }
  strike() {}
  damage(m: Mob, hits: Hit[]) {
    if (!m.hp || m.away) return 0;
    let damage = 0;
    for (const hit of hits) {
      if (!living(hit.from) || idle(hit.from, this.zone.t)) continue;
      damage += hit.power;
      this.effort.record(hit.from.id);
    }
    return Math.min(m.hp, damage);
  }
  /** What somebody reads about it. Most of the time all of them read the same. */
  protected tipOf(_?: string): Tip {
    return this.tip;
  }
  view(id?: string): RunView {
    const { ticket, lord } = this,
      hint = say(`lords.${this.tipOf(id)}`),
      name = lordSaid(this.fight);
    return {
      kind: ticket.kind,
      boss: this.boss,
      step: ticket.step,
      hint: textOf(hint),
      seconds: Math.ceil(Math.max(0, this.deadline - this.zone.t) / HZ),
      marks: [],
      // His shadows as well, so that no name gives him away.
      said: { hint: [hint], foes: Object.fromEntries([...this.zone.mobs.keys()].map((id) => [id, name])) },
      shield: !!lord.away,
      alive: this.standing.length,
      lord: {
        motion: this.motion,
        act: this.act,
        since: this.since,
        until: this.until,
        strokes: this.strokes,
        ...(lord.away && { away: true }),
        ...(this.roused && { roused: true }),
      },
    };
  }
}
