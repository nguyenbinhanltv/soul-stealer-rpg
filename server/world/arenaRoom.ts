import { randomUUID } from 'node:crypto';
import { hasArts, hasStill } from '../../src/world/bouts';
import type { Hero } from '../../src/world/build';
import { enabled } from '../../src/world/journey';
import { HZ } from '../../src/world/protocol';
import type { Title } from '../../src/world/ranks';
import {
  rounds,
  roundTimes,
  type Corner,
  type DuelView,
  type Level,
  type Match,
  type Outcome,
  type Pairing,
  type Round,
  type Side,
} from '../../src/world/versus';
import type { Wait } from './queue';
import type { Arms } from './referee';
import { armed, fielded, handOf, Mind, type Fielded } from './shadow';
import { Spar } from './spar';

/** One of the two. A player keeps the sets they came with, whatever changes out there. A shadow and a machine have
 * only the one. */
export type Contestant = { id: string; hero?: Hero; arms: Arms; auto: boolean; session: boolean; gear?: Fielded; title?: Title };
type Terms = { even?: boolean; ranked?: true; shade?: Level; machine?: true; waits?: [Wait, Wait]; areaPreview?: true };

/** A match has its room from the count to the result. What both brought and how the rounds went belong to the room, and a
 * `Spar` is one round of it. */
