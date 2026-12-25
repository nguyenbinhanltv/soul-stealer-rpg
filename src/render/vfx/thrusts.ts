/**
 * How a sword writes that thrusts: light gathers on its point while it takes aim, a river dragon in ink winds behind it on its
 * way out, with its head before the point, and stays with the first it comes to, see bites.ts. What comes after is written
 * with a dry brush: the rest of the way, and the way home. For now only the thunder sword in its second shape does, see `writesInInk`.
 */
import { Vector3 } from 'three';
import { TIER_SCALE } from '../../game/config';
import type { BladePhase, EnemyState, GameEvent, SimState } from '../../game/types';
import type { SceneSystem } from '../contracts';
import { FAMILY_COLORS, TIER_GLOW } from '../palette';
import { Bites, jawsTo, LATE, looseness, next, PAST, POINT, stooping, type Bite, type Flying } from './bites';
import { writesInInk, type BladePose } from './blades';
import { AGAPE, newPrint, OVER } from './inks';
import type { Kit } from './kit';
import { clamp01, easeOut, hash, lerp, rand, smooth } from './math';
import { RUNG } from './ribbons';
import { COLORS } from './shading';
import { SHINES, STROKE, VIOLET } from './strokes';
import { handOf, Trail, type Sway, type TrailLook } from './trail';

/**
 * The body: half its width with all its fins, metres it sways, from wave to wave, behind its front until it does, and of its tail;
 * and the seconds it stays while its head is there and once that has gone. Without a head it ends in a point over so many metres,
 * and one that never had any has so much less ink.
 */
const BODY = { width: 0.23, sways: 0.165, wave: 1.1, begins: 0.9, tail: 1.6, life: 0.34, headless: 0.14, front: 1.1, faint: 0.6 };
/** Its head: metres from the neck to the snout, and how little of that may be left in company. */
const HEAD = { size: 1.15, least: 0.85 };
/** In company each is thinner and smaller by this power of their number, and its ink weaker by that one. */
const COMPANY = { size: -0.22, ink: -0.15 };
/** It leaves the point with its jaws shut and tears them open: seconds until it has its size, and between which they open. */
const BIRTH = { grows: 0.09, opens: [0.03, 0.13] } as const;
/** A head needs this many metres beside the others that go the same way, and seconds after the last one; and so many are enough of those that meet from all sides. */
const LANE = { wide: 0.9, after: 0.4, most: 3 };
/** With nobody to bite it goes on for this many metres and wears away within so many seconds; on a shield it wears away where it is. The sword comes down steeply at the end, but no dragon runs its jaws into the ground: this is how steep it goes at most, and below so many metres it levels out. */
const DIVES = { far: 0.8, life: 0.24, steep: -0.25, low: 0.9 };
/**
 * Coming out of its aim the steel points down as well, for so many seconds at most, and its point rises before it runs ahead: until
 * it lies along its way but for this slope, its body begins anew. One that leaves the wheel points anywhere at first: until it goes
 * where it points, but for this share, it has no head.
 */
const LEVELS = { within: 0.1, lands: 0.06, slope: 0.12, turned: 0.95 };
/** Half the width of the dry stroke, how long it stays, and its light. */
const DRY = { width: 0.13, life: 0.26, strength: 0.7 };
/** What is left of a stroke right beside the ronin, on its way out and on its way home. */
const BESIDE = { out: 0.25, home: 0 };
/** The light on a point that takes aim: metres, by how much of that and how fast it throbs, from when on it calms down if he takes his time, and what stays of it then. */
const GLEAM = { size: 0.55, throbs: 0.1, beat: 44, calms: 0.4, stays: 0.5 };
/** Lightning that leaps from a sword to the ground it stands in: seconds from one to the next, between any two on the field, and that one lasts; and how many metres beside it that is. */
const ARC = { every: [0.7, 1.5], apart: 0.3, life: 0.09, beside: [0.45, 0.8] } as const;
const NEVER = -100;

