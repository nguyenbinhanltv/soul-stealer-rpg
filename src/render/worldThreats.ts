import { Vector2, type Scene } from 'three';
import type { TelegraphState } from '../game/types';
import { HZ, type Frame, type Pose } from '../world/protocol';
import { distance, toward, type Point } from '../world/shore';
import { telegraph, threatened } from '../world/telegraph';
import { createNoiseTexture } from './noise';
import { createTelegraphLayer } from './vfx/telegraphs';
import { sign, WorldGround } from './worldGround';

/** Whether a warning comes within `reach` of this point. */
export function touches(t: TelegraphState, p: Point, reach: number) {
  const d = distance(t, p),
    turn = toward(t, p) - t.facing;
  if (t.shape === 'line') {
    const along = d * Math.cos(turn);
    return along > -reach && along < t.radius + reach && Math.abs(d * Math.sin(turn)) < t.width / 2 + reach;
  }
  if (d > t.radius + reach) return false;
  if (t.shape === 'circle' || d <= reach) return true;
  return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < t.halfAngle + Math.asin(reach / d);
}

/** Translate network poses into the same ground effects used by the single-player combat renderer. */
export class WorldThreats {
  private readonly noise = createNoiseTexture();
  private readonly snow = new Vector2();
  private readonly layer;
  private readonly ground;
  readonly active = new Map<string, number>();
  private readonly list: TelegraphState[] = [];
  get fields(): readonly TelegraphState[] { return this.list; }
  private lastArea = '';
  constructor(scene: Scene) {
    this.layer = createTelegraphLayer(scene, { value: this.noise }, { value: this.snow });
    this.ground = new WorldGround(scene, { value: this.noise });
  }
  /** By the warnings of the last picture. */
  covers(p: Point, reach: number) {
    return this.list.some((t) => touches(t, p, reach));
  }
  draw(
    actors: Iterable<Pose>,
    frame: Frame | undefined,
    p: Point,
    since: number,
    dt: number,
    time: number,
    patterns: boolean,
  ) {
    this.list.length = 0;
    this.active.clear();
    let threatId = 0,
      first = Infinity;
    if (!frame || this.lastArea !== frame.area) this.layer.clear();
    if (frame) {
      this.lastArea = frame.area;
      this.snow.setScalar(frame.area === 'lake' && frame.winter ? 1 : 0);
      const tick = frame.tick + (frame.transit ?? 0) + Math.min(0.2, since) * HZ;
      for (const unit of actors) {
        if (unit.warn <= tick || (unit.kind === 'ronin' && !frame.duel?.opponents.includes(unit.id))) continue;
        if (unit.kind === 'warden' && frame.warden && 'joined' in frame.warden && !frame.warden.joined) continue;
        const ticks = unit.warn - tick,
          targeted = frame.aimed?.includes(unit.id) ?? false;
        const marker = telegraph(unit, p, ticks, targeted);
        if (!marker) continue;
        this.list.push(marker);
        if (!threatened(unit, p, targeted)) continue;
        this.active.set(unit.id, ticks);
        if (ticks < first) {
          first = ticks;
          threatId = marker.ownerId;
        }
      }
      for (const g of frame.run?.ground ?? []) {
        const marker = sign(g, tick);
        if (marker) this.list.push(marker);
      }
      this.ground.draw(frame.run?.ground ?? [], tick, time);
    } else this.ground.draw([], 0, time);
    this.layer.draw(this.list, { x: p.x, z: p.z, threatId }, { foeAlpha: 1, simDt: dt }, time, patterns, frame?.areaPreview);
  }
  dispose() {
    this.layer.dispose();
    this.ground.dispose();
    this.noise.dispose();
  }
}
