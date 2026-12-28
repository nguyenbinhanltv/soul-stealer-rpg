import { Vector3, type IUniform } from 'three';
import type { Strength } from '../engine/settings';
import type { TelegraphState } from '../game/types';
import type { Effect } from '../world/protocol';
import type { Point } from '../world/shore';
import { FAMILY_COLORS, HOSTILE_COLOR, SLASH_COLOR, SOUL_COLOR } from './palette';
import { readBrush } from './vfx/brush';
import { Clear, threatens } from './vfx/clear';
import { Inks, newPrint } from './vfx/inks';
import { STROKE, Strokes } from './vfx/strokes';
import type { PondContext } from './world/water';

/** What a rival does is hot. What lands on one is the end of a blow from the own side, and as cold as that. */
export function inkFor(e: Effect) {
  const theirs = e.hostile ? e.type !== 'hit' && e.type !== 'fall' : e.hurt || e.type === 'bolt';
  if (theirs) return HOSTILE_COLOR;
  return e.family ? FAMILY_COLORS[e.family] : e.type === 'hit' ? SLASH_COLOR : SOUL_COLOR;
}

/** An unset preference means this region is still using the original effects. */
export function shareFor(e: Effect, mode?: Strength) {
  if (!e.remote || e.hostile) return 1;
  if (!mode || mode === 'full') return 0.32;
  if (e.by === 'seal' && (e.type === 'cast' || e.type === 'pulse' || e.type === 'fade')) return 0.28;
  return mode === 'soft' ? 0.16 : 0;
}

const duration = 0.22;
/** Two instanced layers from the original brush. No stamp or stroke can land before its confirmation. */
export class WorldInk {
  private readonly stamps: Inks;
  readonly strokes: Strokes;
  readonly clear = new Clear();
  private readonly print = newPrint('spray');
  private readonly root = new Vector3();
  private readonly hits: { e: Effect; born: number }[] = [];
  constructor(ctx: PondContext, uniforms: Record<string, IUniform>) {
    const brush = readBrush(ctx.assets);
    this.strokes = new Strokes(ctx, uniforms, brush);
    this.stamps = new Inks(ctx, uniforms, brush);
  }
  hit(e: Effect, born: number) {
    if (!e.remote && e.type === 'hit' && e.amount && this.hits.length < 24) this.hits.push({e, born});
  }
  begin(dt: number, time: number, p: Point, fields: readonly TelegraphState[], danger: boolean) {
    this.root.set(p.x, 0, p.z);
    this.clear.ground(dt, this.root, { x: p.x, z: p.z, threatId: danger ? 1 : 0 }, fields);
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const {e, born} = this.hits[i];
      const age = (time - born) / duration;
      if (age >= 1) {
        this.hits.splice(i, 1);
        continue;
      }
      const mark = this.print;
      const dx = e.x - p.x, dz = e.z - p.z;
      mark.mark = e.hurt ? 'blot' : 'spray';
      mark.at.set(e.x, 0.93 + 0.12 * age, e.z);
      mark.way.set(dx || 0.2, 0.34, dz).normalize();
      mark.tint.copy(inkFor(e));
      mark.size = e.hurt ? 0.62 : 1.02;
      mark.cover = (fields.some(field => threatens(field, e)) ? 0.16 : 0.72) * (1 - age);
      mark.fill = 0.42 * (1 - age);
      mark.worn = age;
      mark.seed = Math.abs(e.x + e.z * 7) % 1;
      this.clear.dim(mark, 0.55);
      this.stamps.draw(mark);
    }
  }
  trail(look: { style: number; strength: number }) {
    look.style = STROKE.sweep;
    look.strength *= 0.48 + 0.52 * this.clear.calm;
    return this.strokes;
  }
  flush() {
    this.strokes.flush();
    this.stamps.flush();
  }
  reset() {
    this.hits.length = 0;
  }
  dispose() {
    this.strokes.dispose();
    this.stamps.dispose();
    this.hits.length = 0;
  }
}
