/**
 * Parts of the world whose models come once the title stands. Until they are there, nothing of them is drawn. A fight
 * that asks for one of them earlier has to wait: the simulation knows nothing of downloads.
 */
import { Group, type Scene } from 'three';
import type { CallingId, EnemyKind, GameEvent, SimState } from '../game/types';
import type { AssetName, FrameInfo, QualitySettings, RenderContext, SceneSystem } from './contracts';

/** They stand for over a third of the download, and nobody meets any of them in the first minutes. */
export const LATE_MODELS: readonly AssetName[] = ['kasa', 'brute', 'toad', 'spider', 'mada', 'gate', 'warden', 'dragon', 'giant', 'fox', 'crane', 'ferry', 'army'];

/** Only those who need them pay for them: the two other fighters of the open world, and what the ronin does between fights. */
export const ON_CALL: readonly AssetName[] = ['vophu', 'transu', 'bearing'];

/**
 * What only one calling of the Tower is drawn with. Whoever begins as somebody else does without it until it is asked for. The flying
 * swords are nobody's own: they stand around a duel, and the faces of the drum come in their file.
 */
export const OWN_MODELS: Readonly<Record<CallingId, readonly AssetName[]>> = { sword: ['ronin', 'onesword'], fist: ['vophu'], seal: ['transu'] };
export const isCalling = (name: string): name is CallingId => name in OWN_MODELS;

const LATE_KINDS: ReadonlySet<EnemyKind> = new Set<EnemyKind>(['kasa', 'brute', 'toad', 'spider', 'mada', 'gate', 'warden', 'dragon', 'giant', 'fox']);

/** Somebody is about who cannot be shown without them. */
export const asksForLate = ({ enemies, crane, ferry, army }: Readonly<Pick<SimState, 'enemies' | 'crane' | 'ferry' | 'army'>>): boolean =>
  crane.phase !== 'away' || ferry !== null || (army !== null && army.waits <= 0) || enemies.some(({ kind }) => LATE_KINDS.has(kind));

/** Made when it is first asked for, and only once. */
export function lazily<T>(make: () => T): () => T {
  let made: { it: T } | null = null;
  return () => (made ??= { it: make() }).it;
}

export class Latecomer implements SceneSystem {
  private inner: SceneSystem | null = null;
  /** All that belongs to it, hidden until its shaders are compiled. */
  private readonly stage = new Group();
  private ready = false;
  /** What happened to those who could not be shown yet. */
  private readonly missed: GameEvent[] = [];

  constructor(
    private readonly ctx: RenderContext,
    readonly name: string,
    private readonly build: (ctx: RenderContext) => SceneSystem,
    /** Whoever has to be playing for it to be seen, if it is not for everybody. */
    private readonly calling?: CallingId,
  ) {
    this.stage.name = name;
    this.stage.visible = false;
  }

  /** Its models are there. Everything is made, and nothing is shown. */
  prepare(parent: Group | Scene = this.ctx.scene): void {
    if (this.inner) return;
    parent.add(this.stage);
    // Everything but the scene stays the one that all others look at, whatever is replaced in it later.
    this.inner = this.build(Object.create(this.ctx, { scene: { value: this.stage as unknown as Scene } }) as RenderContext);
  }

  show(sim: Readonly<SimState>): void {
    this.ready = true;
    this.stage.visible = this.belongs(sim);
    for (const event of this.missed.splice(0)) this.inner?.onEvent?.(event, sim);
  }

  /** For a system whose models are there from the start: nothing has happened yet, and nobody waits. */
  open(): this {
    this.prepare();
    this.ready = this.stage.visible = true;
    return this;
  }

  private belongs({ calling }: Readonly<SimState>): boolean {
    return !this.calling || this.calling === calling;
  }

  onEvent(event: GameEvent, sim: Readonly<SimState>): void {
    if (!this.belongs(sim)) return;
    if (this.ready) this.inner?.onEvent?.(event, sim);
    else if (this.ctx.waitingFor?.(this.name) ?? asksForLate(sim)) this.missed.push(event);
  }

  update(frame: FrameInfo, sim: Readonly<SimState>): void {
    if (!this.ready) return;
    this.stage.visible = this.belongs(sim);
    if (this.stage.visible) this.inner?.update(frame, sim);
  }

  beforeRender(frame: FrameInfo): void {
    if (this.stage.visible) this.inner?.beforeRender?.(frame);
  }

  setQuality(quality: QualitySettings): void {
    this.inner?.setQuality?.(quality);
  }

  onContextRestored(): void {
    this.inner?.onContextRestored?.();
  }

  dispose(): void {
    this.inner?.dispose();
    this.inner = null;
    this.stage.removeFromParent();
  }
}
