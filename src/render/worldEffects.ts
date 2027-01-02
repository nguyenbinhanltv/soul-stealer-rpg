import { Color, type Vector3 } from 'three';
import type { Strength } from '../engine/settings';
import type { CutForm } from '../game/types';
import type { Sign } from './vfx/telegraphs';
import { SLASH } from '../game/config';
import { array, moves, type Calling } from '../world/callings';
import { flags } from '../flags';
import { layered, met } from '../world/feel';
import { combos } from '../world/moves';
import { HZ, type Effect } from '../world/protocol';
import { distance, offset, toward, type Point } from '../world/shore';
import { HAND } from './vfx/hands';
import { PIERCED, thrustNeedle } from './vfx/needles';
import { whose } from './vfx/pool';
import { COLORS, INK } from './vfx/shading';
import type { SparkRecipe } from './vfx/sparks';
import { shapeSwing, swingOf } from './vfx/swings';
import type { PondContext } from './world/water';
import { Gouges } from './arena/gouges';
import type { WorldBlades } from './worldBlades';
import { WorldBlows } from './worldBlows';
import { WorldDepths } from './worldDepths';
import { Shine } from './worldShine';
import { FistSkills } from './worldFistSkills';
import { ascend, puffs, WorldFists, type Run, type Stance } from './worldFists';
import { WorldFlights } from './worldFlights';
import { WorldInk, inkFor, shareFor } from './worldInk';
import { WorldKit } from './worldKit';
import { Glare } from './worldLayers';
import { SealSkills } from './worldSealSkills';
import { WorldSeals } from './worldSeals';
import { isStill, WorldStills } from './worldStills';
import { WorldSword, type Field } from './worldSword';
import { InkStroke } from './worldStroke';
import { Traces } from './worldTraces';
import { WorldTracks } from './worldTracks';

const sparks: SparkRecipe = {
  kind: 'spark',
  life: [0.13, 0.34],
  size: [0.027, 0.055],
  speed: [1.8, 5.6],
  spread: 0.88,
  lift: [0.6, 2.4],
  scatter: 0.14,
  drag: 3.4,
  gravity: 8,
  glow: 1.55,
  cover: 0.42,
};
const residue: SparkRecipe = {
  ...sparks, kind: 'blot', life: [0.28, 0.54], speed: [0.2, 1.6], size: [0.035, 0.09],
  scatter: 0.4, lift: [0.35, 0.9], gravity: 2.5, glow: 0, cover: 0.78,
};
/** What somebody throws up who falls flat on the ground. It is lit like the ground, so its whole colour gives no light of its own. */
const thrown: SparkRecipe = {
  ...puffs, life: [0.6, 1.05], size: [0.3, 0.55], speed: [1.4, 3.2], spread: 1, lift: [0.15, 0.45],
  scatter: 0.55, drag: 2.4, gravity: -0.05, glow: 1, cover: 0.62,
};
const SNOW = new Color('#dfe8ee');
/** Paler than any paving, or it is not seen there. */
const EARTH = new Color('#efe6d3');
const ash: SparkRecipe = { ...residue, kind: 'mote', gravity: -0.8, size: [0.01, 0.03], glow: 0.32 };
/** How far a cut is drawn. The line to `to` is as long as the blow of the one who strikes. */
const reachOf = (e: Point, to: Point) => (SLASH.range * distance(e, to)) / (moves.sword.reach - 0.2);
/** How the skills of a calling look. Everything about them stands in the file of the calling, and nothing in this one. */
interface Craft {
  /** What the region, or his own page ahead of it, says of a skill by its stage, and that one was broken off. An echo of what he
   * has seen already only confirms it. */
  act(e: Effect, now: number, share: number): void;
  /** The same of somebody whose effects are not to be seen, for what lies on the ground all the same. */
  unseen?(e: Effect, now: number): void;
  broken?(e: Effect, now: number): void;
  clear?(): void;
  draw?(now: number, still: boolean): void;
}
/** Seconds before a cut lands in which its light sets off, if that is known, and for the third, which comes from behind his shoulder and
 * has twice as far to go before it reaches anybody. */
