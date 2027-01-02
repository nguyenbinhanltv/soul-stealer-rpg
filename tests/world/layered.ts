/** What the player's own blows and skills are drawn with, frame by frame, for tests of the flag `layers`. */
import { Vector3, type Color } from 'three';
import { vi } from 'vitest';
import { WorldEffects } from '../../src/render/worldEffects';
import { withCuts } from '../../src/world/feel';
import type { Effect } from '../../src/world/protocol';
import { pt } from '../../src/world/shore';
import { alight, count, stage, tints } from './backdrop';

export type Setting = { level?: string; flash?: number; still?: boolean; layers?: boolean; seen?: boolean; shine?: boolean };
const pieces = ['arcs', 'glints', 'marks', 'sparks', 'inks', 'faces'] as const;
export type Piece = (typeof pieces)[number];

/** `seen`: whether the page knows where he himself is drawn. `shine`: with the flag of that name or without. `told`: what the region tells of in which frame. The others go by without a word. `colours`: those of the first so many frames. */
export function layered(told: Readonly<Record<number, readonly Effect[]>>, { level, flash = 1, still = false, layers = true, seen: known = false, shine = true }: Setting = {}, frames = 100, colours = 20) {
  const { ctx, scene } = stage(level),
    fx = new WorldEffects(ctx, { flash }, { track() {} } as unknown as ConstructorParameters<typeof WorldEffects>[2]),
    lit = vi.fn(),
    frame = () => fx.draw(1 / 60, pt(0, 0), [], false, false, still),
    // Two runs of the same are the same.
    lots = { n: 77 },
    shown: Record<Piece, number>[] = [],
    /** Strokes in the air that give light, frame by frame. */
    light: number[] = [],
    seen: { name: string; tint: Color }[] = [];
  vi.spyOn(Math, 'random').mockImplementation(() => (lots.n = (lots.n * 16807) % 2147483647) / 2147483647);
  fx.field = { ...fx.field, tip: () => new Vector3(-1, 1, 0.5), lit };
  if (known) Object.assign(fx.field, { where: () => new Vector3(), hands: () => [new Vector3(0.2, 1, 0.6), new Vector3(-0.2, 1, 0.8)] });
  fx.layered = layers;
  if (!shine) fx.shine = undefined;
  // As for whoever plays these callings, but before the pictures have come.
  for (const own of [fx.kit.heavy, fx.kit.carved]) own?.wear(true, false);
  frame();
  for (let i = 0; i < frames; i++) {
    if (told[i]) fx.receive(layers ? withCuts(told[i]) : [...told[i]], pt(0, 0));
    frame();
    shown.push(Object.fromEntries(pieces.map((name) => [name, count(scene, name === 'faces' ? 'seals' : name)])) as Record<Piece, number>);
    light.push(alight(scene));
    if (i < colours) seen.push(...tints(scene));
  }
  return { colours: seen, fx, light, lit, shown, most: (name: Piece) => Math.max(...shown.map((s) => s[name])), sum: (name: Piece) => shown.reduce((n, s) => n + s[name], 0) };
}
/** Dust is pale and brown, and gives hardly any light. */
export const earth = (c: Color) => c.getHSL({ h: 0, s: 0, l: 0 }).s < 0.4;
