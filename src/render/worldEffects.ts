import { Color, Mesh, type MeshStandardMaterial, Vector3, type Object3D } from 'three';
import type { Strength } from '../engine/settings';
import type { TelegraphState } from '../game/types';
import { WorldInk, inkFor, shareFor } from './worldInk';
import { BLADES, SLASH } from '../game/config';
import type { Effect } from '../world/protocol';
import { array, moves } from '../world/callings';
import { combos } from '../world/moves';
import { distance, toward, type Point } from '../world/shore';
import { Arcs } from './vfx/arcs';
import { Glints } from './vfx/glints';
import { Marks } from './vfx/marks';
import { RIBBON, Ribbons, RUNG } from './vfx/ribbons';
import { HOSTILE_COLOR } from './palette';
import { COLORS, INK, SOUL_DEEP } from './vfx/shading';
import { Sparks, type SparkRecipe } from './vfx/sparks';
import { shapeSwing, SWINGS } from './vfx/swings';
import type { PondContext } from './world/water';
import type { WorldBlades } from './worldBlades';
import { ascend, WorldFists, type Stance } from './worldFists';
import { WorldSeals } from './worldSeals';
import { InkStroke } from './worldStroke';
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
const ash: SparkRecipe = { ...residue, kind: 'mote', gravity: -0.8, size: [0.01, 0.03], glow: 0.32 };
const up = new Vector3(0, 1, 0);
/** How far a cut is drawn. The line to `to` is as long as the blow of the one who strikes. */
const reachOf = (e: Point, to: Point) => (SLASH.range * distance(e, to)) / (moves.sword.reach - 0.2);
type Flight = {
  e: Effect;
  end: Point;
  life: number;
  born: number;
  sway: number;
  seed: number;
  blade?: Object3D;
};

