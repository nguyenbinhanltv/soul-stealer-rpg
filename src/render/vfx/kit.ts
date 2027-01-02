/** Everything the individual effects draw with, opened once and shared by all of them. */
import { Color, Vector2, type IUniform } from 'three';
import { MAX_BLADES, RIVAL } from '../../game/config';
import type { BladeState } from '../../game/types';
import type { FrameInfo, RenderContext, SceneSystem } from '../contracts';
import { Arcs } from './arcs';
import { BladePoses } from './blades';
import { readBrush, type Brush } from './brush';
import { Clear } from './clear';
import { Clock } from './clock';
import { Debris, Scraps } from './debris';
import { Glints } from './glints';
import { Inks } from './inks';
import { createDeep, type Deep } from './layered';
import { Marks } from './marks';
import { Phantoms } from './phantoms';
import { Ribbons } from './ribbons';
import { Seals } from './seals';
import { Shards } from './shards';
import { ORDER } from './shading';
import { Sparks } from './sparks';
import { Stamps } from './stamps';
import { Strokes } from './strokes';
import { Walls } from './walls';

export interface Kit {
  readonly ctx: RenderContext;
  readonly clock: Clock;
  /** Shared by reference with every effect material. */
  readonly uniforms: Record<string, IUniform>;
  readonly arcs: Arcs;
  readonly walls: Walls;
  readonly marks: Marks;
  readonly glints: Glints;
  readonly seals: Seals;
  readonly phantoms: Phantoms;
  readonly ribbons: Ribbons;
  /** Everything in ink: the picture its marks come from, strokes in the air, single pictures, and what they may not hide. */
  readonly brush: Brush;
  readonly strokes: Strokes;
  /** The same over the warnings, for a blow that wipes its own away as it goes. */
  readonly spent: Strokes;
  readonly inks: Inks;
  readonly stamps: Stamps;
  readonly clear: Clear;
  readonly sparks: Sparks;
  readonly shards: Shards;
  /** Blocks of stone, and scraps of paper. */
  readonly rubble: Shards;
  readonly scraps: Scraps;
  readonly debris: Debris;
  readonly blades: BladePoses;
  /** Those of the ronin's reflection. */
  readonly fangs: BladePoses;
  /** What his own blows and skills are drawn with, if they are drawn in layers. */
  readonly deep?: Deep;
}

export function createKit(ctx: RenderContext): Kit {
  const { env } = ctx;
  const uniforms: Record<string, IUniform> = {
    ...env.uniforms,
    /** Simulated seconds. `uTime` keeps running during pause; this does not. */
    uNow: { value: 0 },
    /** Size of one pixel at a distance of one metre. */
    uPixel: { value: 0.001 },
    uKey: { value: new Color() },
    uKeyDir: { value: env.palette.keyDirection },
    uHemi: { value: new Color() },
  };
  const brush = readBrush(ctx.assets);
  const kit: Kit = {
    ctx,
    clock: new Clock(),
    uniforms,
    brush,
    arcs: new Arcs(ctx, uniforms),
    walls: new Walls(ctx, uniforms),
    marks: new Marks(ctx, uniforms),
    glints: new Glints(ctx, uniforms),
    seals: new Seals(ctx, uniforms),
    phantoms: new Phantoms(ctx, uniforms),
    ribbons: new Ribbons(ctx, uniforms),
    strokes: new Strokes(ctx, uniforms, brush),
    // All of its ink on snow as well, or the red below comes through and makes raspberry of it.
    spent: new Strokes(ctx, { ...uniforms, uSnow: { value: new Vector2() } }, brush, ORDER.spent, 400),
    inks: new Inks(ctx, uniforms, brush),
    stamps: new Stamps(),
    clear: new Clear(),
    sparks: new Sparks(ctx, uniforms),
    shards: new Shards(ctx, uniforms),
    rubble: new Shards(ctx, uniforms, ctx.assets.parts('props', 'rubble')[0].geometry.clone()),
    scraps: new Scraps(ctx, uniforms),
    debris: new Debris(ctx, uniforms),
    blades: new BladePoses(ctx.assets, ctx.stages.own, MAX_BLADES),
    fangs: new BladePoses(ctx.assets, ctx.stages.rival, RIVAL.blades[1]),
  };
  return ctx.lens ? { ...kit, deep: createDeep(ctx, kit) } : kit;
}

const NONE: readonly BladeState[] = [];

/** Longer than anything here lives, so a new run starts with clear air. */
const LEFTOVERS = 8;

/** Runs before every other effect: moves the clock and the shared uniforms. */
export function createOpening(kit: Kit): SceneSystem {
  const { ctx, clear, clock, deep, stamps, uniforms, sparks, shards, rubble, scraps, debris, blades, fangs } = kit;
  const { palette } = ctx.env;
  const pixels = new Vector2();
  const heavy = deep?.heavy;
  const particles = [sparks, shards, rubble, scraps, debris, ...(heavy ? [heavy] : []), ...(deep?.carved ? [deep.carved] : [])];
  return {
    name: 'vfx.open',
    onEvent(event, sim) {
      if (event.type === 'runStart') clock.skip(LEFTOVERS);
      else if (event.type === 'hit') blades.credit(event, sim.blades);
    },
    update(frame: FrameInfo, sim) {
      clock.advance(frame);
      uniforms.uNow.value = clock.now;
      if (ctx.lens) ctx.lens.now = clock.now;
      deep?.depth.feet(ctx.anchors.root.x, ctx.anchors.root.z);
      // Before the title stands no time passes, and nothing may be fetched that it does not need.
      heavy?.wear(sim.calling === 'fist', frame.time > 0);
      deep?.carved?.wear(sim.calling === 'seal', frame.time > 0);
      ctx.renderer.getDrawingBufferSize(pixels);
      uniforms.uPixel.value = (2 * Math.tan((ctx.camera.fov * Math.PI) / 360)) / Math.max(1, pixels.y);
      // The light a plain diffuse surface would get, as three computes it.
      (uniforms.uKey.value as Color).copy(palette.key).multiplyScalar(palette.keyIntensity / Math.PI);
      (uniforms.uHemi.value as Color).copy(palette.hemiSky).multiplyScalar(palette.hemiIntensity);
      for (const stream of particles) stream.setTime(clock.now);
      blades.update(sim.blades, frame.alpha);
      fangs.update(sim.rival?.blades ?? NONE, frame.foeAlpha);
      stamps.still = ctx.env.glareScale === 0;
      clear.update(clock.dt, frame.foeAlpha, sim, ctx.camera, ctx.anchors.root);
    },
    dispose() {},
  };
}

/** Runs after every other effect: hands what they wrote to the graphics card. */
export function createClosing(kit: Kit): SceneSystem {
  const { clear, clock, ctx, deep, stamps, arcs, walls, marks, glints, seals, phantoms, ribbons, strokes, spent, inks, sparks, shards, rubble, scraps, debris } = kit;
  const pools = [arcs, walls, marks, glints, seals, phantoms, ...(deep ? [deep.arcs, deep.walls, deep.marks, deep.glints, deep.seals] : [])];
  const streams = [ribbons, strokes, spent, inks, sparks, shards, rubble, scraps, debris, ...(deep?.heavy ? [deep.heavy] : []), ...(deep?.carved ? [deep.carved] : [])];
  return {
    name: 'vfx.close',
    update() {
      stamps.draw(inks, clear, ctx.camera, clock.now);
      for (const pool of pools) pool.flush(clock.now);
      for (const stream of streams) stream.flush();
    },
    dispose() {
      for (const batch of [...pools, ...streams]) batch.dispose();
    },
  };
}
