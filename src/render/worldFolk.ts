/** The people of the story, bowing at the stops of the journal. Nobody bumps into them. */
import type * as T from 'three';
import { ball, cube, Model, stone, type Spot } from './worldModel';
import type { Area, Hero } from '../world/build';
import { enabled } from '../world/journey';
import type { Frame } from '../world/protocol';
import { marks, origin, toward, type Point } from '../world/shore';
import { journal } from '../world/story';

const ink = 0x241e27,
  silk = 0xf1dfbb,
  skin = 0xc99a78,
  wood = 0x5f3c2b,
  vermilion = 0x992d23,
  hide = 0x7b4a2c,
  gold = 0xd09a4a;
type Figure = 'tam' | 'lam' | 'van' | 'keeper' | 'carver';
type Stand = { chapter: number; figure: Figure; x: number; z: number; y?: number; eyes?: Point };
/** Beside the stop, clear of bells, lamps and roads. Bà Tầm keeps one place for both her chapters. */
const stands: Stand[] = [
  { chapter: 0, figure: 'tam', x: -1.3, z: 73.45 },
  { chapter: 1, figure: 'lam', x: -7.4, z: 74.95, y: 0.15, eyes: origin },
  { chapter: 2, figure: 'van', x: 24.2, z: 76.7 },
  { chapter: 3, figure: 'keeper', x: -2.2, z: -79.2 },
  { chapter: 4, figure: 'carver', x: -69.1, z: 75.6 },
];
export type Person = Point & { name: string; figure: Figure; chapter: number; area: Area; y: number; turn: number };
export const folk: readonly Person[] = stands.map(({ chapter, figure, x, z, y = 0, eyes }) => {
  const { visitor: name, stop } = journal[chapter],
    turn = toward({ x, z }, eyes ?? marks(stop.area)[stop.id]);
  return { x, z, y, name, figure, chapter, area: stop.area, turn };
});
/** Whoever has reached a chapter meets its person from then on. The carver steps aside for Thạch Vệ. */
export function met(h: Hero | undefined, area: Area, warden?: Frame['warden']) {
  if (!h || !enabled(h, 'story')) return [];
  const reached = h.journey?.story?.choices?.length ?? 0;
  const fought = !!warden && !('wait' in warden);
  return folk.filter((p) => p.area === area && p.chapter <= reached && !(p.figure === 'carver' && fought));
}

