import { HZ } from '../../src/world/protocol';
import { swell } from '../../src/world/lords';
import { court } from '../../src/world/runs';
import { distance, offset, toward, type Point } from '../../src/world/shore';
import { LordRoom, type Doorway, type Script } from './lordRoom';

const stamina = { vigour: 6000, company: 0.9, hardy: 1.5 };
/** It swims on a ring around the middle of the court, in metres and metres a second, and turns no quicker than this. */
const swim = { ring: 6.8, pace: 6.2, turn: 3.4 };
const bite = { near: 5, turns: 24, waits: 44, reach: 6.2, width: 2.3, harm: 16, lunge: 12, rests: 40 };
/** The strip along its body once it has swum so far round, half of it in radians. */
const roll = { pace: 8.5, half: 1.2, width: 2.4, harm: 16, rests: 50, most: 300 };
const dive = { under: 100, pace: 8, turn: 4, reach: 3.1, tail: 2.4, apart: 5.6, later: 35, harm: 20, up: 40, leap: 4.2, rests: 200 };
const flood = { at: 10.4, travels: 62, speed: 9.5, opening: 1.75, strays: [2.6, 4.6], widest: 7.5, harm: 16, apart: 80, rests: 40 };
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Giao Long. What teaches him is the water: under it nothing reaches him, and where it is torn up he comes out. */
export class DragonRoom extends LordRoom {
  /** Round to the left of whoever stands in the middle, or to the right. */
  private way = 1;
  constructor(...door: Doorway) {
    super('dragon', offset(court, Math.PI, swim.ring), stamina, 'dragonWater', ...door);
    this.lord.face = Math.PI / 2;
    this.way = this.side();
  }
  protected *life(): Script {
    this.show('spawn', '', 90);
    this.lord.away = true;
    yield* this.wait(70);
    this.lord.away = false;
    yield* this.wait(20);
    for (let round = 0; ; round++) {
      yield* this.swims(60);
      yield* this.bites();
      if (this.roused) yield* this.bites();
      yield* this.rolls();
      yield* this.dives();
      if (!this.roused && this.lord.hp <= this.lord.max / 2) {
        this.roused = true;
        this.show('roar', '', 90, 'dragonRoars');
        yield* this.wait(90);
      }
      if (this.roused || round % 2 === 0) yield* this.floods();
    }
  }
  private steer(to: Point, pace: number, turn = swim.turn) {
    const { lord } = this,
      most = turn / HZ,
      off = angle(toward(lord, to) - lord.face);
    lord.face = angle(lord.face + Math.max(-most, Math.min(most, off)));
    Object.assign(lord, offset(lord, lord.face, pace / HZ));
  }
  /** Along its ring. Whoever steers for a place ahead of him on a ring swims inside of it, so that place lies farther out. */
  private glide(pace: number, ahead = 0.5) {
    this.steer(offset(court, toward(court, this.lord) + this.way * ahead, swim.ring / Math.cos(ahead)), pace);
  }
  /** Goes round the way it already looks. */
  private turnsOut() {
    const { lord } = this,
      off = angle(lord.face - toward(court, lord));
    if (distance(court, lord) > 2 && Math.abs(Math.sin(off)) > 0.25) this.way = Math.sign(Math.sin(off));
  }
  private *swims(ticks: number): Script {
    this.turnsOut();
    this.show('move', '', ticks, 'dragonSwims');
    for (let i = 0; i < ticks; i++) {
      this.glide(swim.pace);
      yield;
    }
  }
  private *bites(): Script {
    const p = this.victim(),
      { lord } = this;
    if (!p) return yield* this.wait(30);
    this.show('move', '', 90, 'dragonBites');
    for (let i = 0; i < 90 && distance(lord, p) > bite.near; i++) {
      this.steer(p, swim.pace);
      yield;
    }
    this.show('windup', 'bite', bite.turns + bite.waits);
    for (let i = 0; i < bite.turns; i++) {
      this.steer(p, 0, 7);
      yield;
    }
    this.throw({ shape: 'lane', x: lord.x, z: lord.z, face: lord.face, reach: bite.reach, width: bite.width }, bite.harm, {
      wait: bite.waits,
    });
    yield* this.wait(bite.waits);
    this.show('attack', 'bite', 22, 'dragonOpen');
    // Its neck stays behind the end of the strip, and its head inside the court.
    for (let i = 0; i < bite.lunge; i++) {
      const next = offset(lord, lord.face, (bite.reach - 1.6) / bite.lunge);
      if (distance(next, court) < 11) Object.assign(lord, next);
      yield;
    }
    yield* this.wait(22 - bite.lunge);
    this.show('recover', 'bite', bite.rests);
    yield* this.wait(bite.rests);
  }
  /** Round on its ring until the whole body lies on it, and then over on its side. */
  private *rolls(): Script {
    const { lord } = this;
    this.turnsOut();
    this.show('move', 'roll', roll.most, 'dragonCoils');
    for (let round = 0, i = 0; round < 2 * roll.half + 0.15 && i < roll.most; i++) {
      const before = toward(court, lord);
      this.glide(roll.pace);
      if (Math.abs(distance(court, lord) - swim.ring) < 0.35) round += Math.abs(angle(toward(court, lord) - before));
      else round = 0;
      yield;
    }
    this.throw(
      {
        ...{ shape: 'band', x: court.x, z: court.z, reach: swim.ring, half: roll.half, width: roll.width },
        face: toward(court, lord) - this.way * roll.half,
      },
      roll.harm,
      { wait: HZ, heavy: 'stagger' },
    );
    this.show('windup', 'roll', HZ, 'dragonRolls');
    yield* this.wait(HZ);
    this.show('attack', 'roll', 20, 'dragonOpen');
    yield* this.wait(20);
    this.show('recover', 'roll', roll.rests);
    yield* this.wait(roll.rests);
  }
  private *sinks(ticks: number): Script {
    yield* this.wait(ticks / 2);
    this.lord.away = true;
    yield* this.wait(ticks / 2);
  }
  /** Down, after somebody under water, and up where he stood when the water rose. In company its tail comes up too. */
  private *dives(): Script {
    const { lord } = this;
    this.show('windup', 'breach', swell.sinks + dive.under + HZ, 'dragonDives');
    yield* this.sinks(swell.sinks);
    let p = this.victim();
    for (let i = 0; i < dive.under; i++) {
      if (!p || !this.standing.includes(p)) p = this.standing[0];
      if (p && distance(lord, p) > 0.5) this.steer(p, Math.min(dive.pace, distance(lord, p) * 3), dive.turn);
      yield;
    }
    const at = p ? { x: p.x, z: p.z } : { x: lord.x, z: lord.z },
      // It comes down a little farther on, or it would lie on its own neck.
      ahead = distance(at, court) > 5 ? toward(at, court) : lord.face,
      lands = offset(at, ahead, dive.leap);
    this.tip = 'dragonBursts';
    this.burst(at, dive.reach, HZ);
    if (this.standing.length > 1) this.burst(this.behind(at, lands), dive.tail, HZ + dive.later);
    for (let i = 0; i < HZ; i++) {
      Object.assign(lord, { x: lord.x + (at.x - lord.x) * 0.12, z: lord.z + (at.z - lord.z) * 0.12 });
      yield;
    }
    lord.away = false;
    this.show('attack', 'breach', dive.up, 'dragonSpent');
    lord.face = ahead;
    for (let i = 0; i < dive.up; i++) {
      Object.assign(lord, offset(lord, lord.face, dive.leap / dive.up));
      yield;
    }
    this.show('recover', 'breach', dive.rests);
    yield* this.wait(dive.rests);
  }
  private burst({ x, z }: Point, reach: number, wait: number) {
    this.throw({ shape: 'fan', x, z, face: 0, reach }, dive.harm, { wait, firm: true, heavy: 'fall' });
  }
  /** Where the tail comes up: under whoever stands apart, or behind it where nobody has to stand to reach the head. */
  private behind(at: Point, lands: Point): Point {
    const clear = (q: Point) => Math.min(distance(q, at), distance(q, lands)),
      apart = this.standing.filter((p) => clear(p) > dive.apart).sort((a, b) => clear(b) - clear(a))[0];
    if (apart) return apart;
    const around = Array.from({ length: 12 }, (_, i) => offset(at, (i * Math.PI) / 6, dive.apart));
    return around.filter((q) => distance(q, court) < 11).sort((a, b) => distance(b, lands) - distance(a, lands))[0];
  }
  /** To the edge, and from there one wall of water over the whole court with one gap. In the hard difficulty two. */
  private *floods(): Script {
    const { lord } = this,
      way = this.between(-Math.PI, Math.PI),
      from = { x: lord.x, z: lord.z },
      to = offset(court, way, flood.at),
      runs = Math.round((24 / flood.speed) * HZ),
      waves = this.ticket.hard ? 2 : 1;
    this.show('windup', 'art', swell.sinks + flood.travels + swell.rises, 'dragonCalls');
    yield* this.sinks(swell.sinks);
    lord.face = toward(from, to);
    for (let i = 1; i <= flood.travels; i++) {
      const part = i / flood.travels;
      Object.assign(lord, { x: from.x + (to.x - from.x) * part, z: from.z + (to.z - from.z) * part });
      yield;
    }
    lord.face = toward(lord, court);
    lord.away = false;
    yield* this.wait(swell.rises);
    this.show('attack', 'art', HZ + (waves - 1) * flood.apart + runs, 'dragonFlood');
    let gap: number | undefined;
    for (let i = 0; i < waves; i++) {
      gap = this.wall(toward(lord, court), runs, gap);
      if (i < waves - 1) yield* this.wait(flood.apart);
    }
    yield* this.wait(HZ + runs);
    this.show('recover', 'art', flood.rests, 'dragonSpent');
    yield* this.wait(flood.rests);
  }
  /** Two strips side by side that are flooded together. What is left between them is the gap: near somebody, and never
   * where he stands or where the last one was. */
  private wall(face: number, runs: number, last?: number) {
    const p = this.victim() ?? court,
      across = face + Math.PI / 2,
      stands = last ?? distance(court, p) * Math.cos(toward(court, p) - across),
      aside = Math.max(-flood.widest, Math.min(flood.widest, stands)),
      strays = this.side() * this.between(flood.strays[0], flood.strays[1]),
      gap = Math.abs(aside + strays) > flood.widest ? aside - strays : aside + strays,
      start = offset(court, face, -12);
    for (const [from, to] of [
      [-12.5, gap - flood.opening],
      [gap + flood.opening, 12.5],
    ])
      this.throw(
        { shape: 'lane', ...offset(start, across, (from + to) / 2), face, reach: 24, width: to - from },
        flood.harm,
        { run: 'on', runs, firm: true },
      );
    return gap;
  }
}
