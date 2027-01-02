import { Mesh, Vector3, type MeshStandardMaterial, type Object3D } from 'three';
import type { Strength } from '../engine/settings';
import { BLADES, TIER_SCALE } from '../game/config';
import type { Family } from '../world/build';
import type { Effect } from '../world/protocol';
import { distance, type Point } from '../world/shore';
import { FAMILY_COLORS, HOSTILE_COLOR } from './palette';
import { Pen } from './vfx/pens';
import { Pool, type Timed } from './vfx/pool';
import { RIBBON, RUNG, type RungLook } from './vfx/ribbons';
import { SOUL_DEEP } from './vfx/shading';
import { STROKE, VIOLET } from './vfx/strokes';
import type { PondContext } from './world/water';
import type { WorldBlades } from './worldBlades';
import { inkFor, shareFor } from './worldInk';
import type { WorldKit } from './worldKit';

/** So many fly at a time, and so many of those may belong to others. */
const MOST = 18;
const OTHERS = 9;
/** Souls and bolts that glow at a time. */
const HALOS = 12;
/** How each family writes, as in the Tower: a sabre sweeps, a slender sword draws a line, a heavy one comes down. Half the
 * width of its stroke, the seconds it stays, and the metres over which its front comes to that width. */
const STROKES = {
  slash: { style: STROKE.sweep, facing: 0.36, life: 0.4, front: 0.7 },
  pierce: { style: STROKE.line, facing: 0.13, life: 0.3, front: 0.4 },
  crush: { style: STROKE.fall, facing: 0.42, life: 0.5, front: 0.3 },
} as const satisfies Record<Family, object>;
/** The edge of a sword that flies, by which the eye follows it: metres behind it and ahead, half its width, and how bright. */
const EDGE = { behind: 0.95, ahead: 0.55, half: 0.062, power: 2.1 };
/** What is left of a stroke right beside him. */
const BESIDE = 0.55;
/** Pieces of the tail of a soul, and the seconds of its way it is long. */
const PIECES = 10;
const TAIL = 0.18;
const up = new Vector3(0, 1, 0);
/** Seconds that a sword is in the air on so long a way, or a bolt without one. */
export const flightOf = (family: Family | undefined, metres: number) => Math.max(0.13, metres / (family ? BLADES[family].speed : 25));
/** His own are drawn first, for there is room for so much ink and no more. */
const TURNS = [true, false] as const;

interface Flight extends Timed {
  e: Effect;
  /** It has come to its end, and whoever waits for that knows. */
  came: boolean;
  /** It was stopped on its way, and only what it has written is left. */
  lost: boolean;
  end: Point;
  /** Seconds in the air. What it has written stays a little longer. */
  flies: number;
  sway: number;
  /** How far it rises in the middle of its way. */
  curve: number;
  share: number;
  own: boolean;
  seed: number;
  family?: Family;
  blade?: Object3D;
  pen: Pen;
}

/** Souls, the bolts of wisps, and the swords of a fan with the ink they write on their way. */
export class WorldFlights {
  /** A blade of the player's own is where it was thrown. */
  arrives?: (e: Effect, now: number) => void;
  private readonly pool: Pool<Flight>;
  private readonly stock = new Map<string, Object3D[]>();
  /** The metals of a flying sword, as they glow on a rival's. */
  private readonly hot = new Map<MeshStandardMaterial, MeshStandardMaterial>();
  private readonly spot = new Vector3();
  private readonly way = new Vector3();
  private readonly tip = new Vector3();
  private readonly heel = new Vector3();
  private readonly rung = new Float64Array(RUNG.floats);
  private readonly tail = { style: RIBBON.soul, seed: 0, tint: SOUL_DEEP.clone(), fades: SOUL_DEEP.clone(), strength: 1 } satisfies RungLook;

