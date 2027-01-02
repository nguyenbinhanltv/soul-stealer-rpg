/** What a match leaves on the floor of the arena: the line of a third cut, and broken stone where a blow or a circle comes down. They are as dark as its
 * joints and give no light of their own, so nobody takes one for a warning. */
import { ringCenter } from '../../world/versus';
import { distance, type Point } from '../../world/shore';
import type { PondContext } from '../world/water';
import { Scars } from '../vfx/scars';
import { COLORS } from '../vfx/shading';
import type { WorldKit } from '../worldKit';
import { CUT } from './floor';

/** They keep off the carved border, which has to be read at every moment. */
const STONE = { x: ringCenter.x, z: ringCenter.z, edge: CUT.band[0] - 0.12, most: 12, lasts: 8, wears: 4 };
/** Cracks that run less far than this close again. The others leave so much of themselves, in metres at the most. */
const CRACK = { least: 1.2, share: 0.78, most: 2.2, wide: 0.07 };
/** No two in one place: as many metres apart, unless the older one is that many seconds old. */
const APART = { metres: 1.1, seconds: 2.5 };
/** Seconds in which a blade goes along its line. */
const DRAWN = 0.09;

export class Gouges {
  private readonly scars: Scars;
  private readonly lasts: { x: number; z: number; at: number }[] = [];
  private readonly cleared = { value: -1 };
  constructor(ctx: PondContext, private readonly kit: WorldKit) {
    this.scars = new Scars(ctx.scene, { ...kit.uniforms, uCleared: this.cleared, uIce: { value: 0 } }, kit.brush, STONE);
    for (let i = 0; i < 4; i++) this.lasts.push({ x: 0, z: 0, at: -100 });
    const broken = (at: number, x: number, z: number, radius: number) => this.broken(at, x, z, radius);
    kit.marks.breaks = kit.dangers.breaks = broken;
  }
  /** A third cut that lands in so many seconds: along its whole way if it is thrust or comes down, and around him if it goes round. */
  cut(from: Point, facing: number, reach: number, lands: number, round: boolean) {
    const { now } = this.kit,
      whole = { tint: COLORS.soul, glow: 0.12, delay: Math.max(0, lands - DRAWN / 2), drawn: DRAWN };
    if (round) this.scars.add(now, { ...whole, kind: 'arc', x: from.x, z: from.z, yaw: facing + 1.16, size: reach * 0.86, angle: 1.9, wide: 0.06 });
    else {
      const [near, far] = [0.7, reach + 0.5],
        middle = (near + far) / 2;
      this.scars.add(now, { ...whole, kind: 'cut', x: from.x + Math.sin(facing) * middle, z: from.z + Math.cos(facing) * middle, yaw: facing, size: (far - near) / 2, wide: 0.085 });
    }
  }
  private broken(at: number, x: number, z: number, radius: number) {
    if (radius < CRACK.least || this.lasts.some((last) => at - last.at < APART.seconds && distance(last, { x, z }) < APART.metres)) return;
    const last = this.lasts.shift()!;
    this.lasts.push(Object.assign(last, { x, z, at }));
    const { now } = this.kit;
    this.scars.add(now, { kind: 'web', x, z, size: Math.min(CRACK.most, radius * CRACK.share), wide: CRACK.wide, delay: Math.max(0, at - now), tint: COLORS.soul, glow: 0 });
  }
  clear() {
    this.cleared.value = this.kit.now;
  }
  draw(now: number) {
    this.scars.batch.flush(now);
  }
  dispose() {
    this.kit.marks.breaks = this.kit.dangers.breaks = undefined;
    this.scars.batch.dispose();
  }
}
