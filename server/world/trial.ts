import type { Area } from '../../src/world/build';
import type { Hit } from '../../src/world/hits';
import { answered, weight } from '../../src/world/progression';
import { HZ } from '../../src/world/protocol';
import {
  again,
  court,
  expeditions,
  fightAt,
  fights,
  ticketHours,
  type Fight,
  type RunView,
  type Ticket,
} from '../../src/world/runs';
import { say } from '../../src/world/say';
import { distance, offset, toward, type Point } from '../../src/world/shore';
import { Zone, type Challenge, type Mob } from '../../src/world/zone';
import { Effort, living } from './effort';
import type { Ending, Room } from './rooms';

export function chamber(t: number, id: string, areaPreview = false, area: Area = 'shore') {
  const z = new Zone(area, id, areaPreview);
  z.t = t;
  z.mobs.clear();
  return z;
}
/** How much a guardian can take. Set with scripts/verify/world-dungeons.mjs, so that repeating a dungeon never outpaces a
 * hunt. */
export type Stamina = {
  /** Health against one fighter. */
  vigour: number;
  /** What each companion adds to that. */
  company: number;
  /** Times that in the hard difficulty, in which each also has a rule of its own, `perils` in src/world/runs.ts. */
  hardy: number;
};

/** What every fight of a dungeon has in common, whoever is fought: a room of its own with its own actors and ledger, a
 * guardian as strong as the party that came in, and one way to end and to be paid. */
export abstract class Trial implements Challenge, Room {
  readonly zone: Zone;
  readonly enemies: Mob[] = [];
  readonly start: number;
  readonly deadline: number;
  readonly fight: Fight;
  readonly boss: string;
  ending?: string;
  protected readonly effort: Effort;
  protected readonly defended = new Set<string>();
  private readonly hits = new Map<string, number>();
  private met = false;
  private paid: string[] = [];
  constructor(
    readonly ticket: Ticket,
    t: number,
    readonly guests: string[] = [],
    areaPreview = false,
  ) {
    const z = (this.zone = chamber(t, ticket.id, areaPreview));
    z.challenge = this;
    const spec = expeditions[ticket.kind];
    this.start = t;
    this.effort = new Effort(z, t);
    this.deadline = t + Math.floor((spec.minutes * 60 * HZ) / spec.fights.length);
    this.fight = fightAt(ticket.kind, ticket.step);
    this.boss = fights[this.fight];
  }
  abstract strike(m: Mob): void;
  chief(m: Mob) {
    return this.enemies.includes(m);
  }
  abstract damage(m: Mob, hits: Hit[]): number;
  abstract view(id?: string): RunView;
  protected stamina({ vigour, company, hardy }: Stamina) {
    const { members, hard } = this.ticket;
    return Math.round(vigour * (1 + company * (members.length - 1)) * (hard ? hardy : 1));
  }
  /** Everybody has come in before the first tick. From then on the guardian is as strong as the realms he meets. */
  private meet() {
    this.met = true;
    const party = [...this.zone.people.values()],
      power = party.reduce((sum, p) => sum + weight(p.hero).power, 0) / party.length;
    if (power) for (const m of this.enemies) m.max = m.hp = Math.round(m.max * (1 + (power * answered) / 100));
  }
  step(z: Zone) {
    if (!this.met && z.people.size) this.meet();
    this.before(z);
    for (const p of z.people.values()) if (distance(p, court) > 12) Object.assign(p, offset(court, toward(court, p), 12));
    if (!this.won) this.play(z);
  }
  /** What has to be settled between the guardians before anybody is held inside the court. */
  protected before(_: Zone) {}
  protected abstract play(z: Zone): void;
  hurt(id: string) {
    this.hits.set(id, (this.hits.get(id) ?? 0) + 1);
  }
  get credit() {
    return this.effort.credit;
  }
  proof() {
    return Object.fromEntries(
      this.earned().map((id) => [
        id,
        {
          hits: this.hits.get(id) ?? 0,
          ticks: this.zone.t - this.start,
          solved: !!this.credit.get(id)?.solved,
          defended: this.defended.has(id),
        },
      ]),
    );
  }
  protected get standing() {
    return [...this.zone.people.values()].filter(living);
  }
  /** Also true for whoever is left when the companions have fallen or gone, so no fight waits for a second one. */
  protected get alone() {
    return this.standing.length < 2;
  }
  get won() {
    return this.enemies.every((m) => m.hp <= 0);
  }
  get kind() {
    return this.ticket.kind;
  }
  get members() {
    return this.ticket.members;
  }
  door(i: number): Point {
    return offset(court, (i - (this.members.length - 1) / 2) * 0.32, 6);
  }
  settle(late: boolean) {
    if (!this.won || late) return;
    this.paid = this.earned();
    if (!this.paid.length) return;
    return {
      passage: {
        ticket: { ...this.ticket, expires: Date.now() + ticketHours * 3600000 },
        won: true,
        earned: this.paid,
        guests: this.guests,
        ending: this.ending,
        proof: this.proof(),
      },
    };
  }
  farewell(id: string, how: Ending) {
    if (how === 'left' || this.paid.includes(id)) return [];
    const why = ({ late: 'tidings.runLate', fallen: 'tidings.runFallen', won: 'receipts.notEnough' } as const)[how];
    return [say(why), again(this.ticket, this.guests.includes(id))];
  }
  earned() {
    return this.effort.earned(this.ticket.members);
  }
}