/** Only confirmed events can put a hit, a soul or a flying sword on the field. */
export class WorldEffects {
  private readonly arcs: Arcs;
  private readonly lights: Glints;
  private readonly sparks: Sparks;
  private readonly ribbons: Ribbons;
  private readonly tracks: WorldTracks;
  private readonly marks: Marks;
  private readonly fists: WorldFists;
  private readonly seals: WorldSeals;
  private readonly body = new Vector3();
  private readonly dir = new Vector3();
  private readonly rung = new Float64Array(RUNG.floats);
  private readonly flights: Flight[] = [];
  private readonly stock = new Map<string, Object3D[]>();
  /** The metals of a flying sword, as they glow on a rival's. */
  private readonly hot = new Map<MeshStandardMaterial, MeshStandardMaterial>();
  private readonly uniforms = {
    uNow: { value: 0 },
    uPixel: { value: 0.001 },
    uKey: { value: new Color() },
    uHemi: { value: new Color() },
  };
  private now = 0;
  /** Whether his own finishing cut leaves a stroke of ink. */
  pure = false;
  private readonly stroke: InkStroke;
  private ink?: WorldInk;
  private mode?: Strength;
  setField(mode?: Strength) {
    if (mode === this.mode) return;
    this.mode = mode;
    this.fists.field = this.seals.field = !!mode;
    if (mode) this.ink ??= new WorldInk(this.ctx, { ...this.ctx.env.uniforms, ...this.uniforms });
    else {
      this.ink?.dispose();
      this.ink = undefined;
    }
  }
  constructor(
    private readonly ctx: PondContext,
    private readonly light: { readonly flash: number },
    private readonly blades: WorldBlades,
  ) {
    const uniforms = { ...ctx.env.uniforms, ...this.uniforms };
    this.arcs = new Arcs(ctx, uniforms);
    this.lights = new Glints(ctx, uniforms);
    this.sparks = new Sparks(ctx, uniforms);
    this.ribbons = new Ribbons(ctx, uniforms);
    this.tracks = new WorldTracks(ctx.scene);
    this.marks = new Marks(ctx, uniforms);
    this.fists = new WorldFists(this.arcs, this.lights, this.sparks, this.marks, light);
    this.seals = new WorldSeals(this.arcs, this.lights, this.sparks, this.marks, light);
    this.stroke = new InkStroke(ctx.scene);
  }
  clear() {
    for (const f of this.flights) this.release(f);
    this.flights.length = 0;
    this.seals.clear();
    this.ink?.reset();
    this.now += 2;
    this.sparks.setTime(this.now);
    this.tracks.clear();
  }
  hoof(at: Point, facing: number, side: number, winter: boolean) {
    this.tracks.step(at, facing, side, winter, this.now);
  }
  private sword(e: Effect) {
    const model = 'blade_' + e.family + '_' + Math.min(3, Math.max(1, e.amount ?? 1)),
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
  private release({ blade }: Flight) {
    if (!blade) return;
    blade.removeFromParent();
    const stock = this.stock.get(blade.name) ?? [];
    if (stock.length < 4) stock.push(blade);
    this.stock.set(blade.name, stock);
  }
  receive(events: Effect[], self: Point) {
    // A crowded gate still leaves the nearest strikes at full fidelity.
    let cuts = 0,
      bursts = 0;
    // A circle strikes everybody inside on the same beat.
    const beats = events.filter((e) => e.type === 'pulse');
    for (const e of events) {
      const d = distance(e, self);
      if (d > 19 || (e.remote && e.type === 'soul')) continue;
      const close = d < 4,
        visibility = shareFor(e, this.mode);
      if (!visibility) continue;
      this.ink?.hit(e, this.now);
      const fist = e.by === 'fist',
        seal = e.by === 'seal';
      if (e.type === 'ascend') ascend(e, this.now, visibility, { lights: this.lights, marks: this.marks, sparks: this.sparks, flash: this.light.flash });
      if (e.type === 'rush') this.fists.rush(e, this.now, visibility);
      if (e.type === 'palm') this.fists.palm(e, this.now, visibility);
      if (e.type === 'pulse') this.seals.pulse(e, this.now, visibility);
      if (e.type === 'fade') this.seals.fade(e, this.now, visibility);
      if (e.type === 'cast' && seal) this.seals.place(e, this.now, visibility);
      if (e.type === 'swing' && e.by && !e.hostile && cuts++ < 6) this[fist ? 'fists' : 'seals'].strike(e, this.now, visibility);
      else if (e.type === 'swing' && e.to && (!e.by || e.hostile) && cuts++ < 6) {
        const combo = e.amount === 3 ? 2 : e.amount === 2 ? 1 : 0;
        const swing = SWINGS[combo],
          { seconds, lands } = combos.sword[combo];
        const arc = this.arcs.add(
          this.now - seconds * (lands - swing.start),
          seconds * swing.travel,
          combo === 2 ? 0.26 : 0.21,
        );
        shapeSwing(arc, combo, reachOf(e, e.to), SLASH.halfAngle);
        if (e.form === 'wide') Object.assign(arc, { roll: -0.03, from: -1.62, to: 3.95 });
        arc.at.set(e.x, 1.08, e.z);
        arc.facing = toward(e, e.to);
        arc.tint.copy(this.mode || e.hostile ? inkFor(e) : COLORS.soul);
        arc.power *= visibility * (d < 0.85 ? 1 : close ? 0.62 : 0.35) * (0.55 + 0.45 * this.light.flash);
      }
      // It is the trace of a blade. Fists and brushes have a finish of their own.
      if (this.pure && !e.remote && !e.by && e.type === 'swing' && e.amount === 3 && e.to)
        this.stroke.cut(e, toward(e, e.to), this.now, reachOf(e, e.to), e.form === 'wide');
      if (e.to && !(seal && e.type === 'cast') && (e.type === 'soul' || e.type === 'cast' || e.type === 'bolt') && this.flights.length < (e.remote ? 9 : 18)) {
        const launch = e.type === 'cast' && e.family;
        const speed = launch ? BLADES[launch].speed : 25;
        this.flights.push({
          e,
          end: e.to,
          life: e.type === 'soul' ? 0.55 : Math.max(0.13, distance(e, e.to) / speed),
          born: this.now,
          sway: launch === 'pierce' ? -0.6 : launch === 'crush' ? 0.68 : 0.32,
          seed: Math.random(),
          blade: launch && e.remote ? this.sword(e) : undefined,
        });
      }
      if (e.type === 'hit' || e.type === 'death' || e.type === 'parry' || e.type === 'heal' || e.type === 'fall') {
        if (bursts++ > 8) continue;
        const parry = e.type === 'parry',
          gone = e.type === 'death',
          hit = e.type === 'hit';
        const tint = this.mode || e.hostile ? inkFor(e) : hit ? (e.hurt ? COLORS.hostile : COLORS.slash) : COLORS.soul;
        if (this.light.flash) {
          const light = this.lights.add(
            parry && !e.by ? 'star' : 'halo',
            this.now,
            parry ? 0.34 : 0.19,
            e.x,
            1.04,
            e.z,
            parry ? 1.75 : gone ? 0.93 : 0.45,
          );
          light.tint.copy(tint);
          light.power = (parry ? (e.by ? 0.7 : 2.8) : 1.35) * this.light.flash * (close ? 1 : 0.55) * visibility;
          light.turn = 0.56;
          this.sparks.burst(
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
          this.sparks.burst(residue, 7, e.x, 0.54, e.z, 0, 1, 0, INK, 1, 0, 0.15);
          this.sparks.burst(ash, 12, e.x, 0.47, e.z, 0, 1, 0, COLORS.soul, 1, 0.12, 0.26);
        }
        if (fist && parry) this.fists.block(e, this.now, visibility);
        if (fist && e.type === 'heal' && !e.remote) this.fists.mend(e, this.now);
        if (seal && parry) this.seals.block(e, this.now, visibility);
        if (seal && e.type === 'heal' && !e.remote) this.seals.mend(e, this.now);
        if (hit && !e.hurt)
          for (const pulse of beats)
            if (distance(pulse, e) <= array.radius + 0.4) this.seals.touch(e, pulse.family!, this.now, visibility);
        if (!e.remote && !e.by && (parry || e.type === 'heal')) {
          const ring = this.lights.add('ring', this.now, 0.35, e.x, 1.1, e.z, parry ? 1.18 : 0.65);
          ring.tint.copy(tint);
          ring.line = 0.06;
          ring.stroke = 1;
        }
      }
    }
  }
  private trail(f: Flight, t: number) {
    const { e, end, blade } = f;
    const steel = e.type === 'cast' && !!e.family;
    const dx = end.x - e.x,
      dz = end.z - e.z,
      span = Math.max(0.1, Math.hypot(dx, dz));
    const soul = e.type === 'soul',
      tint = this.mode || e.hostile ? inkFor(e) : e.type === 'bolt' ? COLORS.hostile : COLORS.soul;
    const at = this.rung,
      curve = soul ? 1.1 : 0.4;
    const side = f.sway * Math.min(1, span * 0.42);
    const look = {
      style: steel ? RIBBON.steel : RIBBON.soul,
      seed: f.seed,
      tint,
      fades: soul ? SOUL_DEEP : tint,
      strength: e.hostile ? 1 : e.remote ? (this.mode ? shareFor(e, this.mode) : 0.4) : steel ? 1.4 : 1,
    };
    const segments = 10;
    const brush = steel && this.ink && (!e.remote || e.hostile);
    const ribbons = brush && this.ink ? this.ink.trail(look) : this.ribbons;
    if (!ribbons.fits(segments + 3)) return;
    for (let i = 0; i <= segments; i++) {
      const age = i / segments,
        s = Math.max(0, t - age * Math.min(1, 0.18 / f.life));
      const bend = Math.sin(Math.PI * s);
      const x = e.x + dx * s + (dz / span) * side * bend,
        z = e.z + dz * s - (dx / span) * side * bend;
      const y = 1 + 0.21 * s + bend * curve;
      const width = (1 - age) * (soul ? 0.14 : 0.095);
      if (!i) {
        this.body.set(x, y, z);
        if (steel) {
          const slope = Math.PI * Math.cos(Math.PI * s);
          this.dir.set(dx + (dz / span) * side * slope, 0.21 + slope * curve, dz - (dx / span) * side * slope).normalize();
          if (blade) {
            blade.position.copy(this.body);
            blade.quaternion.setFromUnitVectors(up, this.dir);
          } else if (e.family) this.blades.track(e.family, this.body, this.dir);
        }
      }
      at[1] = x - (dz / span) * width;
      at[2] = y - width;
      at[3] = z + (dx / span) * width;
      at[4] = x + (dz / span) * width;
      at[5] = y + width;
      at[6] = z - (dx / span) * width;
      at[RUNG.age] = age;
      at[RUNG.along] = s * span;
      if (brush) {
        at[RUNG.ink] = 1 - age;
        this.ink?.clear.veil(at, 0.55);
      }
      if (!i) ribbons.pinch(at);
      ribbons.rung(at, look);
    }
    ribbons.pinch(at);
    if (!steel) this.lights.draw('halo', this.body, 0.33, 0, tint, 1.2, 0.3, 0.4);
  }
  /** Metres around him in which a warning ends the stroke of ink. */
  get inked() {
    return this.stroke.reach + 0.2;
  }
  /** The fighter's own waiting blow, asked for on every frame before draw(). */
  stance(stance: Stance) {
    this.fists.stance(stance, this.now);
  }
  /** Trấn Lộ of an array master, asked for on every frame before draw(). */
  held(ward: Point) {
    this.seals.held(ward, this.now);
  }
  /** Keep the finishing stroke out of warnings, even when the trial ink is off. */
  draw(dt: number, player: Point, fields: readonly TelegraphState[], danger: boolean, warned = false) {
    const { camera, renderer, env } = this.ctx;
    const u = this.uniforms;
    this.now += dt;
    u.uNow.value = this.now;
    u.uPixel.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / Math.max(1, renderer.domElement.height);
    u.uKey.value.copy(env.palette.key).multiplyScalar(env.palette.keyIntensity / Math.PI);
    u.uHemi.value.copy(env.palette.hemiSky).multiplyScalar(env.palette.hemiIntensity);
    this.sparks.setTime(this.now);
    this.ink?.begin(dt, this.now, player, fields, danger);
    let halos = 0;
    for (let i = this.flights.length - 1; i >= 0; i--) {
      const f = this.flights[i],
        t = (this.now - f.born) / f.life;
      if (t >= 1) {
        this.release(f);
        this.flights.splice(i, 1);
      } else if (f.e.type === 'cast' || halos++ < 12) this.trail(f, t);
    }
    this.seals.draw(this.now);
    this.arcs.flush(this.now);
    this.lights.flush(this.now);
    this.marks.flush(this.now);
    this.ribbons.flush();
    this.ink?.flush();
    this.sparks.flush();
    this.tracks.draw(this.now);
    this.stroke.draw(this.now, camera.position, warned);
  }
  dispose() {
    this.clear();
    this.stock.clear();
    for (const metal of this.hot.values()) metal.dispose();
    this.hot.clear();
    this.sparks.dispose();
    this.arcs.dispose();
    this.lights.dispose();
    this.marks.dispose();
    this.ribbons.dispose();
    this.ink?.dispose();
    this.tracks.dispose();
    this.stroke.dispose();
  }
}
