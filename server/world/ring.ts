import { heavy, terms, type Numbers } from '../../src/world/bouts';
import type { Family } from '../../src/world/build';
import { array } from '../../src/world/callings';
import type { Ground } from '../../src/world/crafts/craft';
import type { Fighter, Hit } from '../../src/world/hits';
import { moveOf, notice, second } from '../../src/world/moves';
import type { Pose } from '../../src/world/protocol';
import { distance, within, type Point } from '../../src/world/shore';
import { ringCenter, ringRadius } from '../../src/world/versus';
import { Zone, type Mob } from '../../src/world/zone';

/** A blow of a skill that has reached somebody, from where it came, and whether it throws him down. */
export type Struck = Hit & { to: Fighter; at: Point; fells?: true };
/** What the ring has to know of the match on it. */
type Match = { foes(p: Fighter): Fighter[]; own(p: Fighter): Numbers };
/** A fighter is no foe of the field, but he has all that a skill asks of one. */
const asFoe = (p: Fighter) => p as Pose as Mob;

/** The ring of a match in which both have all their skills. The rules in src/world/crafts do here what they do in the open, only
 * that they find the other fighter where they look for a foe, with the numbers of the arena. Nobody loses anything here: the
 * match takes all that has struck on a tick at once and asks who has guarded, and who was not there. */
export class Ring extends Zone {
  override readonly notice = notice;
  private blows: Struck[] = [];
  private from: Point = ringCenter;
  /** Until when somebody whose blow was turned is open to Nhất Thiểm. */
  readonly openUntil = new Map<string, number>();
  constructor(
    epoch: string,
    areaPreview: boolean,
    private readonly match: Match,
  ) {
    super('lake', epoch, areaPreview);
  }
  take() {
    const { blows } = this;
    this.blows = [];
    return blows;
  }
  override targets(p: Fighter, reach: number, from: Point = p) {
    this.from = from;
    return this.match
      .foes(p)
      .filter((b) => within(from, b, reach))
      .sort((a, b) => distance(a, from) - distance(b, from))
      .map(asFoe);
  }
  override hit(m: Mob, p: Fighter, power: number, family?: Family) {
    const { x, z } = this.from,
      hit: Struck = { from: p, to: m as Pose as Fighter, at: { x, z }, power, family };
    this.blows.push(hit);
    return hit;
  }
  /** The blow of a hand, or the second button, has reached somebody. */
  meet(p: Fighter, b: Fighter, power: number, family?: Family) {
    this.from = p;
    this.hit(asFoe(b), p, power, family);
  }
  /** The first beat of a circle takes what the second button takes. Whatever comes of it later, and whatever the blades do in the
   * wheel, belongs to the skills. */
  override land(m: Mob, p: Fighter, b: Parameters<Zone['land']>[2], breaks = true) {
    return super.land(m, p, breaks ? b : { ...b, power: b.power * this.match.own(p).art! }, breaks);
  }
  override topple(m: Mob) {
    const last = this.blows.findLast(({ to }) => asFoe(to) === m);
    if (last) last.fells = true;
  }
  override cuts(p: Fighter, n: number) {
    const { power, art } = this.match.own(p);
    return n * power * art!;
  }
  override charge(p: Fighter, family: Family, i: number) {
    return { ...super.charge(p, family, i), power: heavy(this.match.own(p), family) };
  }
  override gathers(p: Fighter) {
    return this.match.own(p).gathers!;
  }
  override marked(p: Fighter, id = '') {
    const b = this.match.foes(p).find((b) => b.id === id);
    return b && asFoe(b);
  }
  override openFor({ id }: Pick<Mob, 'id'>) {
    return Math.max(0, (this.openUntil.get(id) ?? 0) - this.t);
  }
  override opened(p: Fighter) {
    return this.match.foes(p).flatMap((b): [string, number][] => (this.openFor(asFoe(b)) ? [[b.id, this.openFor(asFoe(b))]] : []));
  }
  protected override cooldown(p: Fighter, skill: string) {
    return moveOf({ calling: p.calling, anim: skill }) === second[p.calling] ? terms.rest : super.cooldown(p, skill);
  }
  protected override whole(n: number) {
    return n;
  }
  override ground = (): Ground => [this.area, this.winter, true, { ...ringCenter, radius: ringRadius }];
  /** Whatever he was about to do comes to nothing. */
  stop(p: Fighter) {
    this.breakOff(p);
  }
  /** Of the two numbers that the sign of a circle may have, the one that the circle does not have which lies there still. It may beat
   * in the very tick in which the next one does. */
  free(p: Fighter): 0 | 1 {
    return this.drawn(p.id)[0]?.turn === 0 ? 1 : 0;
  }
  /** Bày Trận, once she has settled where. Its first beat is the blow that was seen coming, and then it goes on. */
  lay(p: Fighter, at: Point, family: Family, began: number, lands: number, turn: 0 | 1) {
    this.lift(...this.drawn(p.id));
    const [id] = this.numbered(1),
      { radius, beats, opening } = array;
    this.rings.push({
      ...{ x: at.x, z: at.z, id, turn, radius, began, beats, beat: 0 },
      owner: p.id,
      systems: [{ family, power: this.charge(p, family, 0).power / opening }],
      next: lands,
    });
    this.of(p, 'inscribe', began, this.emit('cast', p, 1, at, family), { id, radius });
  }
  beat() {
    this.burn();
  }
}
