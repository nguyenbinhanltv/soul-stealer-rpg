/**
 * What is drawn of one calling alone. Its models are in late.ts. Whoever is not the swordsman brings code of his own as well, which is
 * only fetched once he is played: the next calling needs a line in each of the two tables and nothing else here.
 */
import type { CallingId } from '../game/types';
import type { RenderContext, SceneSystem } from './contracts';
import { Latecomer, OWN_MODELS } from './late';
import type { Kit } from './vfx/kit';

export interface CallingView {
  createFigure(ctx: RenderContext): SceneSystem;
  createEffects(kit: Kit): SceneSystem;
}
const code: Partial<Record<CallingId, () => Promise<CallingView>>> = { fist: () => import('./fist'), seal: () => import('./seal') };
const here: Partial<Record<CallingId, CallingView>> = {};
const others = Object.keys(code) as CallingId[];

/** Has to be done before any of his systems is built. */
export async function fetchCalling(calling: CallingId): Promise<void> {
  const view = await code[calling]?.();
  if (view) here[calling] = view;
}

/**
 * A system that needs the models of a calling. It is there at once if they came with the title, and else once they have been asked for.
 * `shared`: it is to be seen whoever plays.
 */
export function ofCalling(ctx: RenderContext, calling: CallingId, name: string, build: (ctx: RenderContext) => SceneSystem, shared = false): Latecomer {
  const system = new Latecomer(ctx, `${calling} ${name}`, build, shared ? undefined : calling);
  return OWN_MODELS[calling].every((model) => ctx.assets.has?.(model) ?? true) ? system.open() : system;
}
/** Of everybody but the swordsman, who is drawn by actors/player.ts and most of vfx. */
export const figuresOf = (ctx: RenderContext) => others.map((calling) => ofCalling(ctx, calling, 'figure', (its) => here[calling]!.createFigure(its)));
export const effectsOf = (kit: Kit) => others.map((calling) => ofCalling(kit.ctx, calling, 'effects', (its) => here[calling]!.createEffects({ ...kit, ctx: its })));
/** Whoever strikes with a blade leaves cuts in the air, on the ground and in those he meets. */
export const cuts = ({ calling }: { readonly calling: CallingId }): boolean => calling === 'sword';
