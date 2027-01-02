/**
 * What is drawn of one calling alone. Its models are in late.ts. Whoever is not the swordsman brings code of his own as well, which is
 * only fetched once he is played: the next calling needs a line in each of the two tables and nothing else here.
 */
import type { CallingId, SimState } from '../game/types';
import type { AssetName, RenderContext, SceneSystem } from './contracts';
import { figureOf, figuresIn, type Figure } from './figures';
import { Latecomer, OWN_MODELS } from './late';
import type { Kit } from './vfx/kit';

export interface CallingView {
  createFigure(ctx: RenderContext, figure: Figure): SceneSystem;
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

export const arrived = (ctx: RenderContext, models: readonly AssetName[]) => models.every((model) => ctx.assets.has?.(model) ?? true);

/** What is drawn of a calling whoever of the two plays it. It is there at once if all of it came with the title, and else once it has been asked for. */
export function ofCalling(ctx: RenderContext, calling: CallingId, name: string, build: (ctx: RenderContext) => SceneSystem): Latecomer {
  const system = new Latecomer(ctx, `${calling} ${name}`, build, (sim) => sim.calling === calling);
  return (!code[calling] || here[calling]) && arrived(ctx, OWN_MODELS[calling] ?? []) ? system.open() : system;
}
/** The same for a system that needs one figure. `belongs`: when it is to be seen, if not only while he plays it. */
export function ofFigure(
  ctx: RenderContext,
  figure: Figure,
  name: string,
  build: (ctx: RenderContext) => SceneSystem,
  belongs: (sim: Readonly<SimState>) => boolean = (sim) => figureOf(sim.calling, ctx.self?.body) === figure,
): Latecomer {
  const system = new Latecomer(ctx, `${figure} ${name}`, build, belongs);
  return arrived(ctx, [figure]) ? system.open() : system;
}
/** Of everybody but the swordsman, who is drawn by actors/player.ts and most of vfx. */
export const figuresOf = (ctx: RenderContext) =>
  others.flatMap((calling) => figuresIn(calling).map((figure) => ofFigure(ctx, figure, 'figure', (its) => here[calling]!.createFigure(its, figure))));
export const effectsOf = (kit: Kit) => others.map((calling) => ofCalling(kit.ctx, calling, 'effects', (its) => here[calling]!.createEffects({ ...kit, ctx: its })));
