import { Vector2, type Scene } from 'three';
import type { TelegraphState } from '../game/types';
import { HZ, type Frame, type Pose } from '../world/protocol';
import type { Point } from '../world/shore';
import { telegraph, threatened } from '../world/telegraph';
import { createNoiseTexture } from './noise';
import { createTelegraphLayer } from './vfx/telegraphs';

/** Translate network poses into the same ground effects used by the single-player combat renderer. */
export class WorldThreats {
  private readonly noise = createNoiseTexture();
  private readonly snow = new Vector2();
  private readonly layer;
  readonly active = new Map<string, number>();
  private readonly list: TelegraphState[] = [];
  get fields(): readonly TelegraphState[] { return this.list; }
  private lastArea = '';
  constructor(scene: Scene) {
    this.layer = createTelegraphLayer(scene, { value: this.noise }, { value: this.snow });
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
    }
    this.layer.draw(this.list, { x: p.x, z: p.z, threatId }, { foeAlpha: 1, simDt: dt }, time, patterns, frame?.areaPreview);
  }
  dispose() {
    this.layer.dispose();
    this.noise.dispose();
  }
}