type Ring = [radius: number, height: number];
const band = (r: number, y: number, end: number, top: number): Ring[] => [
  [r, y],
  [end, top],
];
const wider = ([r, y]: Ring): Ring => [r + 0.014, y];
const robe: Ring[] = [
  [0.36, 0.02],
  [0.335, 0.12],
  [0.275, 0.42],
  [0.205, 0.8],
  [0.19, 0.86],
];
const chest: Ring[] = [
  [0.195, -0.05],
  [0.225, 0.13],
  [0.24, 0.32],
  [0.2, 0.45],
  [0.09, 0.52],
  [0.066, 0.6],
];
/** A robe, folded sleeves and a bowed head. What each of them carries is added on top. */
function bowing(cloth: number, sash: number, hair: number, broad: number, lean: number) {
  const m = new Model(),
    round: Spot = [broad, 1, broad * 0.84];
  m.turned(cloth, robe, round);
  m.turned(ink, band(0.366, 0.015, 0.35, 0.085), round);
  m.bend(0.82, lean);
  m.turned(cloth, chest, [broad, 1, broad * 0.78]);
  m.turned(sash, band(0.21, -0.045, 0.218, 0.05), round);
  for (const side of [-1, 1]) {
    const elbow: Spot = [side * 0.25 * broad, 0.15, 0.19];
    m.rod(cloth, [side * 0.2 * broad, 0.4, 0.02], elbow, 0.082, 0.078);
    m.rod(cloth, elbow, [side * 0.05, 0.2, 0.36], 0.078, 0.105);
    m.put(ball, skin, [side * 0.026, 0.205, 0.41], [0.036, 0.055, 0.045]);
  }
  m.put(ball, skin, [0, 0.68, 0.075], [0.1, 0.128, 0.108]);
  if (hair !== skin) m.put(ball, hair, [0, 0.715, 0.04], [0.112, 0.124, 0.118]);
  return m;
}
const make: Record<Figure, () => T.BufferGeometry> = {
  tam: () => {
    const m = bowing(0x5d4335, vermilion, 0x2b2531, 0.92, 0.5);
    // The knot of her headscarf, and the wick lamp she looks after.
    m.put(cube, 0x2b2531, [0, 0.8, 0.13], [0.09, 0.05, 0.05], [0, 0, Math.PI / 4]);
    m.rod(wood, [0, 0.21, 0.4], [0, 0.1, 0.47], 0.012);
    m.bend(0, 0);
    const lamp: Spot = [0, 0.55, 0.55];
    m.turned(silk, [[0.05, 0], [0.085, 0.05], [0.085, 0.14], [0.05, 0.19]], 1, lamp);
    m.turned(ink, [[0.02, 0.185], [0.06, 0.19], [0.02, 0.24]], 1, lamp);
    return m.build();
  },
  lam: () => {
    const m = bowing(0x3d434e, wood, 0x2a2328, 1.2, 0.34);
    m.turned(hide, chest.slice(0, 4).map(wider), [1.2, 1, 0.95], undefined, undefined, 1.5);
    m.turned(vermilion, band(0.112, 0.7, 0.114, 0.735), 1, [0, 0, 0.055]);
    m.put(ball, 0x2a2328, [0, 0.85, 0], 0.052);
    m.bend(0, 0);
    m.turned(hide, robe.slice(1).map(wider), [1.2, 1, 1.01], undefined, undefined, 1.3);
    m.rod(wood, [0.46, 0.08, 0.12], [0.43, 0.76, 0.02], 0.021);
    m.put(cube, 0x57575f, [0.46, 0.08, 0.12], [0.26, 0.14, 0.14]);
    return m.build();
  },
  van: () => {
    const m = bowing(0x2f6c66, silk, 0x2a2328, 0.88, 0.42);
    m.turned(0xd8b678, [[0.31, 0.72], [0.17, 0.82], [0, 0.93]], 1, [0, 0, 0.05]);
    m.turned(0x9a7440, band(0.312, 0.712, 0.3, 0.728), 1, [0, 0, 0.05]);
    m.turned(vermilion, [[0.13, 0.46], [0.15, 0.51], [0.1, 0.57]]);
    m.put(cube, vermilion, [0.09, 0.33, -0.15], [0.075, 0.34, 0.025], [-0.16, 0, 0.12]);
    m.bend(0, 0);
    m.rod(wood, [-0.42, 0.02, 0.05], [-0.4, 1.34, 0], 0.018);
    m.put(cube, wood, [-0.4, 1.5, 0], [0.13, 0.42, 0.024]);
    return m.build();
  },
  keeper: () => {
    const m = bowing(0x8b867e, wood, skin, 0.98, 0.44);
    m.turned(gold, band(0.262, -0.04, 0.262, 0.05), [1.05, 1, 0.84], [0, 0.23, 0], [0, 0, 0.72]);
    m.bend(0, 0);
    m.rod(wood, [0.42, 0.02, 0.1], [0.41, 1.58, 0.05], 0.019);
    const ring = (i: number): Spot => {
      const a = (i * Math.PI) / 4;
      return [0.41 + 0.085 * Math.sin(a), 1.665 + 0.085 * Math.cos(a), 0.05];
    };
    for (let i = 0; i < 8; i++) m.rod(gold, ring(i), ring(i + 1), 0.014);
    return m.build();
  },
  carver: () => {
    const m = bowing(0x34313c, hide, 0xb9b5ac, 1.04, 0.5);
    m.put(ball, 0xb9b5ac, [0, 0.585, 0.15], [0.052, 0.12, 0.04]);
    m.put(ball, 0xb9b5ac, [0, 0.83, -0.02], 0.045);
    m.rod(0x8f8f95, [0.02, 0.3, 0.45], [-0.03, 0.05, 0.53], 0.013, 0.02);
    m.bend(0, 0);
    // The face he is still looking for in the stone.
    m.put(stone, 0x77736c, [0.02, 0.24, 0.72], [0.25, 0.33, 0.22], [0.1, 0.5, 0]);
    m.put(ball, 0x8b867d, [0, 0.42, 0.76], [0.13, 0.16, 0.13]);
    m.put(cube, ink, [0, 0.46, 0.885], [0.13, 0.014, 0.012]);
    return m.build();
  },
};
export const figureOf = (figure: Figure) => make[figure]();