  constructor(
    private readonly ctx: Pick<PondContext, 'assets' | 'camera' | 'scene'>,
    private readonly kit: Pick<WorldKit, 'clear' | 'lights' | 'ribbons' | 'strokes'>,
    private readonly blades: Pick<WorldBlades, 'track'>,
  ) {
    const none: Effect = { type: 'cast', x: 0, z: 0 };
    this.pool = new Pool(MOST, () => {
      const pen = new Pen(kit.clear, { ...STROKES.slash, tint: FAMILY_COLORS.slash.clone(), fades: FAMILY_COLORS.slash.clone(), strength: 1, seed: 0 }, BESIDE),
        flight: Flight = { born: 0, life: 1, flies: 1, came: false, lost: false, e: none, end: none, sway: 0, curve: 0, share: 1, own: true, seed: 0, pen },
        { veil } = pen.look;
      // Of what others write there is less ink as well, not only less light.
      pen.look.veil = (rung) => {
        veil!(rung);
        rung[RUNG.ink] *= flight.share;
      };
      return flight;
    });
  }

  /** Lets something fly. Whose it is has been said before, see vfx/pool.ts. `seconds`: until it has to be there. */
  launch(e: Effect, now: number, allies?: Strength, seconds?: number) {
    if (!e.to) return;
    const own = !e.remote || !!e.hostile;
    if (!own && this.others(now) >= OTHERS) return;
    const family = e.type === 'cast' ? e.family : undefined,
      long = distance(e, e.to),
      flies = seconds ?? (e.type === 'soul' ? 0.55 : flightOf(family, long)),
      stroke = family && STROKES[family],
      f = this.pool.take(now, flies + (stroke ? stroke.life : 0));
    if (f.blade) this.release(f);
    Object.assign(f, { e, came: false, lost: false, end: e.to, flies, family, own, share: shareFor(e, allies), seed: Math.random() });
    f.sway = (family === 'pierce' ? -0.6 : family === 'crush' ? 0.68 : 0.32) * Math.min(1, long * 0.42);
    f.curve = e.type === 'soul' ? 1.1 : 0.4;
    if (!stroke) return;
    const { look } = f.pen;
    look.tint.copy(inkFor(e));
    look.fades!.copy(e.hostile || family !== 'pierce' ? look.tint : VIOLET);
    look.seed = f.seed;
    Object.assign(look, stroke);
    look.facing *= TIER_SCALE[this.tier(e)] / TIER_SCALE[1];
    f.pen.begin(Math.max(1, long * 1.08));
    // The two that circle him are in his hand already. Of others only the one that flies is seen.
    if (e.remote && this.pool.items.includes(f)) f.blade = this.sword(e);
  }

  /** It does not get there. */
  stop(e: Effect) {
    const f = this.pool.items.find((x) => x.e === e);
    if (!f || f.came) return;
    f.lost = true;
    if (f.blade) this.release(f);
  }

  /** Once a frame. */
  draw(now: number) {
    let halos = 0;
    for (const own of TURNS)
      for (const f of this.pool.items) {
        if (f.own !== own) continue;
        if (now >= f.born + f.life) {
          if (f.blade) this.release(f);
          continue;
        }
        const t = (now - f.born) / f.flies;
        if (f.family) this.sweep(f, t, now);
        else if (t < 1 && halos++ < HALOS) this.glow(f, t);
      }
  }

  clear() {
    for (const f of this.pool.items) {
      if (f.blade) this.release(f);
      f.born = -1e6;
    }
  }

  /** A sword on its way, and what it has written. */
  private sweep(f: Flight, t: number, now: number) {
    const { pen } = f;
    if (f.lost) return pen.draw(this.kit.strokes, now, this.ctx.camera.position);
    if (t >= 1 && f.blade) this.release(f);
    if (t >= 1 && !f.came) {
      f.came = true;
      // One that flies ahead of the word of the region has not struck before that word is there.
      if (!f.e.remote && !f.e.hostile && !f.e.told) this.arrives?.(f.e, now);
    }
    this.at(f, Math.min(1, t));
    if (t < 1) {
      const { e, end, sway, curve } = f,
        dx = end.x - e.x,
        dz = end.z - e.z,
        span = Math.max(0.1, Math.hypot(dx, dz)),
        slope = Math.PI * Math.cos(Math.PI * t);
      this.way.set(dx + (dz / span) * sway * slope, 0.21 + slope * curve, dz - (dx / span) * sway * slope).normalize();
      if (f.blade) {
        f.blade.position.copy(this.spot);
        f.blade.quaternion.setFromUnitVectors(up, this.way);
      } else if (!e.remote && f.family) this.blades.track(f.family, this.spot, this.way);
      // What goes first is the brightest of it, and it is narrow. He has let go of it before there is anything behind it.
      const { heel, tip, kit } = this,
        since = Math.min(1, (t * f.flies) / 0.05);
      heel.copy(this.spot).addScaledVector(this.way, -EDGE.behind * since);
      tip.copy(this.spot).addScaledVector(this.way, EDGE.ahead);
      kit.lights.line(heel, tip, EDGE.half * (f.family === 'crush' ? 1.35 : 1), pen.look.tint, EDGE.power * f.share * (0.45 + 0.55 * kit.clear.calm), 0.3, 0.35);
    }
    if (now - f.born < f.flies + 1 / 30) pen.trail.record(now, this.spot, this.spot);
    pen.look.strength = f.share * (0.48 + 0.52 * this.kit.clear.calm);
    pen.draw(this.kit.strokes, now, this.ctx.camera.position);
  }