interface Sword extends Flying {
  readonly pose: BladePose;
  id: number;
  /** After the way out, `out`, two more strokes: what is left of that once it has come to somebody, and the way home. */
  readonly dry: Trail;
  readonly home: Trail;
  readonly body: TrailLook & { sway: Sway };
  readonly hairs: TrailLook;
  /** It is on its way out, and on its way home. */
  thrusts: boolean;
  returns: boolean;
  /** Where its point was in the last frame. Until its first one it is its grip: whoever stands beside its steel as it leaves is bitten, too. */
  readonly from: Vector3;
  /** Its level way. That of its head, `way`, may dip a little. */
  readonly level: Vector3;
  /** When it left, and whether with a head. The size of that, `head`, is 0 once the sword does not carry it any more. And where the point of the sword would be in it. */
  left: number;
  led: boolean;
  readonly neck: Vector3;
  /** It has left the wheel, and still turns to where it flies. What it did in the last frame, and where it was. */
  turns: boolean;
  before: BladePhase;
  readonly was: Vector3;
  /** It has come to somebody: its body ends there. What its head does there, if it bites. */
  arrived: boolean;
  bite: Bite | undefined;
  /** When it turned out that there was nobody to bite, and how much of its body has gone with its head, 0 to 1. */
  dived: number;
  loose: number;
  /** In company it is thinner, and has less ink. */
  thin: number;
  ink: number;
  /** It stands in the ground, and when the next lightning leaps from it. */
  stands: boolean;
  arc: number;
}