const AHEAD = 3 / HZ;
const FALLS = 6 / HZ;
/** For whoever draws without a place where anybody stands. */
const nobody: Field = { where: () => undefined, face: () => undefined, hands: () => undefined, foes: () => [], pair: () => [], systems: () => [], shaken() {} };
/** Cuts, and hits, of one kind of people that are seen in one frame. */
const CROWD = { cuts: 6, hits: 9 };

/** Only confirmed events can put a hit, a soul or a flying sword on the field. */
export class WorldEffects {
  /** Everything it draws with. What comes next takes its pieces from here. */
  readonly kit: WorldKit;
  private readonly tracks: WorldTracks;
  private readonly fists: WorldFists;
  private readonly seals: WorldSeals;
  private readonly sword: WorldSword;
  private readonly crafts: Record<Calling, Craft>;
  /** What a Q leaves out there that keeps his feet where they are. */
  private readonly stills: WorldStills;
  private readonly flights: WorldFlights;
  private readonly ink: WorldInk;
  private readonly stroke: InkStroke;
  private readonly traces = new Traces();
  /** Whose cut the stroke of ink waits for. */
  private inks?: string;
  /** Where everybody is. The view says so once it knows. */
  field = nobody;
  /** Whether it is a match, in which a ward stands for as long as any other. */
  match = false;
  /** Whether his own finishing cut leaves a stroke of ink. */
  pure = false;
  /** Whether his own blows are drawn in layers, as far as they have any. */
  set layered(on: boolean) {
    this.kit.depth.on = on;
    // All of them share one second, so a blow and a skill together do not flash more often than one of them.
    const glare = new Glare();
    this.shine?.dispose();
    this.shine = on && flags.shine ? new Shine(this.kit, this.light, this.ctx, this, glare) : undefined;
    this.blows = this.fists.layers = this.seals.layers = on ? new WorldBlows(this.kit, this.light, this.ctx, this, glare) : undefined;
    const depths = (this.depths = on ? new WorldDepths(this.kit, this.light, this.ctx, this, glare) : undefined);
    this.seals.hand = depths?.hand;
    this.flights.arrives = depths && ((e, now) => depths.arrives(e, now));
  }
  /** With the flag `shine`, see worldShine.ts. Blows and skills ask for it anew each time. */
  shine?: Shine;
  private blows?: WorldBlows;
  private depths?: WorldDepths;
  /** What stays on the floor of the arena, with the flag `gouges`. */
  private gouges?: Gouges;
  set staged(on: boolean) {
    if (on === !!this.gouges || (on && !flags.gouges)) return;
    this.gouges?.dispose();
    this.gouges = on ? new Gouges(this.ctx, this.kit) : undefined;
  }
  /** Whether everybody has the other skills of his calling, too. */
  set skilled(skilled: boolean) {
    this.fists.dusty = skilled;
  }
  constructor(
    private readonly ctx: PondContext,
    private readonly light: { readonly flash: number },
    blades: WorldBlades,
  ) {
    const kit = (this.kit = new WorldKit(ctx));
    this.tracks = new WorldTracks(ctx.scene);
    this.fists = new WorldFists(kit, light);
    this.seals = new WorldSeals(kit, light);
    this.sword = new WorldSword(kit, light, ctx, blades, this);
    this.crafts = { sword: this.sword, fist: new FistSkills(kit, light, this.fists, this), seal: new SealSkills(kit, light, this.seals, this) };
    this.stills = new WorldStills(kit, light, ctx, this, this.fists, this.seals);
    this.flights = new WorldFlights(ctx, kit, blades);
    this.ink = new WorldInk(kit);
    this.stroke = new InkStroke(ctx.scene);
  }
  clear() {
    this.flights.clear();
    for (const craft of Object.values(this.crafts)) craft.clear?.();
    this.stills.clear();
    this.ink.reset();
    this.kit.clearAir();
    this.tracks.clear();
    this.traces.clear();
    this.blows?.clear();
    this.depths?.clear();
    this.shine?.clear();
    this.gouges?.clear();
  }
  hoof(at: Point, facing: number, side: number, winter: boolean) {
    this.tracks.step(at, facing, side, winter, this.kit.now);
  }
  /** Bare feet dash, asked for on every frame of it before draw(). The figure knows that before the region says so, and how
   * far they have come. */
  dash(run: Run, at: Vector3, face: number, whom: Pick<Effect, 'remote' | 'hostile'>, allies?: Strength) {
    const share = shareFor(whom, allies);
    if (!share) return;
    whose.own = !whom.remote || !!whom.hostile;
    this.fists.dash(run, at, face, this.kit.now, share);
    whose.own = true;
  }
  /** With the flag `feel`: the trace of a cut that lands in so many seconds from now, see `lands`. It is told of here once more, by
   * the name of whoever strikes, if it meets somebody. */
  trace(e: Effect, self: Point, whose: string, allies?: Strength) {
    const { now } = this.kit,
      own = !e.remote || !!e.hostile;
    this.inks = this.inksOf(e) ? whose : this.inks === whose ? undefined : this.inks;
    if (this.traces.crowd(own, now) < CROWD.cuts) this.traces.add(whose, own, now, now + (e.lands ?? 0), () => this.receive([e], self, allies));
  }
  /** A sword sets off ahead of the word of the region, see worldThrown.ts, and has to be there in so many seconds. */
  throws(e: Effect, seconds: number, allies?: Strength) {
    if (!shareFor(e, allies)) return;
    whose.own = !e.remote || !!e.hostile;
    this.flights.launch(e, this.kit.now, allies, seconds);
    whose.own = true;
  }
  /** It does not get there. */
  drops(e: Effect) {
    this.flights.stop(e);
  }
  /** It does not land after all. */
  fails(whose: string) {
    this.traces.fails(whose, this.kit.now);
    if (this.inks === whose) this.stroke.lands(-Infinity);
  }
  /** It lands in so many seconds after all. */
  lands(whose: string, seconds: number) {
    this.traces.lands(whose, this.kit.now + seconds);
    if (this.inks === whose) this.stroke.lands(this.kit.now + seconds);
  }
  /** What his weapon leaves in the air stays as it is in the picture `next` seconds from now, for so many seconds. */
  stop(whose: string, next: number, seconds: number) {
    const from = this.kit.now + next;
    this.traces.stop(whose, from, from + seconds);
  }
  /** Somebody who was thrown down lies there now. */
  thud({ x, z }: Point, winter: boolean, share = 1) {
    const tint = winter ? SNOW : EARTH;
    // A cloud thins out towards the ground, so it begins a hand above it.
    this.kit.sparks.burst(thrown, share < 1 ? 7 : 16, x, 0.3, z, 0, 0.35, 0, tint, share);
    const ring = this.kit.marks.add('ring', this.kit.now, 0.4, x, z, 0.95);
    ring.from = 0.35;
    ring.line = 0.16;
    ring.tint.copy(tint);
    // Dust hardly gives light. What glows on the ground is a warning.
    ring.power = 0.1 * share;
    ring.cover = 0.3 * share;
  }
  /** Everybody whose stance is broken, asked for on every frame before draw(). `ready`: he can use it. */
  opened(open: readonly (readonly [string, number])[], self: Point, ready: boolean) {
    this.sword.opened(open, self, ready, this.kit.now);
  }
  private craftOf({ by = 'sword', skill }: Effect): Craft {
    return isStill(skill) ? this.stills : this.crafts[by];
  }
  /** `allies`: how much he wants to see of what others do. */
  receive(events: Effect[], self: Point, allies?: Strength) {
    const { kit } = this,
      { now } = kit;
    // A crowded gate still leaves his own strikes at full fidelity.
    const cuts = { own: 0, others: 0 },
      hits = { own: 0, others: 0 };
    // A circle strikes everybody inside on the same beat.
    const beats = events.filter((e) => e.type === 'pulse'),
      struck = new Map<Effect, number>();
    for (const e of events) {
      const d = distance(e, self);
      if (d > 19 || (e.remote && e.type === 'soul')) continue;
      const close = d < 4,
        visibility = shareFor(e, allies),
        side = e.remote && !e.hostile ? 'others' : 'own';
      if (!visibility) {
        if (e.type === 'act') this.crafts[e.by ?? 'sword'].unseen?.(e, now);
        continue;
      }
      whose.own = side === 'own';
      const deep = !!this.blows && !!e.cut && (layered(e.cut) || WorldDepths.strikes(e.cut));
      if (!deep) this.ink.hit(e, now);
      const fist = e.by === 'fist',
        seal = e.by === 'seal';
      if (this.depths && !e.remote && !e.hostile && e.told !== 'echo') this.depths.tell(e, now);
      if (e.type === 'ascend') ascend(e, now, visibility, kit, this.light.flash);
      if (e.type === 'rush') this.fists.rush(e, now, visibility);
      if (e.type === 'palm') this.fists.palm(e, now, visibility);
      if (e.type === 'pulse') this.seals.pulse(e, now, visibility);
      if (e.type === 'fade') this.seals.fade(e, now, visibility);
      if (e.type === 'broken') this.depths?.broken(e);
      if (e.type === 'broken') this.seals.spill(e, now, visibility);
      if (e.type === 'broken') this.craftOf(e).broken?.(e, now);
      if (e.type === 'act') this.craftOf(e).act(e, now, visibility);
      if (e.type === 'cast' && seal) this.seals.place(e, now, visibility);
      if (e.type === 'swing' && e.by && !e.hostile && cuts[side]++ < CROWD.cuts) this[fist ? 'fists' : 'seals'].strike(e, now, visibility);
      else if (e.type === 'swing' && e.to && (!e.by || e.hostile) && !e.told && cuts[side]++ < CROWD.cuts)
        this.cut(e, e.to, visibility * (0.55 + 0.45 * this.light.flash), d < 0.85 ? 1 : close ? 0.62 : 0.35);
      if (this.inksOf(e) && e.to)
        this.stroke.cut(e, toward(e, e.to), now + (e.lands ?? 0), reachOf(e, e.to), e.form === 'wide');
      if (e.type === 'cast' && e.told) {
        if (side === 'own' && !e.hostile) this.depths?.arrives(e, now);
      } else if ((e.type === 'cast' && !seal) || e.type === 'soul' || e.type === 'bolt') this.flights.launch(e, now, allies);
      if (e.type === 'hit' || e.type === 'death' || e.type === 'parry' || e.type === 'heal' || e.type === 'fall') {
        if (hits[side]++ >= CROWD.hits) continue;
        if (deep) {
          const nth = struck.get(e.cut!) ?? 0;
          struck.set(e.cut!, nth + 1);
          (e.cut!.type === 'swing' ? this.blows! : this.depths!).lands(e, e.cut!, nth, now);
        }
        // Who has a scratch of his own needs no spot of light.
        const scratched = !deep && !!this.depths && met(e) && this.depths.grazes(e, now) && e.type === 'hit';
        const parry = e.type === 'parry',
          gone = e.type === 'death',
          hit = e.type === 'hit',
          tint = inkFor(e);
        if (this.light.flash && !deep && !scratched) {
          const light = kit.lights.add(
            parry && !e.by ? 'star' : 'halo',
            now,
            parry ? 0.34 : 0.19,
            e.x,
            1.04,
            e.z,
            parry ? 1.75 : gone ? 0.93 : 0.45,
          );
          light.tint.copy(tint);
          light.power = (parry ? (e.by ? 0.7 : 2.8) : 1.35) * this.light.flash * (close ? 1 : 0.55) * visibility;
          light.turn = 0.56;
          kit.sparks.burst(
            sparks,
            e.remote ? 2 : parry ? 16 : gone ? 12 : close ? 6 : 3,
            e.x,
            0.94,
            e.z,
            0,
            1,
            0,
            tint,
            this.light.flash * visibility,
          );
        }
        if (gone && e.amount) {
          kit.sparks.burst(residue, 7, e.x, 0.54, e.z, 0, 1, 0, INK, 1, 0, 0.15);
          kit.sparks.burst(ash, 12, e.x, 0.47, e.z, 0, 1, 0, COLORS.soul, 1, 0.12, 0.26);
        }
        if (fist && parry) this.fists.block(e, now, visibility);
        if (fist && e.type === 'heal' && !e.remote) this.fists.mend(e, now);
        if (seal && parry) this.seals.block(e, now, visibility);
        if (seal && e.type === 'heal' && !e.remote) this.seals.mend(e, now);
        // A rival whom her circle strikes is touched as anybody is: it is her own, though he is not.
        if (hit && (!e.hurt || e.cut?.type === 'pulse'))
          for (const pulse of beats)
            if (distance(pulse, e) <= (pulse.radius ?? array.radius) + 0.4) this.seals.touch({ ...e, hostile: undefined }, pulse.family!, now, visibility);
        if (!e.remote && !e.by && (parry || e.type === 'heal')) {
          const ring = kit.lights.add('ring', now, 0.35, e.x, 1.1, e.z, parry ? 1.18 : 0.65);
          ring.tint.copy(tint);
          ring.line = 0.06;
          ring.stroke = 1;
        }
      }
    }
    whose.own = true;
  }
  /** The light in the air of a blade that has just struck. It is drawn from the moment the blade set off. */
  private cut(e: Effect, to: Point, power: number, near: number) {
    const { kit } = this,
      { now, arcs, lights, marks, sparks } = kit,
      combo = e.amount === 3 ? 2 : e.amount === 2 ? 1 : 0,
      { seconds, lands } = combos.sword[combo],
      form: CutForm = e.form === 'narrow' ? 'thrust' : 'fall',
      { start, travel } = swingOf({ combo, drawn: false, form }),
      // One that is told of before it lands has nearly gone through by then. Told of late, it is on its way already.
      delay = e.lands === undefined ? seconds * (start - lands) : e.lands - (combo === 2 && !e.form ? FALLS : AHEAD),
      facing = toward(e, to),
      range = reachOf(e, to),
      tint = inkFor(e),
      // A blade is a line, and what it pulls after it are threads: his own, and those of his friends.
      threads = !!kit.depth?.on && !e.hostile;
    if (layered(e)) this.blows?.swing(e, now);
    if (combo === 2) this.gouges?.cut(e, facing, range, e.lands ?? 0, e.form === 'wide');
    if (combo === 2 && form === 'thrust') {
      const { x, z } = e;
      thrustNeedle(lights, marks, now, { x, y: 1, z, facing, range, delay, travel: seconds * travel, follow: null, tint, power, threads });
      const tip = offset(e, facing, 2.2);
      sparks.burst(PIERCED, e.remote ? 3 : 10, tip.x, 1, tip.z, Math.sin(facing), 0.02, Math.cos(facing), tint, power, e.lands);
      return;
    }
    const arc = arcs.add(now + delay, seconds * travel, combo === 2 ? 0.26 : 0.21);
    shapeSwing(arc, combo, range, SLASH.halfAngle);
    if (e.form === 'wide') Object.assign(arc, { roll: -0.03, from: -1.62, to: 3.95 });
    arc.at.set(e.x, 1.08, e.z);
    arc.facing = facing;
    arc.tint.copy(tint);
    arc.power *= power * near;
    if (threads) Object.assign(arc, { hand: HAND.threads, width: arc.width * 1.25, thick: 0.34, fade: arc.fade + 0.09 });
  }
  /** Metres around him in which a warning ends the stroke of ink. */
  get inked() {
    return this.stroke.reach + 0.2;
  }
  /** The fighter's own waiting blow, asked for on every frame before draw(). */
  stance(stance: Stance) {
    this.fists.stance(stance, this.kit.now);
  }
  /** Trấn Lộ of an array master, asked for on every frame before draw(). */
  held(ward: Point) {
    this.seals.held(ward, this.kit.now);
  }
  /** Whether this cut leaves a stroke of ink. It is the trace of a blade: fists and brushes have a finish of their own. */
  private inksOf({ type, remote, by, amount, told }: Effect) {
    return this.pure && type === 'swing' && !remote && !by && amount === 3 && !told;
  }
  /** Whatever it draws keeps out of the way of warnings. `still`: for eyes that bear no motion. */
  draw(dt: number, player: Point, fields: readonly Sign[], danger: boolean, warned = false, still = false) {
    const { kit } = this;
    kit.begin(dt, player, fields, danger, still);
    this.traces.draw(kit.now, dt);
    this.flights.draw(kit.now);
    for (const craft of Object.values(this.crafts)) craft.draw?.(kit.now, still);
    this.stills.draw(kit.now, still);
    this.ink.draw(kit.now, player, fields);
    this.tracks.draw(kit.now);
    this.stroke.draw(kit.now, this.ctx.camera.position, warned);
    this.shine?.draw(kit.now);
    this.gouges?.draw(kit.now);
    kit.flush();
  }
  dispose() {
    this.clear();
    this.flights.dispose();
    this.kit.dispose();
    this.tracks.dispose();
    this.stroke.dispose();
    this.shine?.dispose();
    this.gouges?.dispose();
  }
}