  /** A soul or a bolt, and the light behind it. */
  private glow(f: Flight, t: number) {
    const { e, end } = f,
      { ribbons, lights } = this.kit,
      soul = e.type === 'soul',
      span = Math.max(0.1, distance(e, end)),
      x = (end.z - e.z) / span,
      z = (end.x - e.x) / span,
      { rung: at, tail } = this;
    if (!ribbons.fits(PIECES + 3)) return;
    tail.tint.copy(inkFor(e));
    tail.fades.copy(soul ? SOUL_DEEP : tail.tint);
    tail.seed = f.seed;
    tail.strength = f.share;
    for (let i = 0; i <= PIECES; i++) {
      const age = i / PIECES,
        s = Math.max(0, t - age * Math.min(1, TAIL / f.flies)),
        width = (1 - age) * (soul ? 0.14 : 0.095),
        { spot } = this;
      this.at(f, s);
      at[1] = spot.x - x * width;
      at[2] = spot.y - width;
      at[3] = spot.z + z * width;
      at[4] = spot.x + x * width;
      at[5] = spot.y + width;
      at[6] = spot.z - z * width;
      at[RUNG.age] = age;
      at[RUNG.along] = s * span;
      if (!i) ribbons.pinch(at);
      ribbons.rung(at, tail);
    }
    ribbons.pinch(at);
    this.at(f, t);
    lights.draw('halo', this.spot, 0.33, 0, tail.tint, 1.2, 0.3, 0.4);
  }

  /** Where it is at this share of its way: it swings out to one side and rises a little. */
  private at({ e, end, sway, curve }: Flight, s: number) {
    const dx = end.x - e.x,
      dz = end.z - e.z,
      span = Math.max(0.1, Math.hypot(dx, dz)),
      bend = Math.sin(Math.PI * s);
    this.spot.set(e.x + dx * s + (dz / span) * sway * bend, 1 + 0.21 * s + bend * curve, e.z + dz * s - (dx / span) * sway * bend);
  }

  private others(now: number) {
    let count = 0;
    for (const f of this.pool.items) if (!f.own && now < f.born + f.flies) count++;
    return count;
  }

  private tier({ amount }: Effect) {
    return Math.min(3, Math.max(1, amount ?? 1)) as 1 | 2 | 3;
  }
  private sword(e: Effect) {
    const model = 'blade_' + e.family + '_' + this.tier(e),
      name = e.hostile ? model + '_rival' : model;
    let blade = this.stock.get(name)?.pop();
    if (!blade) {
      blade = this.ctx.assets.node('blades', model).clone();
      if (e.hostile) blade.traverse((part) => part instanceof Mesh && (part.material = this.heated(part.material as MeshStandardMaterial)));
    }
    this.ctx.scene.add(blade);
    blade.name = name;
    return blade;
  }
  private heated(steel: MeshStandardMaterial) {
    let hot = this.hot.get(steel);
    if (!hot) {
      this.hot.set(steel, (hot = steel.clone()));
      // The very colour that the player's setting changes, not a copy of it.
      hot.emissive = HOSTILE_COLOR;
      hot.emissiveIntensity = 1.6;
    }
    return hot;
  }
  private release(f: Flight) {
    const blade = f.blade!;
    blade.removeFromParent();
    f.blade = undefined;
    const stock = this.stock.get(blade.name) ?? [];
    stock.push(blade);
    this.stock.set(blade.name, stock);
  }

  dispose() {
    this.clear();
    this.stock.clear();
    for (const metal of this.hot.values()) metal.dispose();
    this.hot.clear();
  }
}
