import { Group } from 'three';
import { isLord, type LordKind } from '../world/lords';
import type { Frame, Pose } from '../world/protocol';
import { court, type Dungeon } from '../world/runs';
import type { Point } from '../world/shore';
import type { LoadedAssets } from './assets';
import type { Look, Show } from './lords/show';
import { COLORS } from './vfx/shading';
import type { PondContext } from './world/water';
import type { WorldKit } from './worldKit';

/** Milliseconds for which a lord is kept after the last one here has left his door, and until one that did not come is
 * asked for again. */
const linger = 60_000,
  again = 15_000;

/** The lord of the Tower whose door somebody stands at. There is never more than one, and none for whoever is elsewhere:
 * his model and his drawing are fetched at his door, and let go of afterwards. */
export class WorldLords {
  private readonly stage = new Group();
  private show?: Show;
  private kind?: LordKind;
  private met = 0;
  private asked = -Infinity;
  /** Those on their way here. On a slow line one takes longer than `again`. */
  private readonly coming = new Set<LordKind>();
  /** The door that is open on the page. */
  door?: Dungeon;
  constructor(
    private readonly ctx: PondContext,
    private readonly kit: WorldKit,
    private readonly assets: LoadedAssets,
    private readonly signal: AbortSignal,
  ) {
    this.stage.position.set(court.x, 0, court.z);
    ctx.scene.add(this.stage);
  }
  private wanted({ run, lobby }: Frame) {
    const kind = run?.kind ?? lobby?.kind ?? this.door;
    return kind && isLord(kind) ? kind : undefined;
  }
  private async fetch(kind: LordKind) {
    this.coming.add(kind);
    try {
      const [{ shows }] = await Promise.all([import('./lords'), this.assets.loadLate(this.signal, undefined, [kind])]);
      if (this.signal.aborted) return;
      // Nobody stands at his door any more.
      if (this.kind !== kind) return this.assets.drop(kind);
      this.show ??= new shows[kind]({ ctx: this.ctx, stage: this.stage, kit: this.kit, assets: this.assets });
    } finally {
      this.coming.delete(kind);
    }
  }
  private letGo() {
    this.show?.dispose();
    if (this.kind) this.assets.drop(this.kind);
    this.show = this.kind = undefined;
    this.asked = -Infinity;
  }
  /** Before the effects are drawn, for they are what he is surrounded with. */
  draw(frame: Frame, actors: Iterable<Pose>, self: Point, tick: number, dt: number, time: number, now: number) {
    const kind = this.wanted(frame);
    if (kind) {
      this.met = now;
      if (this.kind !== kind) this.letGo();
      this.kind = kind;
      if (!this.show && !this.coming.has(kind) && now - this.asked > again) {
        this.asked = now;
        this.fetch(kind).catch(() => {});
      }
    } else if (this.kind && now - this.met > linger) this.letGo();
    const view = frame.run && frame.run.kind !== 'hunt' ? frame.run.lord : undefined;
    this.stage.visible = !!view;
    if (!view) return;
    const all = [...actors],
      number = (a: Pose) => Number(a.id.slice(1)),
      lords = all.filter((a) => isLord(a.kind)).sort((a, b) => number(a) - number(b));
    if (this.show) {
      const people = all.filter((a) => a.kind === 'ronin');
      this.show.draw({ view, lords, strokes: view.strokes, people, self, tick, dt, time } satisfies Look);
    }
    // Until his model is here, a glow says where he is.
    else for (const { x, z } of lords) this.kit.marks.glow(x, z, 1.4, COLORS.hostile, 0.6, 0.3);
  }
  dispose() {
    this.letGo();
    this.stage.removeFromParent();
  }
}
