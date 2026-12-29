/** Cửu Vĩ Hồ in the open world, with her tails, her fires and her shadows as in the Tower. The server says where everybody
 * sits in the mist, and that the first of them is she herself: only she is mirrored in the water that covers the court. */
import { Color, Vector3 } from 'three';
import type { DenState, EnemyState, GameEvent, SimState, TelegraphState } from '../../game/types';
import { FOX } from '../../game/config';
import { front, type LordView, type Stroke } from '../../world/lords';
import { HZ, type Pose } from '../../world/protocol';
import { court } from '../../world/runs';
import { distance, offset } from '../../world/shore';
import type { SceneSystem } from '../contracts';
import { Shape } from '../actors/body';
import { createFox, FOX_RIMS } from '../actors/bosses';
import { foxAnchors } from '../actors/tails';
import { LiveBatch } from '../vfx/batch';
import { boltShape, FLAME_LAYOUT, flameMaterial } from '../vfx/bolts';
import { createFoxEffects } from '../vfx/fox';
import type { Kit } from '../vfx/kit';
import { hash } from '../vfx/math';
import { whose } from '../vfx/pool';
import { COLORS, ORDER } from '../vfx/shading';
import type { ShardRecipe } from '../vfx/shards';
import type { SparkRecipe } from '../vfx/sparks';
import type { WorldKit } from '../worldKit';
import { borrowed, drawn, foe, Followed, place, Struck, type Look, type Show, type Staging } from './show';
import { Tide } from './tide';

const { maze: MAZE, tails: TAILS } = FOX;
/** Metres above the floor at which the water mirrors her, a finger over the sheet itself. */
const mirror = 0.04;
/** The most of them besides her that are drawn, seconds that one takes to go, and those in which the water grows still. */
const most = Math.max(...MAZE.counts) - 1,
  goes = 0.9,
  stills = 0.7;
const leapHigh = 1.5;
const EMBERS: SparkRecipe = {
  ...{ kind: 'mote', life: [0.3, 0.65], size: [0.03, 0.06], speed: [0.2, 0.9], spread: 1, lift: [0.2, 0.9], scatter: 0.12 },
  ...{ drag: 1.5, gravity: -0.8, glow: 2.2, cover: 0.5 },
};
const CHIPS: ShardRecipe = {
  ...{ life: [0.5, 1], size: [0.03, 0.09], stretch: [0.8, 1.6], speed: [1.4, 4.4], spread: 0.8, lift: [2, 5], scatter: 0.4 },
  ...{ gravity: 16, tumble: true, glow: 0 },
};
/** It rolls over the court and thins out before anybody has to be told apart from anybody. */
const MIST: SparkRecipe = {
  ...{ kind: 'puff', life: [0.8, 1.35], size: [1, 1.9], speed: [0.4, 1.8], spread: 0.9, lift: [0.05, 0.5], scatter: 0.8 },
  ...{ drag: 1.8, gravity: -0.05, glow: 1, cover: 0.55 },
};
const stone = new Color('#6b7076'),
  pale = new Color('#a9c3cc');
type Den = DenState & { lane?: Stroke };

/** What the fires of the Tower draw with, out of the pieces of the open world. */
function fires(staging: Staging, kit: WorldKit, anchors: ReturnType<typeof foxAnchors>) {
  const thin = (count: number) => (kit.plain ? Math.ceil(count * 0.4) : count),
    { sparks } = kit;
  return createFoxEffects({
    ctx: { env: staging.ctx.env, scene: staging.stage, fox: anchors },
    clock: kit,
    uniforms: kit.uniforms,
    ...{ glints: kit.lights, marks: kit.marks, walls: kit.walls, seals: kit.faces },
    sparks: {
      burst: (recipe: SparkRecipe, count: number, ...rest: Parameters<typeof sparks.burst> extends [unknown, unknown, ...infer R] ? R : never) =>
        sparks.burst(recipe, thin(count), ...rest),
    },
    debris: {
      burst: (count: number, x: number, z: number) => kit.plain || kit.splinters.burst(CHIPS, count, x, 0.15, z, 0, 0.6, 0, stone),
    },
  } as unknown as Kit);
}

