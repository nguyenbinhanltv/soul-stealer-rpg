/** Everything the individual effects draw with, opened once and shared by all of them. */
import { Color, Vector2, type IUniform } from 'three';
import { MAX_BLADES, RIVAL } from '../../game/config';
import type { BladeState } from '../../game/types';
import type { FrameInfo, RenderContext, SceneSystem } from '../contracts';
import { Arcs } from './arcs';
import { BladePoses } from './blades';
import { Clock } from './clock';
import { Debris, Scraps } from './debris';
import { Glints } from './glints';
import { Marks } from './marks';
import { Phantoms } from './phantoms';
import { Ribbons } from './ribbons';
import { Seals } from './seals';
import { Shards } from './shards';
import { Sparks } from './sparks';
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
  readonly sparks: Sparks;
  readonly shards: Shards;
  /** Blocks of stone, and scraps of paper. */
  readonly rubble: Shards;
  readonly scraps: Scraps;
  readonly debris: Debris;
  readonly blades: BladePoses;
  /** Those of the ronin's reflection. */
  readonly fangs: BladePoses;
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
  return {
    ctx,
    clock: new Clock(),
    uniforms,
    arcs: new Arcs(ctx, uniforms),
    walls: new Walls(ctx, uniforms),
    marks: new Marks(ctx, uniforms),
    glints: new Glints(ctx, uniforms),
    seals: new Seals(ctx, uniforms),
    phantoms: new Phantoms(ctx, uniforms),
    ribbons: new Ribbons(ctx, uniforms),
    sparks: new Sparks(ctx, uniforms),
    shards: new Shards(ctx, uniforms),
    rubble: new Shards(ctx, uniforms, ctx.assets.parts('props', 'rubble')[0].geometry.clone()),
    scraps: new Scraps(ctx, uniforms),
    debris: new Debris(ctx, uniforms),
    blades: new BladePoses(ctx.assets, ctx.stages.own, MAX_BLADES),
    fangs: new BladePoses(ctx.assets, ctx.stages.rival, RIVAL.blades[1]),
  };
}

const NONE: readonly BladeState[] = [];

/** Longer than anything here lives, so a new run starts with clear air. */
const LEFTOVERS = 8;

/** Runs before every other effect: moves the clock and the shared uniforms. */
export function createOpening(kit: Kit): SceneSystem {
  const { ctx, clock, uniforms, sparks, shards, rubble, scraps, debris, blades, fangs } = kit;
  const { palette } = ctx.env;
  const pixels = new Vector2();
  const particles = [sparks, shards, rubble, scraps, debris];
  return {
    name: 'vfx.open',
    onEvent(event) {
      if (event.type === 'runStart') clock.skip(LEFTOVERS);
    },
    update(frame: FrameInfo, sim) {
      clock.advance(frame);
      uniforms.uNow.value = clock.now;
      ctx.renderer.getDrawingBufferSize(pixels);
      uniforms.uPixel.value = (2 * Math.tan((ctx.camera.fov * Math.PI) / 360)) / Math.max(1, pixels.y);
      // The light a plain diffuse surface would get, as three computes it.
      (uniforms.uKey.value as Color).copy(palette.key).multiplyScalar(palette.keyIntensity / Math.PI);
      (uniforms.uHemi.value as Color).copy(palette.hemiSky).multiplyScalar(palette.hemiIntensity);
      for (const stream of particles) stream.setTime(clock.now);
      blades.update(sim.blades, frame.alpha);
      fangs.update(sim.rival?.blades ?? NONE, frame.foeAlpha);
    },
    dispose() {},
  };
}

/** Runs after every other effect: hands what they wrote to the graphics card. */
export function createClosing(kit: Kit): SceneSystem {
  const { clock, arcs, walls, marks, glints, seals, phantoms, ribbons, sparks, shards, rubble, scraps, debris } = kit;
  const pools = [arcs, walls, marks, glints, seals, phantoms];
  const streams = [ribbons, sparks, shards, rubble, scraps, debris];
  return {
    name: 'vfx.close',
    update() {
      for (const pool of pools) pool.flush(clock.now);
      for (const stream of streams) stream.flush();
    },
    dispose() {
      for (const batch of [...pools, ...streams]) batch.dispose();
    },
  };
}