export function createThrusts(kit: Kit): SceneSystem {
  const { blades, clear, clock, ctx, fangs, inks, strokes } = kit;
  const { camera, env } = ctx;
  const azure = FAMILY_COLORS.pierce;
  const bites = new Bites(ctx.anchors.root);
  const head = newPrint('head');
  const gleam = newPrint('spray');
  const arc = newPrint('vein');
  for (const print of [head, gleam, arc]) print.tint.copy(azure);
  head.root = POINT;
  head.sweeps = true;
  gleam.root = arc.root = 0.04;
  gleam.pull = arc.pull = 0.2;
  const spot = new Vector3();
  const apart = new Vector3();
  const down = new Vector3();
  /** When the last lightning on the field will leap, of all that are planned. */
  let planned = NEVER;

  const swords: readonly Sword[] = blades.list.map((pose, i) => {
    const sword: Sword = {
      pose, id: 0, out: new Trail(48), dry: new Trail(48), home: new Trail(48), thrusts: false, returns: false, from: new Vector3(), level: new Vector3(0, 0, 1), way: new Vector3(0, 0, 1),
      led: false, left: NEVER, born: NEVER, hand: 1, head: 0, stoop: new Vector3(), neck: new Vector3(), turns: false, before: 'orbit', was: new Vector3(), arrived: false, bite: undefined, dived: NEVER, loose: 1, thin: 1, ink: 1, stands: false, arc: 0,
      body: { style: STROKE.body, tint: azure, fades: VIOLET, strength: 1, life: BODY.life, facing: BODY.width, opens: 0, steps: 1, seed: i * 0.173, sway: { wide: BODY.sways, long: BODY.wave, begins: BODY.begins, tail: BODY.tail, front: 0, crest: new Vector3() }, veil: (rung) => {
        clear.veil(rung, BESIDE.out);
        rung[RUNG.ink] *= sword.ink;
        // A thinner body has smaller fins, and more of them.
        rung[RUNG.along] /= sword.thin;
      } },
      hairs: { style: STROKE.hairs, tint: azure, fades: VIOLET, strength: 1, life: DRY.life, facing: DRY.width, opens: 0.1, steps: 4, seed: i * 0.317, veil: (rung) => clear.veil(rung, BESIDE.home) },
    };
    return sword;
  });
  /** The swords of his reflection strike in the instant they leave its hand. No dragon may promise a blow that has already fallen, so they leave soot. */
  const soot = fangs.list.map((pose, i) => ({ pose, id: 0, trail: new Trail(48), look: { style: STROKE.hairs, tint: COLORS.hostile, strength: 0.7, life: 0.18, facing: DRY.width, opens: 0.1, steps: 4, seed: i * 0.23 } as TrailLook }));

  /** Metres between two ways at the level of the first point. Swords that part have room anyway. */
  const between = (a: BladePose, b: BladePose): number => {
    if (a.direction.dot(b.direction) < 0.8) return Infinity;
    apart.copy(b.tip).sub(a.tip);
    return spot.copy(a.direction).cross(apart).length();
  };

  const turn = ({ level, pose, way }: Sword): void => {
    const { direction, tip } = pose;
    level.set(direction.x, 0, direction.z).normalize();
    way.set(direction.x, Math.max(direction.y, DIVES.steep) * smooth(0, DIVES.low, tip.y), direction.z).normalize();
  };

  /** Its body begins at the steel, a moment ago, or the closest prey would be bitten by a head without one. */
  const begin = ({ level, out, pose: { base } }: Sword, now: number): void => {
    // Counted from a place and not from there, the waves of swords that fly side by side keep step.
    out.clear(100 + base.x * level.x + base.z * level.z);
    out.record(now - 0.02, base, base);
  };

  const leave = (sword: Sword, now: number): void => {
    const { before, body, dry, out, pose, stoop, way } = sword;
    let company = 1;
    let crossing = 0;
    let free = true;
    for (const other of swords) {
      if (other === sword) continue;
      const room = between(pose, other.pose);
      if (other.pose.present && writesInInk(other.pose) && (other.thrusts || other.pose.phase === 'aim') && room < 2) company++;
      if (!other.led || now - other.left > LANE.after) continue;
      if (room === Infinity) crossing++;
      else free &&= room > LANE.wide;
    }
    const thin = company ** COMPANY.size;
    const led = free && crossing < LANE.most;
    // Should a head still hold on that it brought the last time, that one has no body any more.
    if (sword.bite?.body === out) sword.bite.body = undefined;
    Object.assign(sword, { thrusts: true, led, left: now, born: now, turns: before === 'wheel', head: led ? HEAD.size * TIER_SCALE[pose.tier] * Math.max(HEAD.least, thin) : 0, arrived: false, bite: undefined, dived: Infinity, loose: 0, thin, ink: company ** COMPANY.ink * (led ? 1 : BODY.faint) });
    sword.from.copy(pose.grip);
    turn(sword);
    stoop.set(0, 0, 0);
    // Chosen once, or it would turn over in the midst of its flight.
    sword.hand = handOf(way, pose.tip, camera.position);
    begin(sword, now);
    dry.clear();
    body.facing = BODY.width * TIER_SCALE[pose.tier] * thin;
    body.sway.wide = BODY.sways * thin;
  };

  /** It has come to somebody whom its jaws reach after `rest` more metres. Its body ends there, and its head bites or wears away. */
  const arrive = (sword: Sword, prey: EnemyState, rest: number, alpha: number, now: number): void => {
    const { level, neck, out, pose, stoop } = sword;
    sword.arrived = true;
    if (sword.head > 0) sword.bite = bites.open(prey, alpha, now, pose.tip, sword);
    if (sword.bite) {
      sword.head = 0;
      return;
    }
    neck.copy(pose.tip).add(stoop).addScaledVector(level, rest);
    out.cut(neck, level);
    out.record(now, neck, neck);
    sword.dived = now;
  };

  const strike = (e: Extract<GameEvent, { type: 'hit' }>, { enemies }: Readonly<SimState>): void => {
    const { now } = clock;
    const sword = swords.find(({ pose }) => pose === blades.striker && writesInInk(pose));
    const prey = enemies.find(({ id }) => id === e.enemyId);
    if (!prey || !(sword || bites.holds(prey.id, now))) return;
    // It left and struck between two pictures.
    if (sword && !sword.thrusts) leave(sword, now);
    if (sword && !sword.arrived && !sword.turns) {
      const { grip, tip } = sword.pose;
      const rest = jawsTo(tip, sword.level, sword.head, prey, 1);
      // In its first instants the steel does not lie along its way yet. There it is the way of its grip that counts.
      const dx = prey.x - grip.x;
      const dz = prey.z - grip.z;
      if (rest === Infinity && now - sword.left < LEVELS.lands && dx * e.dirX + dz * e.dirZ > 0 && Math.abs(dx * e.dirZ - dz * e.dirX) < prey.radius + PAST) {
        sword.born = now;
        arrive(sword, prey, 0, 1, now);
      }
      // Whoever is only grazed is not bitten, nor is anybody whom the jaws have passed: the head flies on.
      if (rest < Infinity && rest >= -LATE - tip.distanceTo(sword.from)) arrive(sword, prey, rest, 1, now);
    }
    if (bites.strike(e, now, sword?.pose.tip.y ?? e.y, prey) && clear.calm > 0.5) env.flash(e.x, e.y, e.z, azure, 1.2, 0.12, 4);
  };

  /** On its way out, before it has come to anybody. */
  const fly = (sword: Sword, enemies: readonly EnemyState[], alpha: number, now: number): void => {
    const { from, level, neck, out, pose, stoop, was } = sword;
    const { direction, grip, tip } = pose;
    if (sword.turns) {
      const x = grip.x - was.x;
      const z = grip.z - was.z;
      sword.turns = x * level.x + z * level.z < LEVELS.turned * Math.max(0.03, Math.hypot(x, z));
      sword.born = now;
      sword.hand = handOf(sword.way, tip, camera.position);
    }
    // At the end of its way, where it comes down, it does not reach anybody any more.
    const lands = direction.y <= DIVES.steep && now - sword.left > LEVELS.lands;
    const prey = lands || sword.turns ? undefined : next(tip, level, sword.head, tip.distanceTo(from), enemies, alpha, pose.known);
    const rest = prey ? jawsTo(tip, level, sword.head, prey, alpha) : Infinity;
    if (prey && rest <= 0) {
      arrive(sword, prey, rest, alpha, now);
      return;
    }
    if (sword.turns || (Math.abs(direction.y) > LEVELS.slope && now - sword.left < LEVELS.within)) begin(sword, now);
    // Its head runs before the point, and leaves its way for whoever is next.
    if (prey) bites.stoop(down, prey, alpha, now, tip, sword, rest);
    else down.set(0, 0, 0);
    stoop.lerp(down, 1 - stooping(clock.dt));
    neck.copy(tip).add(stoop);
    out.record(now, neck, neck);
  };

  /** Where it is in this frame, and whom it has come to. */
  const move = (sword: Sword, enemies: readonly EnemyState[], alpha: number, now: number): void => {
    const { dry, from, home, out, pose, was } = sword;
    if (sword.id !== pose.id) {
      Object.assign(sword, { id: pose.id, thrusts: false, returns: false, led: false, head: 0, arrived: false, bite: undefined, stands: false, before: pose.phase });
      for (const trail of [out, dry, home]) trail.clear();
    }
    const own = pose.present && writesInInk(pose);
    if (own && (pose.phase === 'flight' || pose.phase === 'dart')) {
      if (!sword.thrusts) leave(sword, now);
      turn(sword);
      if (!sword.arrived) fly(sword, enemies, alpha, now);
      if (sword.arrived) dry.record(now, pose.tip, pose.tip);
      from.copy(pose.tip);
    } else if (sword.thrusts) {
      sword.thrusts = false;
      if (!sword.arrived) sword.dived = now;
    }
    const returns = own && pose.phase === 'recall';
    if (returns) {
      // The way home is drawn by its middle.
      if (!sword.returns) home.clear();
      home.record(now, pose.middle, pose.middle);
    }
    sword.returns = returns;
    sword.before = pose.phase;
    was.copy(pose.grip);
  };

  /** Its head in flight, and how that ends if there is nobody to bite. Its body goes where it goes. */
  const drawHead = (sword: Sword, now: number): void => {
    const { arrived, born, hand, head: size, neck, out, pose, turns, way } = sword;
    const gone = clamp01((now - sword.dived) / DIVES.life);
    if (gone === 1) sword.head = 0;
    if (sword.head === 0 || turns) return;
    const age = now - born;
    head.size = size * lerp(0.6, 1, easeOut(age / BIRTH.grows));
    head.shut = lerp(0.8, AGAPE, smooth(BIRTH.opens[0], BIRTH.opens[1], age)) * (1 - easeOut(gone, 2));
    head.way.copy(way);
    head.hand = hand;
    head.at.copy(neck).addScaledVector(way, arrived ? 0 : DIVES.far * easeOut(gone, 2));
    if (gone > 0 && !arrived) out.record(now, head.at, head.at);
    head.cover = 0.9;
    head.seams = 1.7;
    head.worn = smooth(0.1, 1, gone);
    // Out of the ground, if it comes down.
    head.pull = lerp(0.3, 0, smooth(0.05, 0.5, neck.y));
    head.seed = pose.id * 0.37;
    clear.dim(head, 0);
    inks.draw(head);
  };

  /** Light that shoots from a point that takes aim. It calms down if he takes his time. */
  const drawGleam = ({ direction, id, tier, time, tip }: BladePose): void => {
    const calm = lerp(1, GLEAM.stays, smooth(GLEAM.calms, GLEAM.calms + 0.3, time)) * lerp(0.4, 1, clear.calm);
    const throb = bites.still ? 1 : 1 + GLEAM.throbs * Math.sin(time * GLEAM.beat);
    gleam.size = GLEAM.size * TIER_SCALE[tier] * smooth(0.06, 0.26, time) ** 2 * throb;
    if (gleam.size < 0.03) return;
    gleam.at.copy(tip);
    gleam.way.copy(direction);
    gleam.cover = 0.5 * calm;
    gleam.fill = 2 * calm;
    gleam.seed = id * 0.4;
    clear.dim(gleam, 1);
    inks.draw(gleam);
  };

  /** A sword that stands in the ground still has some lightning in it. */
  const drawArc = (sword: Sword, now: number): void => {
    if (sword.arc < now - ARC.life) sword.arc = planned = Math.max(now + rand(ARC.every[0], ARC.every[1]), planned + ARC.apart);
    if (sword.arc > now || clear.calm < 0.5 || bites.still) return;
    const { base, id, tip } = sword.pose;
    const chance = hash(sword.arc * 7.3 + id);
    const beside = lerp(ARC.beside[0], ARC.beside[1], hash(chance * 31));
    arc.at.copy(tip).lerp(base, 0.35 + 0.35 * chance);
    spot.set(arc.at.x + Math.cos(chance * 40) * beside, 0.04, arc.at.z + Math.sin(chance * 40) * beside);
    arc.way.copy(spot).sub(arc.at);
    arc.size = arc.way.length();
    arc.way.normalize();
    arc.cover = 0.3;
    arc.fill = 1.4;
    arc.seed = chance;
    clear.dim(arc, 0.6);
    inks.draw(arc);
  };

  /** What it writes with a dry brush. */
  const drawHairs = ({ hairs, pose }: Sword, trail: Trail, power: number, now: number): void => {
    if (trail.empty) return;
    hairs.facing = DRY.width * TIER_SCALE[pose.tier];
    hairs.strength = Math.min(clear.light, power * DRY.strength);
    trail.expire(now, hairs.life);
    trail.draw(strokes, now, camera.position, hairs);
  };

  const draw = (sword: Sword, now: number): void => {
    const { bite, body, dry, hand, home, led, neck, out, pose, turns, way } = sword;
    const power = 0.55 + TIER_GLOW[pose.tier] * 0.14;
    if (sword.head > 0) drawHead(sword, now);
    if (!out.empty) {
      // Its body wears away with its head: nothing is as dead as a dragon without one.
      sword.loose = Math.max(sword.loose, bite?.body === out ? looseness(bite, now) : clamp01((now - sword.dived) / DIVES.life));
      body.life = lerp(BODY.life, BODY.headless, sword.loose);
      body.sway.front = BODY.front * (led && !turns ? sword.loose : 1);
      // At its prey the body turns the same side up as the head that holds on there.
      const { at, way: along } = bite?.body === out ? bite : { at: neck, way };
      body.sway.crest.copy(along).cross(spot.copy(camera.position).sub(at)).normalize().multiplyScalar(hand);
      if (body.sway.crest.y < OVER) body.sway.crest.negate();
      body.strength = Math.min(clear.light / SHINES, power);
      out.expire(now, body.life);
      out.draw(strokes, now, camera.position, body);
    }
    drawHairs(sword, dry, power, now);
    drawHairs(sword, home, power, now);
    if (!pose.present || !writesInInk(pose)) return;
    if (pose.phase === 'aim') drawGleam(pose);
    if (pose.phase === 'hold' && sword.stands) drawArc(sword, now);
    else {
      sword.stands = false;
      sword.arc = NEVER;
    }
  };

  return {
    name: 'vfx.thrusts',
    onEvent(event, sim) {
      if (event.type === 'hit' && (event.source === 'pierce' || event.source === 'ride')) strike(event, sim);
      else if (event.type === 'bladeImpact') {
        for (const sword of swords) if (sword.pose.id === event.bladeId) sword.stands = true;
      } else if (event.type === 'playerDeath') {
        // They all stand still in the air now, and no lightning leaps from there.
        for (const sword of swords) sword.stands = false;
      } else if (event.type === 'runStart') {
        planned = NEVER;
        for (const entry of [...swords, ...soot]) entry.id = 0;
      }
    },
    update({ foeAlpha }, { enemies }) {
      const { now } = clock;
      bites.still = env.glareScale === 0;
      for (const sword of swords) move(sword, enemies, foeAlpha, now);
      // The heads that hold somebody say where the bodies behind them end.
      bites.follow(enemies, foeAlpha, now);
      for (const sword of swords) draw(sword, now);
      for (const entry of soot) {
        const { look, pose, trail } = entry;
        if (entry.id !== pose.id) {
          entry.id = pose.id;
          trail.clear();
        }
        if (pose.present && writesInInk(pose) && (pose.phase === 'flight' || pose.phase === 'recall')) trail.record(now, pose.middle, pose.middle);
        if (trail.empty) continue;
        trail.expire(now, look.life);
        trail.draw(strokes, now, camera.position, look);
      }
      // Over the strokes that lead to them.
      bites.draw(inks, clear, camera, now);
    },
    dispose() {},
  };
}