export class FoxShow implements Show {
  private readonly anchors = foxAnchors();
  private readonly shape;
  private readonly system: SceneSystem;
  private readonly fires: SceneSystem;
  private readonly bolts: LiveBatch;
  private readonly tide;
  private readonly body: EnemyState = foe('fox', 1);
  private readonly at = new Followed();
  private readonly struck = new Struck();
  /** Everybody in the mist, and those who have just gone, by their number. */
  private readonly dens = new Map<string, Den>();
  private readonly strokes = new Map<number, { s: Stroke; told: boolean }>();
  private from = -1;
  /** When the mist came down over those who sit there now. */
  private sat = -Infinity;
  private still = 0;
  private tails: number = TAILS;
  constructor(private readonly staging: Staging) {
    const { assets, stage, kit, ctx } = staging,
      { env } = ctx;
    this.shape = new Shape(assets, 'fox', FOX_RIMS);
    // The stage stands elsewhere than the pond, and here the floor is mirrored by nothing but her likeness.
    const here = Object.create(env, {
      uniforms: { value: { ...env.uniforms, uWaterLevel: { value: mirror } } },
      flash: { value: (x: number, y: number, z: number, ...how: [Color, number, number, number?]) => env.flash(x + court.x, y, z + court.z, ...how) },
    });
    this.system = createFox(
      borrowed(staging, { fox: this.anchors, env: here, quality: { ...ctx.quality, reflection: 0 } } as never),
      this.shape,
    );
    this.fires = fires(staging, kit, this.anchors);
    this.bolts = new LiveBatch(stage, {
      ...{ name: 'lord.fires', shape: boltShape(), material: flameMaterial(kit), layout: FLAME_LAYOUT },
      ...{ capacity: 12, kept: 0, order: ORDER.bolt },
    });
    this.tide = new Tide(stage, kit.uniforms);
  }
  draw(look: Look) {
    const { view, lords, strokes, tick, dt } = look,
      [lord] = lords;
    if (!lord) return;
    whose.own = false;
    const { body } = this,
      { motion, act, since, until } = view,
      hidden = act === 'maze' && (motion === 'move' || motion === 'attack'),
      fresh = since !== this.from;
    this.from = since;
    if (fresh && motion === 'move' && hidden) this.gather(since);
    const out = !hidden || lord.anim === 'spent';
    this.sit(look, hidden, out);
    const dens = [...this.dens.values()];
    if (out) this.stand(look, lord);
    else this.at.to({ x: lord.x - court.x, z: lord.z - court.z }, dt, 1e3);
    const spent = hidden && out;
    Object.assign(body, {
      anim: spent ? 'recover' : motion === 'roar' ? 'attack' : motion === 'recover' && act === 'found' ? 'stagger' : hidden ? 'attack' : motion,
      attack: motion === 'roar' ? 'roar' : motion === 'windup' && act === 'maze' ? 'veil' : act || null,
      animTime: Math.max(0, tick - (spent ? lord.until : since)) / HZ,
      animDuration: spent ? 3 : Math.max(1, until - since) / HZ,
      hp: lord.hp,
      maxHp: lord.max,
      flash: this.struck.by(lord.hp, dt),
    });
    this.still += Math.sign(+hidden - this.still) * Math.min(Math.abs(+hidden - this.still), dt / stills);
    const left = Math.min(TAILS, Math.max(1, Math.ceil((TAILS * lord.hp) / lord.max - 1e-6))),
      state = {
        enemies: [body],
        fox: { enemyId: 1, tails: left, still: this.still, maze: dens.length ? { time: Math.max(0, tick - this.sat) / HZ, dens } : null },
        telegraphs: this.warnings(view, strokes, dens, tick),
        player: { x: look.self.x - court.x, z: look.self.z - court.z },
        boss: { phase: view.roused ? 2 : 1 },
        guard: {},
      } as never;
    drawn(this.system, state, look);
    this.tide.rise(dt);
    this.tide.calm(this.still);
    const tell = (event: object) => {
      this.system.onEvent?.(event as GameEvent, state);
      this.fires.onEvent?.(event as GameEvent, state);
    };
    if (fresh) this.begins(view, lord, tell);
    for (let n = this.tails; n > left; ) tell({ type: 'tailLost', left: --n });
    this.tails = left;
    this.land(strokes, tick, tell);
    // Those pieces count from the middle of the world.
    const there = dens.map((den) => ({ ...den, x: den.x + court.x, z: den.z + court.z }));
    drawn(this.fires, { guard: {}, fox: { maze: { dens: there } } } as unknown as Partial<SimState>, look);
    this.fly(strokes, tick, dt);
    whose.own = true;
  }
  /** She herself, wherever she is not one of many. */
  private stand({ view, tick, dt }: Look, lord: Pose) {
    const { motion, act, since, until } = view,
      { body } = this,
      { x, z } = this.at;
    this.at.to({ x: lord.x - court.x, z: lord.z - court.z }, dt, motion === 'attack' ? 30 : 13);
    const leaps = motion === 'attack' && act === 'pounce',
      part = Math.min(1, Math.max(0, (tick - since) / (until - since)));
    place(body, this.at.x, leaps ? 4 * leapHigh * part * (1 - part) : 0, this.at.z, lord.face);
    // Which way she trots, so that she looks at him over her shoulder.
    if (motion === 'move' && dt > 0) {
      body.px = body.x - ((this.at.x - x) / dt) * (1 / HZ);
      body.pz = body.z - ((this.at.z - z) / dt) * (1 / HZ);
    }
  }
  private gather(since: number) {
    this.sat = since;
    const { kit } = this.staging,
      ring = kit.marks.add('ring', kit.now, 0.9, court.x, court.z, 11);
    Object.assign(ring, { from: 3, line: 0.15, power: 0.35, cover: 0.22 });
    ring.tint.copy(COLORS.slash);
    const count = kit.plain ? 9 : 18;
    for (let i = 0; i < count; i++) {
      const angle = ((i + Math.random() * 0.4) / count) * Math.PI * 2,
        { x, z } = offset(court, angle, MAZE.out - 1.6 + Math.random() * 2.8);
      kit.sparks.burst(MIST, 3, x, 0.35, z, Math.sin(angle + 1.2), 0.1, Math.cos(angle + 1.2), pale, 1, (i % 3) * 0.05);
    }
  }
  /** Who sits where, whose leap has been announced, and who is not there any more. */
  private sit({ view, lords, strokes, tick, dt }: Look, hidden: boolean, out: boolean) {
    const here = new Set<string>();
    if (hidden)
      for (const [i, pose] of lords.entries()) {
        if (!i && out) continue;
        here.add(pose.id);
        const known = this.dens.get(pose.id),
          den: Den = known?.gone === -1 ? known : { ...{ id: 10 + Number(pose.id.slice(1)), real: !i, leaps: -1, gone: -1, by: 'leap' }, ...at(pose) };
        this.dens.set(pose.id, den);
        if (pose.anim === 'crouch') den.lane ??= strokes.find((s) => s.shape === 'lane' && distance(s, pose) < 0.5);
        const { lane } = den;
        if (!lane) Object.assign(den, at(pose));
        else {
          const to = offset(lane, lane.face, lane.reach);
          Object.assign(den, { ...at(lane), toX: to.x - court.x, toZ: to.z - court.z });
          den.leaps = tick >= lane.lands ? (tick - lane.lands) / HZ : -1;
        }
      }
    for (const [id, den] of this.dens) {
      if (here.has(id)) continue;
      if (den.gone < 0) {
        den.gone = 0;
        den.by = view.act === 'found' ? 'truth' : den.leaps >= 0 || den.real ? 'leap' : 'steel';
        if (den.by === 'steel') this.opened(den, strokes, tick);
      } else den.gone += dt;
      // She stands somewhere else by now, and there is only so much room for the others.
      if (den.real || den.gone > goes || this.dens.size > most + 1) this.dens.delete(id);
    }
  }
  /** The fire of a shadow goes for whoever has cut it open. */
  private opened({ x, z }: Den, strokes: readonly Stroke[], tick: number) {
    const { kit } = this.staging,
      from = new Vector3(x + court.x, 1.1, z + court.z);
    this.fires.onEvent?.({ type: 'shadeCut', x: from.x, z: from.z, radius: 2, duration: MAZE.burst.after } as GameEvent, {} as SimState);
    for (const s of strokes) {
      if (s.shape !== 'fan' || !s.firm || tick - s.from > 12) continue;
      const comet = kit.lights.add('comet', kit.now, 0.45, from.x, from.y, from.z, 0.22);
      comet.to.set(s.x, 0.2, s.z);
      comet.tint.copy(COLORS.hostile);
      Object.assign(comet, { power: 1.8, cover: 0.5 });
    }
  }
  /** What the Tower paints for her: a strip for each tail, and one for everybody who is about to leap. */
  private warnings({ act, motion, since }: LordView, strokes: readonly Stroke[], dens: readonly Den[], tick: number) {
    const all: Partial<TelegraphState>[] = [];
    if (act === 'lash' && motion === 'windup')
      for (const s of strokes) if (s.shape === 'lane') all.push({ ownerId: 1, facing: s.face, duration: (s.lands - since) / HZ });
    for (const { id, lane, leaps } of dens)
      if (lane && leaps < 0) all.push({ ownerId: id, time: Math.max(0, tick - lane.from) / HZ, duration: (lane.lands - lane.from) / HZ });
    return all;
  }
  private begins({ motion, act, since, until }: LordView, { x, z }: Pose, tell: (event: object) => void) {
    const { kit } = this.staging;
    if (motion === 'windup' && (act === 'fires' || act === 'maze'))
      tell({ type: 'enemyWindup', enemyId: 1, attack: act === 'maze' ? 'veil' : act, x, z, duration: (until - since) / HZ });
    if (act === 'found') tell({ type: 'foxFound', enemyId: 1, x, z });
    if (motion !== 'roar' && motion !== 'spawn') return;
    const ring = kit.marks.add('ring', kit.now, 1, x, z, 9);
    Object.assign(ring, { from: 1, line: 0.16, power: 0.7, cover: 0.22 });
    ring.tint.copy(COLORS.hostile);
    kit.sparks.burst(MIST, kit.plain ? 5 : 12, x, 0.4, z, 0, 0.3, 0, pale);
  }
  /** Says once of each stroke that its time has come, also when the frames do not hold it any more by then. */
  private land(strokes: readonly Stroke[], tick: number, tell: (event: object) => void) {
    const live = new Set(strokes.map((s) => s.id));
    for (const s of strokes) if (!this.strokes.has(s.id)) this.strokes.set(s.id, { s, told: false });
    for (const [id, known] of this.strokes) {
      const { s, told } = known,
        due = tick >= s.lands;
      if (due && !told) {
        known.told = true;
        if (tick - s.lands < 20) this.strikes(s, tell);
      }
      // One that is taken back does nothing: whoever was about to do it is gone.
      if (!live.has(id) && (due || tick < s.lands - 3)) this.strokes.delete(id);
    }
  }
  private strikes(s: Stroke, tell: (event: object) => void) {
    const { x, z, face: facing, reach, width } = s;
    if (s.run) tell({ type: 'shoot', kind: 'foxfire', x, y: 1, z });
    else if (s.shape === 'fan' && s.firm) tell({ type: 'shadeBurst', x, z, radius: reach });
    else if (s.shape === 'fan') this.lands(s);
    else if (s.firm) tell({ type: 'lash', ...offset(s, facing, -1.6), facing, length: reach + 1.6, width });
    else tell({ type: 'denLeap', x, z, facing, length: reach, width, real: false });
  }
  private lands({ x, z, reach }: Stroke) {
    const { kit } = this.staging,
      wall = kit.walls.add('crown', kit.now, 0.5, x, 0, z),
      ring = kit.marks.add('ring', kit.now, 0.5, x, z, reach);
    Object.assign(wall, { from: 0.5, to: 1.7, height: 0.9, lean: 0.45, power: 0.75, cover: 0.4 });
    wall.tint.copy(COLORS.slash);
    Object.assign(ring, { from: 0.4, line: 0.15, power: 0.9, cover: 0.22 });
    ring.tint.copy(COLORS.hostile);
    if (!kit.plain) kit.splinters.burst(CHIPS, 6, x, 0.15, z, 0, 0.6, 0, stone);
  }
  /** Her fires are where the fronts of their blows are. */
  private fly(strokes: readonly Stroke[], tick: number, dt: number) {
    const { kit } = this.staging,
      { bolts } = this;
    for (const s of strokes) {
      const at = s.run === 'on' && front(s, tick);
      if (!at) continue;
      const { x, z } = offset(at, s.face, at.reach / 2),
        { data } = bolts,
        seed = hash(s.id);
      let i = bolts.next();
      for (const n of [x, 0.85, z, 0.42, Math.sin(s.face) * 8, 0, Math.cos(s.face) * 8, seed, kit.now + seed * 9, 1, 0]) data[i++] = n;
      if (Math.random() < 14 * dt * (kit.plain ? 0.4 : 1)) kit.sparks.burst(EMBERS, 1, x, 0.85, z, 0, 0.3, 0, COLORS.hostile);
    }
    bolts.flush();
  }
  dispose() {
    for (const piece of [this.system, this.fires, this.bolts, this.tide]) piece.dispose();
  }
}
/** A place in the mist as the Tower writes it down, for somebody who has not leapt from there yet. */
function at({ x, z, face }: Pick<Pose, 'x' | 'z' | 'face'>) {
  const here = { x: x - court.x, z: z - court.z };
  return { ...here, toX: here.x, toZ: here.z, facing: face };
}