export class Room {
  readonly id = randomUUID();
  readonly ids: [string, string];
  readonly rounds: Round[] = [];
  readonly wins: [number, number] = [0, 0];
  /** Which set each wears in this round, or will in the next one. */
  readonly sets: [number, number];
  bout: Spar;
  pairing: Pairing;
  /** Somebody who has left between two rounds, or before the first one began. */
  quitter?: string;
  private worn: [number, number];
  private readonly might: [number, number];
  private mind?: Mind;
  /** The fallen of the last round lie there until this tick, and the next round begins at the other. */
  private rises = 0;
  private next = 0;
  constructor(
    private readonly sides: [Contestant, Contestant],
    tick: number,
    readonly terms: Terms = {},
  ) {
    this.ids = [sides[0].id, sides[1].id];
    this.sets = [this.own(0), this.own(1)];
    this.worn = [...this.sets];
    [this.bout, this.pairing] = this.enter(tick);
    this.might = [this.pairing.sides[0].might, this.pairing.sides[1].might];
  }
  private own(side: Side) {
    return this.sides[side].hero?.active ?? 0;
  }
  private enter(tick: number, begins?: number): [Spar, Pairing] {
    const { even, ranked, shade, machine, areaPreview } = this.terms,
      // A shadow has no hero of its own. It goes by whatever its opponent knows.
      arts = this.sides.every(({ hero }) => !hero || hasArts(hero)),
      still = arts && this.sides.every(({ hero }) => !hero || hasStill(hero)),
      brought = this.sides.map((s, i) => s.gear ?? fielded(s.id, s.hero!, s.arms, even, this.worn[i])),
      gear = (arts ? brought.map((g) => armed(g, still)) : brought) as [Fielded, Fielded];
    const falls = this.sides.every(({ hero }) => !hero || enabled(hero, 'falls'));
    const bout = new Spar(
      this.id,
      gear.map(({ corner: _, ...g }, i) => ({ ...g, falls, auto: this.sides[i].auto, session: this.sides[i].session })),
      tick,
      undefined,
      areaPreview,
      begins,
    );
    bout.strict = !!ranked;
    if (shade) {
      const [foe, own] = this.ids.map((id) => bout.z.people.get(id)!);
      this.mind = new Mind(own, foe, gear[1].numbers, handOf(shade, Math.random), Math.random);
      this.mind.loosen();
    }
    return [
      bout,
      {
        id: this.id,
        ...(even && { even }),
        ...(ranked && { ranked }),
        ...(shade && { shade: true as const }),
        ...(machine && { machine: shade }),
        sides: [this.shown(gear, 0), this.shown(gear, 1)],
      },
    ];
  }
  private shown(gear: [Fielded, Fielded], side: Side): Corner {
    const { title } = this.sides[side];
    return title ? { ...gear[side].corner, title } : gear[side].corner;
  }
  /** Nobody can win any more who has not won already. */
  private get decided() {
    return this.rounds.length >= rounds.most || this.wins.some((n) => n >= rounds.wins);
  }
  get over() {
    const { bout } = this;
    return (
      bout.aborted ||
      !!bout.result?.forfeited ||
      (!!bout.result && (!!this.quitter || (this.decided && bout.z.t >= this.rises)))
    );
  }
  /** Something is at stake: whoever leaves from now on has given up. */
  get begun() {
    return this.rounds.length > 0 || this.bout.z.t >= this.bout.begins;
  }
  /** One of the two gives up or will not come back. What is decided stays so. */
  retire(id: string) {
    if (this.bout.result && this.decided) return;
    this.quitter ??= id;
    this.bout.retire(id);
  }
  /** Takes another set for the next round. */
  dress(id: string, set: number) {
    this.sets[this.ids.indexOf(id)] = set;
  }
  /** Between two rounds, from the last blow of one until both stand there for the next with the sets they have chosen. */
  get resting() {
    return this.rounds.length > 0 && !this.decided && this.bout.z.t < this.next - 1;
  }
  /** One tick. True if the next round has been laid out, with new bodies for both. */
  step(tick: number) {
    const { bout } = this;
    if (this.over) return false;
    if (!bout.result) {
      // Only now, so neither can answer what the other one has chosen.
      if (tick === this.next - 1 && this.sets.some((set, i) => set !== this.worn[i])) return this.lay(tick, [...this.sets]);
      this.mind?.act(bout);
      bout.step();
      const { result } = bout as { result?: Match };
      if (result && !result.forfeited) this.tally(result, tick);
      return false;
    }
    bout.z.t = tick;
    return tick >= this.rises && !this.decided && this.lay(tick, this.worn);
  }
  private lay(tick: number, sets: [number, number]) {
    const { bout } = this;
    this.worn = sets;
    for (const s of this.sides) {
      const p = bout.z.people.get(s.id)!;
      Object.assign(s, { auto: p.auto, session: p.session });
    }
    [this.bout, this.pairing] = this.enter(tick, this.next);
    return true;
  }
  private tally({ winner, score, duration, blades }: Match, tick: number) {
    this.rounds.push({
      ...{ winner, duration },
      score: [score[0], score[1]],
      sets: [...this.worn],
      blades: [blades![0], blades![1]],
      might: [this.pairing.sides[0].might, this.pairing.sides[1].might],
    });
    if (winner !== null) this.wins[winner]++;
    this.rises = tick + roundTimes.falls * HZ;
    this.next = tick + roundTimes.rest * HZ;
  }
  view(id: string): DuelView {
    const { bout, rounds: done } = this,
      view = bout.view(id);
    return {
      ...view,
      // The clock of the pause runs on from the last blow, although the fallen get up in between.
      ...(this.resting && { count: Math.ceil((this.next - bout.z.t) / HZ) }),
      left: this.resting ? roundTimes.round : Math.min(view.left, roundTimes.round),
      round: done.length + (this.decided || this.over ? 0 : 1),
      wins: this.wins,
    };
  }
  /** Whether a blow has met somebody in any of the rounds. */
  get fought() {
    return this.rounds.length > 0 || this.bout.fought;
  }
  private get ending(): Pick<Match, 'score' | 'winner' | 'forfeited' | 'idle'> {
    const { wins } = this,
      forfeited = this.bout.result?.forfeited ?? (this.decided ? undefined : this.quitter);
    const winner = forfeited ? ((1 - this.ids.indexOf(forfeited)) as Side) : wins[0] === wins[1] ? null : wins[0] > wins[1] ? 0 : 1;
    return { score: [...wins], winner, ...(forfeited && { forfeited }), ...(this.bout.result?.idle && { idle: true }) };
  }
  /** What is written down, once the last round is over. */
  result(): Match | undefined {
    const { rounds: done, bout } = this,
      last = bout.result;
    if (bout.aborted || !last) return;
    const { even, ranked, waits } = this.terms;
    return {
      ...last,
      ...this.ending,
      arena: true,
      rounds: done,
      ...(even && { even }),
      ...(ranked && { ranked }),
      ...(waits && { paired: true as const }),
      might: this.might,
      duration: done.reduce((sum, r) => sum + r.duration, last.forfeited ? last.duration : 0),
    };
  }
  /** What both are shown of it afterwards. */
  outcome(): Outcome | undefined {
    if (this.bout.aborted || !this.bout.result) return;
    const [a, b] = this.sides;
    return { ...this.pairing, ...this.ending, rounds: this.rounds, blades: [a.arms.blade, b.arms.blade] };
  }
}
