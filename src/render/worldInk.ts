import { Color } from 'three';
import type { Strength } from '../engine/settings';
import type { Sign } from './vfx/telegraphs';
import type { Effect } from '../world/protocol';
import type { Point } from '../world/shore';
import { FAMILY_COLORS, HOSTILE_COLOR, SLASH_COLOR, SOUL_COLOR } from './palette';
import { threatens } from './vfx/clear';
import { newPrint } from './vfx/inks';
import type { WorldKit } from './worldKit';

/** The colour of everything that shows an event: the light, the ring, the hit, the ash and the seal, for every calling and in
 * every area. An element has the same one everywhere, and only danger is warm. What a rival does is hot. What lands on one is
 * the end of a blow from the own side, and as cold as that. */
export function inkFor(e: Pick<Effect, 'type' | 'family' | 'hostile' | 'hurt'>) {
  const theirs = e.hostile ? e.type !== 'hit' && e.type !== 'fall' : e.hurt || e.type === 'bolt';
  if (theirs) return HOSTILE_COLOR;
  return e.family ? FAMILY_COLORS[e.family] : e.type === 'hit' ? SLASH_COLOR : SOUL_COLOR;
}

/** How much is seen of what others do. A circle stays, whatever the setting is: it is somebody's ground. */
export function shareFor(e: Pick<Effect, 'remote' | 'hostile'> & Partial<Effect>, mode: Strength = 'full') {
  if (!e.remote || e.hostile) return 1;
  if (mode === 'full') return 0.32;
  if (e.by === 'seal' && (e.type === 'cast' || e.type === 'pulse' || e.type === 'fade')) return 0.28;
  return mode === 'soft' ? 0.16 : 0;
}

const duration = 0.22;
/** The ink that flies where he strikes somebody. None of it lands before the blow is confirmed. */
export class WorldInk {
  private readonly print = newPrint('spray');
  private readonly hits: { e: Effect; born: number }[] = [];
  constructor(private readonly kit: Pick<WorldKit, 'inks' | 'clear'>) {}
  hit(e: Effect, born: number) {
    if (!e.remote && e.type === 'hit' && e.amount && this.hits.length < 24) this.hits.push({e, born});
  }
  draw(time: number, p: Point, fields: readonly Sign[]) {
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
      this.kit.clear.dim(mark, 0.55);
      this.kit.inks.draw(mark);
    }
  }
  reset() {
    this.hits.length = 0;
  }
}

/** What the light of an array master has of its own in every colour. */
export const GREEN = new Color('#a6e6c8');
const shade = new Color();
/** The light in what she cuts into the ground: that of its system with some of her own in it. It is the same colour object every time. */
export const lightOf = (tint: Color) => shade.copy(GREEN).lerp(tint, 0.45);
